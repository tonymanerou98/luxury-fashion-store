import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripe } from "@/lib/payments/stripe";
import { isStripeConfigured } from "@/lib/config";
import { syncPaymentStatus } from "@/lib/payment-sync";
import { db } from "@/lib/db";

export async function POST(request: Request) {
  if (!isStripeConfigured()) {
    return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  const payload = await request.text();
  let event: Stripe.Event;
  try {
    event = await getStripe().webhooks.constructEventAsync(payload, signature ?? "", process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  // The event only tells us *which* order to look at: its status is always
  // re-read from Stripe (session + PaymentIntent) before anything changes.
  let orderId: string | undefined;
  if (event.type.startsWith("checkout.session.")) {
    orderId = (event.data.object as Stripe.Checkout.Session).metadata?.orderId;
  } else if (event.type.startsWith("payment_intent.")) {
    orderId = (event.data.object as Stripe.PaymentIntent).metadata?.orderId;
  }

  if (orderId) {
    const order = await db.order.findUnique({ where: { id: orderId } });
    if (order?.paymentProvider === "stripe" && order.paymentReference) {
      if (order.status === "PENDING_PAYMENT") {
        await syncPaymentStatus(order.id);
      } else if (event.type === "payment_intent.canceled" && order.paymentStatus === "AUTHORIZED") {
        // The card authorisation expired or was cancelled in the Stripe Dashboard.
        await db.order.update({ where: { id: order.id }, data: { paymentStatus: "VOIDED" } });
      }
    }
  }

  return NextResponse.json({ received: true });
}
