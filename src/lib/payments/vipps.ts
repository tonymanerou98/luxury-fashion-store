import "server-only";
import crypto from "node:crypto";
import { isVippsConfigured, siteUrl } from "../config";

/**
 * Vipps MobilePay ePayment API integration.
 * Docs: https://developer.vippsmobilepay.com/docs/APIs/epayment-api/
 *
 * Flow: create payment -> customer approves in the Vipps app -> AUTHORIZED.
 * Norwegian rules require capturing only when goods are shipped, so the
 * admin "Merk som sendt" action captures the authorised amount.
 */

const BASE_URL =
  // Local test servers only: ignored in production builds.
  (process.env.NODE_ENV !== "production" && process.env.VIPPS_API_URL) ||
  (process.env.VIPPS_ENV === "production" ? "https://api.vipps.no" : "https://apitest.vipps.no");

function commonHeaders() {
  return {
    "Ocp-Apim-Subscription-Key": process.env.VIPPS_SUBSCRIPTION_KEY!,
    "Merchant-Serial-Number": process.env.VIPPS_MERCHANT_SERIAL_NUMBER!,
    "Vipps-System-Name": "luxury-fashion",
    "Vipps-System-Version": "1.0.0",
    "Vipps-System-Plugin-Name": "luxury-fashion-nextjs",
    "Vipps-System-Plugin-Version": "1.0.0",
  };
}

let cachedToken: { token: string; expiresAt: number } | null = null;

async function getAccessToken() {
  if (!isVippsConfigured()) throw new Error("Vipps er ikke konfigurert.");
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.token;

  const res = await fetch(`${BASE_URL}/accesstoken/get`, {
    method: "POST",
    headers: {
      ...commonHeaders(),
      client_id: process.env.VIPPS_CLIENT_ID!,
      client_secret: process.env.VIPPS_CLIENT_SECRET!,
    },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Vipps access token feilet (${res.status})`);
  const data = (await res.json()) as { access_token: string; expires_in: string | number };
  cachedToken = { token: data.access_token, expiresAt: Date.now() + Number(data.expires_in) * 1000 };
  return cachedToken.token;
}

async function vippsFetch(path: string, init: RequestInit & { idempotencyKey?: string } = {}) {
  const token = await getAccessToken();
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      ...commonHeaders(),
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init.idempotencyKey ? { "Idempotency-Key": init.idempotencyKey } : {}),
      ...init.headers,
    },
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Vipps ${path} feilet (${res.status}): ${body.slice(0, 300)}`);
  }
  return res.json();
}

/** Vipps references must be 8–64 chars of [a-zA-Z0-9-]. */
export function vippsReference(orderNumber: string) {
  return `${orderNumber}-${crypto.randomBytes(3).toString("hex")}`;
}

export async function createVippsPayment(input: {
  orderId: string;
  accessToken: string;
  reference: string;
  amountOre: number;
  phone: string;
  description: string;
}) {
  const phone = input.phone.replace(/\D/g, "");
  const data = (await vippsFetch("/epayment/v1/payments", {
    method: "POST",
    idempotencyKey: input.reference,
    body: JSON.stringify({
      amount: { currency: "NOK", value: input.amountOre },
      paymentMethod: { type: "WALLET" },
      customer: phone ? { phoneNumber: phone.length === 8 ? `47${phone}` : phone } : undefined,
      reference: input.reference,
      userFlow: "WEB_REDIRECT",
      returnUrl: `${siteUrl()}/ordre/${input.orderId}?t=${input.accessToken}`,
      paymentDescription: input.description.slice(0, 100),
    }),
  })) as { redirectUrl: string; reference: string };
  return { url: data.redirectUrl, reference: data.reference };
}

export type VippsState = "CREATED" | "AUTHORIZED" | "ABORTED" | "EXPIRED" | "TERMINATED";

export async function getVippsPayment(reference: string) {
  return (await vippsFetch(`/epayment/v1/payments/${encodeURIComponent(reference)}`)) as {
    state: VippsState;
    amount: { value: number; currency: string };
    aggregate: { capturedAmount: { value: number }; authorizedAmount: { value: number } };
  };
}

export async function captureVippsPayment(reference: string, amountOre: number) {
  return vippsFetch(`/epayment/v1/payments/${encodeURIComponent(reference)}/capture`, {
    method: "POST",
    idempotencyKey: `capture-${reference}`,
    body: JSON.stringify({ modificationAmount: { currency: "NOK", value: amountOre } }),
  });
}

export async function cancelVippsPayment(reference: string) {
  return vippsFetch(`/epayment/v1/payments/${encodeURIComponent(reference)}/cancel`, {
    method: "POST",
    idempotencyKey: `cancel-${reference}`,
  });
}

/**
 * Verifies a Vipps webhook signature (HMAC-SHA256).
 * https://developer.vippsmobilepay.com/docs/APIs/webhooks-api/request-authentication/
 */
export function verifyVippsWebhook(params: {
  body: string;
  pathAndQuery: string;
  headers: Headers;
}) {
  const secret = process.env.VIPPS_WEBHOOK_SECRET;
  if (!secret) return false;
  const date = params.headers.get("x-ms-date");
  const contentHash = params.headers.get("x-ms-content-sha256");
  const host = params.headers.get("host");
  const authorization = params.headers.get("authorization");
  if (!date || !contentHash || !host || !authorization) return false;

  const expectedHash = crypto.createHash("sha256").update(params.body, "utf8").digest("base64");
  if (expectedHash !== contentHash) return false;

  const stringToSign = `POST\n${params.pathAndQuery}\n${date};${host};${contentHash}`;
  const signature = crypto.createHmac("sha256", secret).update(stringToSign, "utf8").digest("base64");
  const expected = `HMAC-SHA256 SignedHeaders=x-ms-date;host;x-ms-content-sha256&Signature=${signature}`;

  const a = Buffer.from(expected);
  const b = Buffer.from(authorization);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function refundVippsPayment(reference: string, amountOre: number) {
  return vippsFetch(`/epayment/v1/payments/${encodeURIComponent(reference)}/refund`, {
    method: "POST",
    idempotencyKey: `refund-${reference}`,
    body: JSON.stringify({ modificationAmount: { currency: "NOK", value: amountOre } }),
  });
}
