import "server-only";
import { db } from "./db";
import { isStripeConfigured, isVippsConfigured } from "./config";
import { getStripeSessionStatus } from "./payments/stripe";
import { getVippsPayment } from "./payments/vipps";
import { markOrderPaid, markPaymentFailed } from "./orders";

/**
 * Asks the payment provider for the real status of an order's payment.
 * Used on the confirmation page and by the stale-order sweep, as a
 * complement to webhooks. Never marks anything paid without the provider.
 */
export async function syncPaymentStatus(orderId: string) {
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order || !order.paymentReference || order.status !== "PENDING_PAYMENT") return;

  try {
    if (order.paymentProvider === "stripe" && isStripeConfigured()) {
      const session = await getStripeSessionStatus(order.paymentReference);
      const matches = session.orderId === order.id && session.amountTotal === order.totalOre;
      if (matches && session.state === "authorized" && session.amountCapturable === order.totalOre) {
        await markOrderPaid(order.id, "AUTHORIZED");
      } else if (matches && session.state === "captured") {
        await markOrderPaid(order.id, "CAPTURED");
      } else if (session.state === "expired" || session.state === "cancelled") {
        await markPaymentFailed(order.id);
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

/**
 * Re-checks orders still waiting for payment after 45 minutes, in case a
 * webhook was missed, so reserved stock is released for abandoned payments.
 */
export async function sweepStalePayments(limit = 20) {
  const stale = await db.order.findMany({
    where: {
      status: "PENDING_PAYMENT",
      paymentStatus: "AWAITING",
      createdAt: { lt: new Date(Date.now() - 45 * 60_000) },
    },
    select: { id: true },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
  for (const { id } of stale) await syncPaymentStatus(id);
  return stale.length;
}
