import "server-only";
import { db } from "./db";
import { isStripeConfigured, isVippsConfigured } from "./config";
import { getStripeSessionStatus } from "./payments/stripe";
import { getVippsPayment } from "./payments/vipps";
import { markOrderPaid, markPaymentFailed } from "./orders";

/**
 * Asks the payment provider for the real status of an order's payment.
 * Used on the order confirmation page as a complement to webhooks.
 */
export async function syncPaymentStatus(orderId: string) {
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order || !order.paymentReference || order.status !== "PENDING_PAYMENT") return;

  try {
    if (order.paymentProvider === "stripe" && isStripeConfigured()) {
      const session = await getStripeSessionStatus(order.paymentReference);
      if (session.paid && session.orderId === order.id && session.amountTotal === order.totalOre) {
        await markOrderPaid(order.id, "CAPTURED");
      }
    }
    if (order.paymentProvider === "vipps" && isVippsConfigured()) {
      const payment = await getVippsPayment(order.paymentReference);
      if (payment.state === "AUTHORIZED" && payment.amount.value === order.totalOre) {
        await markOrderPaid(order.id, "AUTHORIZED");
      } else if (["ABORTED", "EXPIRED", "TERMINATED"].includes(payment.state)) {
        await markPaymentFailed(order.id);
      }
    }
  } catch (error) {
    console.error("[payment-sync]", error);
  }
}
