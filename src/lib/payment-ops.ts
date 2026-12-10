import "server-only";
import type { Order } from "@prisma/client";
import { isStripeConfigured, isVippsConfigured } from "./config";
import { cancelVippsPayment, captureVippsPayment, getVippsPayment, refundVippsPayment } from "./payments/vipps";
import {
  cancelStripeAuthorization,
  captureStripeSession,
  expireStripeSession,
  refundStripeSession,
} from "./payments/stripe";

/**
 * Money movements after checkout, always through the providers' official
 * APIs (Stripe, Vipps ePayment). Each function returns the new
 * paymentStatus to store, or throws PaymentOpError with a Norwegian message
 * for the admin. Nothing is ever marked as paid/refunded without the API call
 * succeeding.
 */
export class PaymentOpError extends Error {}

type PaymentOrder = Pick<Order, "paymentProvider" | "paymentReference" | "paymentStatus" | "totalOre">;

function provider(order: PaymentOrder) {
  if (!order.paymentReference) return null;
  if (order.paymentProvider === "vipps" && isVippsConfigured()) return "vipps" as const;
  if (order.paymentProvider === "stripe" && isStripeConfigured()) return "stripe" as const;
  return null;
}

/**
 * Captures the reserved amount. Called when the parcel is shipped: Norwegian
 * rules (and Vipps' terms) only allow charging once the goods are sent.
 * Orders placed while online payment was not active (NOT_CONFIGURED) are
 * left untouched: they are paid outside the shop.
 */
export async function captureOrderPayment(order: PaymentOrder) {
  if (order.paymentStatus === "CAPTURED" || order.paymentStatus === "NOT_CONFIGURED") return order.paymentStatus;
  if (order.paymentStatus !== "AUTHORIZED") {
    throw new PaymentOpError("Ordren har ingen godkjent betaling og kan ikke sendes. Kontroller betalingen først.");
  }
  const p = provider(order);
  if (!p) throw new PaymentOpError("Betalingsleverandøren er ikke konfigurert – beløpet kan ikke trekkes.");
  if (p === "vipps") {
    const payment = await getVippsPayment(order.paymentReference!);
    if (payment.aggregate.capturedAmount.value < order.totalOre) {
      if (payment.state !== "AUTHORIZED") {
        throw new PaymentOpError(`Vipps-betalingen kan ikke trekkes (status: ${payment.state}).`);
      }
      await captureVippsPayment(order.paymentReference!, order.totalOre - payment.aggregate.capturedAmount.value);
    }
  } else {
    await captureStripeSession(order.paymentReference!, order.totalOre);
  }
  return "CAPTURED";
}

/**
 * Cancels an order's payment: an unpaid checkout is closed, a reservation is
 * released (no money moves), a captured payment is refunded in full.
 */
export async function cancelOrRefundPayment(order: PaymentOrder) {
  const p = provider(order);
  switch (order.paymentStatus) {
    case "AWAITING":
      if (p === "stripe") await expireStripeSession(order.paymentReference!);
      if (p === "vipps") await cancelVippsPayment(order.paymentReference!);
      return "FAILED";
    case "AUTHORIZED":
      if (!p) throw new PaymentOpError("Betalingsleverandøren er ikke konfigurert – frigi reservasjonen manuelt.");
      if (p === "vipps") await cancelVippsPayment(order.paymentReference!);
      else await cancelStripeAuthorization(order.paymentReference!);
      return "VOIDED";
    case "CAPTURED":
      if (!p) throw new PaymentOpError("Betalingsleverandøren er ikke konfigurert – refunder manuelt.");
      if (p === "vipps") await refundVippsPayment(order.paymentReference!, order.totalOre);
      else await refundStripeSession(order.paymentReference!);
      return "REFUNDED";
    default:
      // NOT_STARTED, NOT_CONFIGURED, FAILED, VOIDED, REFUNDED: nothing to move.
      return order.paymentStatus;
  }
}
