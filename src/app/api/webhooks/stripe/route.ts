import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripe } from "@/lib/payments/stripe";
import { isStripeConfigured } from "@/lib/config";
import { markOrderPaid, markPaymentFailed } from "@/lib/orders";
import { db } from "@/lib/db";

export async function POST(request: Request) {
  if (!isStripeConfigured()) {
    return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  const payload = await request.text();
  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(payload, signature ?? "", process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const session = event.data.object;
    const orderId = session.metadata?.orderId;
    if (orderId && session.payment_status === "paid") {
      const order = await db.order.findUnique({ where: { id: orderId } });
      if (order && order.totalOre === session.amount_total) {
        await markOrderPaid(orderId, "CAPTURED");
      }
    }
  }

  if (event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed") {
    const orderId = event.data.object.metadata?.orderId;
    if (orderId) await markPaymentFailed(orderId);
  }

  return NextResponse.json({ received: true });
}
