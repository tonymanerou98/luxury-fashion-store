import { NextResponse } from "next/server";
import { verifyVippsWebhook } from "@/lib/payments/vipps";
import { db } from "@/lib/db";
import { syncPaymentStatus } from "@/lib/payment-sync";

/**
 * Receives Vipps ePayment webhooks. The signature is verified, then the
 * payment status is re-read from the Vipps API before anything changes.
 */
export async function POST(request: Request) {
  const body = await request.text();
  const url = new URL(request.url);
  const valid = verifyVippsWebhook({
    body,
    pathAndQuery: url.pathname + url.search,
    headers: request.headers,
  });
  if (!valid) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });

  let event: { reference?: string };
  try {
    event = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "Bad payload" }, { status: 400 });
  }

  if (event.reference) {
    const order = await db.order.findFirst({ where: { paymentReference: event.reference } });
    if (order) await syncPaymentStatus(order.id);
  }
  return NextResponse.json({ received: true });
}
