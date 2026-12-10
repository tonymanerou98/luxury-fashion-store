import "server-only";

/** Public base URL, used for payment redirects and webhooks. */
export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

export function isStripeConfigured() {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET);
}

export function isVippsConfigured() {
  return Boolean(
    process.env.VIPPS_CLIENT_ID &&
      process.env.VIPPS_CLIENT_SECRET &&
      process.env.VIPPS_SUBSCRIPTION_KEY &&
      process.env.VIPPS_MERCHANT_SERIAL_NUMBER,
  );
}

export function paymentAvailability() {
  return { stripe: isStripeConfigured(), vipps: isVippsConfigured() };
}
