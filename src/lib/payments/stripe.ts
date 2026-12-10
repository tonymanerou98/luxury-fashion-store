import "server-only";
import Stripe from "stripe";
import { isStripeConfigured, siteUrl } from "../config";

let client: Stripe | null = null;

export function getStripe() {
  if (!isStripeConfigured()) throw new Error("Stripe er ikke konfigurert.");
  // STRIPE_API_URL points the SDK at a local test server (e.g. stripe-mock).
  // It is ignored in production builds.
  const local = process.env.NODE_ENV !== "production" && process.env.STRIPE_API_URL ? new URL(process.env.STRIPE_API_URL) : null;
  client ??= new Stripe(
    process.env.STRIPE_SECRET_KEY!,
    local
      ? { host: local.hostname, port: Number(local.port || 80), protocol: local.protocol.replace(":", "") as "http" | "https" }
      : undefined,
  );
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
      // The card is only authorised at checkout; the amount is captured when
      // the parcel is shipped (Admin → "Merk som sendt"). Card authorisations
      // last about 7 days, so ship (or capture) within that time.
      payment_intent_data: {
        capture_method: "manual",
        metadata: { orderId: order.id, orderNumber: order.number },
      },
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

export type StripePaymentState = "pending" | "authorized" | "captured" | "cancelled" | "expired";

/**
 * Reads a session and its PaymentIntent directly from Stripe, so the payment
 * status never relies on client input or on the webhook payload alone.
 */
export async function getStripeSessionStatus(sessionId: string) {
  const session = await getStripe().checkout.sessions.retrieve(sessionId, { expand: ["payment_intent"] });
  const intent = typeof session.payment_intent === "object" ? session.payment_intent : null;
  let state: StripePaymentState = "pending";
  if (intent?.status === "requires_capture") state = "authorized";
  else if (intent?.status === "succeeded") state = "captured";
  else if (intent?.status === "canceled") state = "cancelled";
  else if (session.status === "expired") state = "expired";
  return {
    state,
    orderId: session.metadata?.orderId ?? session.client_reference_id ?? null,
    amountTotal: session.amount_total,
    paymentIntentId: intent?.id ?? null,
    /** Amount authorised on the card (øre) */
    amountCapturable: intent?.amount_capturable ?? 0,
  };
}

async function paymentIntentOf(sessionId: string) {
  const session = await getStripe().checkout.sessions.retrieve(sessionId);
  const id = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
  if (!id) throw new Error("Fant ingen kortbetaling for denne ordren.");
  return id;
}

/** Captures an authorised card payment (when the parcel is shipped). */
export async function captureStripeSession(sessionId: string, amountOre: number) {
  const stripe = getStripe();
  const id = await paymentIntentOf(sessionId);
  const intent = await stripe.paymentIntents.retrieve(id);
  if (intent.status === "succeeded") return intent;
  if (intent.status !== "requires_capture") {
    throw new Error(`Kortbetalingen kan ikke trekkes (status: ${intent.status}).`);
  }
  return stripe.paymentIntents.capture(id, { amount_to_capture: amountOre }, { idempotencyKey: `capture-${id}` });
}

/** Releases an authorised, not yet captured, card payment. */
export async function cancelStripeAuthorization(sessionId: string) {
  const stripe = getStripe();
  const id = await paymentIntentOf(sessionId);
  const intent = await stripe.paymentIntents.retrieve(id);
  if (intent.status === "canceled") return intent;
  return stripe.paymentIntents.cancel(id, {}, { idempotencyKey: `cancel-${id}` });
}

/** Refunds a captured card payment (full amount unless given). */
export async function refundStripeSession(sessionId: string, amountOre?: number) {
  const id = await paymentIntentOf(sessionId);
  return getStripe().refunds.create(
    { payment_intent: id, ...(amountOre ? { amount: amountOre } : {}) },
    { idempotencyKey: `refund-${id}-${amountOre ?? "full"}` },
  );
}

/** Closes an unpaid Checkout session so it can no longer be paid. */
export async function expireStripeSession(sessionId: string) {
  const stripe = getStripe();
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.status === "open") await stripe.checkout.sessions.expire(sessionId);
}
