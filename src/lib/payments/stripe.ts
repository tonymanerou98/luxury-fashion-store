import "server-only";
import Stripe from "stripe";
import { isStripeConfigured, siteUrl } from "../config";

let client: Stripe | null = null;

export function getStripe() {
  if (!isStripeConfigured()) throw new Error("Stripe er ikke konfigurert.");
  client ??= new Stripe(process.env.STRIPE_SECRET_KEY!);
  return client;
}

interface CheckoutOrder {
  id: string;
  accessToken: string;
  number: string;
  email: string;
  shippingOre: number;
  shippingLabel: string;
  items: { name: string; size: string; color: string; unitPriceOre: number; quantity: number }[];
}

/**
 * Creates a hosted Stripe Checkout session (Visa / Mastercard).
 * Card data never touches this server; Stripe handles PCI compliance and 3-D Secure.
 */
export async function createStripeCheckout(order: CheckoutOrder) {
  const stripe = getStripe();
  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = order.items.map((item) => ({
    quantity: item.quantity,
    price_data: {
      currency: "nok",
      unit_amount: item.unitPriceOre,
      product_data: { name: `${item.name} – ${item.color}, ${item.size}` },
    },
  }));
  if (order.shippingOre > 0) {
    lineItems.push({
      quantity: 1,
      price_data: {
        currency: "nok",
        unit_amount: order.shippingOre,
        product_data: { name: `Frakt: ${order.shippingLabel}` },
      },
    });
  }

  const session = await stripe.checkout.sessions.create(
    {
      mode: "payment",
      locale: "nb",
      // Payment methods (cards: Visa / Mastercard) are chosen in the Stripe Dashboard.
      customer_email: order.email,
      line_items: lineItems,
      client_reference_id: order.id,
      metadata: { orderId: order.id, orderNumber: order.number },
      // Unpaid sessions expire after 30 minutes; the webhook then releases the reserved stock.
      expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
      success_url: `${siteUrl()}/ordre/${order.id}?t=${order.accessToken}`,
      cancel_url: `${siteUrl()}/kasse?avbrutt=1`,
    },
    { idempotencyKey: `checkout-${order.id}` },
  );
  return { url: session.url!, reference: session.id };
}

/** Reads a session directly from Stripe so payment status never relies on client input. */
export async function getStripeSessionStatus(sessionId: string) {
  const session = await getStripe().checkout.sessions.retrieve(sessionId);
  return {
    paid: session.payment_status === "paid",
    expired: session.status === "expired",
    orderId: session.metadata?.orderId ?? session.client_reference_id ?? null,
    amountTotal: session.amount_total,
  };
}

/** Refunds the full amount of a paid Checkout session. */
export async function refundStripeSession(sessionId: string) {
  const stripe = getStripe();
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  const paymentIntent =
    typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
  if (!paymentIntent) throw new Error("Fant ingen betaling å refundere.");
  return stripe.refunds.create({ payment_intent: paymentIntent }, { idempotencyKey: `refund-${sessionId}` });
}

/** Closes an unpaid Checkout session so it can no longer be paid. */
export async function expireStripeSession(sessionId: string) {
  const stripe = getStripe();
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.status === "open") await stripe.checkout.sessions.expire(sessionId);
}
