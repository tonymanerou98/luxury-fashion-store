import { NextResponse, after } from "next/server";
import { sweepStalePayments } from "@/lib/payment-sync";
import { checkoutSchema } from "@/lib/checkout-schema";
import {
  CheckoutError,
  createOrder,
  markPaymentFailed,
  orderUrl,
  sendConfirmationOnce,
  shippingLabel,
} from "@/lib/orders";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { isStripeConfigured, isVippsConfigured } from "@/lib/config";
import { createStripeCheckout } from "@/lib/payments/stripe";
import { createVippsPayment, vippsReference } from "@/lib/payments/vipps";
import { db } from "@/lib/db";

export async function POST(request: Request) {
  const limit = rateLimit(`checkout:${clientIp(request.headers)}`, 10, 10 * 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "For mange forsøk. Vent litt og prøv igjen." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Ugyldig forespørsel." }, { status: 400 });
  }

  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      fieldErrors[key] ??= issue.message;
    }
    return NextResponse.json({ error: "Kontroller feltene i skjemaet.", fieldErrors }, { status: 422 });
  }

  const input = parsed.data;
  // Housekeeping after the response: release stock held by abandoned payments.
  after(() => sweepStalePayments().catch((e) => console.error("[sweep]", e)));
  let order;
  try {
    order = await createOrder(input);
  } catch (error) {
    if (error instanceof CheckoutError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error("[checkout] create order", error);
    return NextResponse.json({ error: "Noe gikk galt. Prøv igjen." }, { status: 500 });
  }

  const providerReady = input.paymentProvider === "stripe" ? isStripeConfigured() : isVippsConfigured();

  // No payment is ever simulated: without merchant keys the order is
  // registered as unpaid and the customer is told payment is not active yet.
  if (!providerReady) {
    await db.order.update({ where: { id: order.id }, data: { paymentStatus: "NOT_CONFIGURED" } });
    await sendConfirmationOnce(order.id, false);
    return NextResponse.json({ orderId: order.id, redirectUrl: orderUrl(order) });
  }

  try {
    if (input.paymentProvider === "stripe") {
      const session = await createStripeCheckout({
        id: order.id,
        accessToken: order.accessToken!,
        number: order.number,
        email: order.email,
        shippingOre: order.shippingOre,
        shippingLabel: shippingLabel(order.shippingMethod),
        items: order.items,
      });
      await db.order.update({
        where: { id: order.id },
        data: { paymentReference: session.reference, paymentStatus: "AWAITING" },
      });
      return NextResponse.json({ orderId: order.id, redirectUrl: session.url });
    }

    const reference = vippsReference(order.number);
    const payment = await createVippsPayment({
      orderId: order.id,
      accessToken: order.accessToken!,
      reference,
      amountOre: order.totalOre,
      phone: order.phone,
      description: `LUXURY FASHION ordre ${order.number}`,
    });
    await db.order.update({
      where: { id: order.id },
      data: { paymentReference: payment.reference, paymentStatus: "AWAITING" },
    });
    return NextResponse.json({ orderId: order.id, redirectUrl: payment.url });
  } catch (error) {
    console.error("[checkout] payment provider", error);
    await markPaymentFailed(order.id); // releases the reserved stock
    return NextResponse.json(
      { error: "Betalingen kunne ikke startes. Prøv igjen eller velg en annen betalingsmåte." },
      { status: 502 },
    );
  }
}
