// Prepares a Cloudflare *Preview* upload inside GitHub Actions (never production).
//
// Reads values from the environment (GitHub environment secrets / variables),
// validates them, forces every payment and carrier integration into test mode,
// and writes two git-ignored files on the runner only:
//   - .dev.vars              runtime values, uploaded with `--secrets-file`
//   - .env.production.local  build-time values (NEXT_PUBLIC_*, DATABASE_URL, AUTH_SECRET)
// It also puts the D1 database id into the runner's copy of wrangler.jsonc.
// With CF_STORAGE_MODE=kv-free it first copies the card-free configuration from
// cloudflare/free-preview/ (Workers KV instead of R2) over the runner's copies of
// wrangler.jsonc and open-next.config.ts.
// No value is ever printed: secrets are masked and only "set / not set" is reported.
//
// Usage (CI): npx tsx scripts/cloudflare/prepare-preview.ts
import crypto from "node:crypto";
import fs from "node:fs";
import { hashPassword } from "../../src/lib/password";

const env = process.env;
const errors: string[] = [];
const warnings: string[] = [];
const get = (key: string) => (env[key] ?? "").trim();
const mask = (value: string) => {
  if (value && env.GITHUB_ACTIONS) console.log(`::add-mask::${value}`);
};

// Values the Worker reads at runtime (see .dev.vars.example).
const RUNTIME_KEYS = [
  "DATABASE_URL", "AUTH_SECRET", "ADMIN_EMAIL", "ADMIN_PASSWORD_HASH",
  "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET",
  "VIPPS_CLIENT_ID", "VIPPS_CLIENT_SECRET", "VIPPS_SUBSCRIPTION_KEY", "VIPPS_WEBHOOK_SECRET",
  "VIPPS_MERCHANT_SERIAL_NUMBER", "VIPPS_ENV",
  "BRING_API_UID", "BRING_API_KEY", "BRING_CUSTOMER_NUMBER", "BRING_SERVICES", "BRING_TEST_MODE",
  "POSTNORD_CLIENT_ID", "POSTNORD_CLIENT_SECRET", "POSTNORD_CUSTOMER_NUMBER", "POSTNORD_SERVICES",
  "POSTNORD_ENV", "POSTNORD_PICKUP_TYPE",
  "HELTHJEM_CLIENT_ID", "HELTHJEM_CLIENT_SECRET", "HELTHJEM_SHOP_ID", "HELTHJEM_ENV",
  "HELTHJEM_PRICE_HOME_NOK", "HELTHJEM_PRICE_SERVICE_POINT_NOK", "HELTHJEM_PRICE_LOCKER_NOK",
  "SHIPPING_FIXED_RATES",
  "SHIP_FROM_NAME", "SHIP_FROM_ADDRESS", "SHIP_FROM_POSTAL_CODE", "SHIP_FROM_CITY", "SHIP_FROM_PHONE", "SHIP_FROM_EMAIL",
  "PARCEL_DEFAULT_LENGTH_CM", "PARCEL_DEFAULT_WIDTH_CM", "PARCEL_DEFAULT_HEIGHT_CM",
  "RESEND_API_KEY", "EMAIL_FROM", "ORDER_NOTIFICATION_EMAIL",
  "R2_PUBLIC_URL",
] as const;

// Values baked into the build (Next.js reads .env.production.local during `next build`).
const BUILD_KEYS = [
  "DATABASE_URL", "AUTH_SECRET",
  "NEXT_PUBLIC_SITE_URL", "NEXT_PUBLIC_FREE_SHIPPING_THRESHOLD_NOK",
  "NEXT_PUBLIC_COMPANY_NAME", "NEXT_PUBLIC_COMPANY_LEGAL_NAME", "NEXT_PUBLIC_COMPANY_ORG_NUMBER",
  "NEXT_PUBLIC_COMPANY_ADDRESS", "NEXT_PUBLIC_COMPANY_EMAIL", "NEXT_PUBLIC_COMPANY_PHONE", "NEXT_PUBLIC_COMPANY_HOURS",
  "NEXT_PUBLIC_MAP_TILE_URL", "NEXT_PUBLIC_MAP_TILE_ATTRIBUTION",
] as const;

const values: Record<string, string> = {};
for (const key of new Set<string>([...RUNTIME_KEYS, ...BUILD_KEYS])) values[key] = get(key);

// --- Storage mode: "r2" (default) or "kv-free" (no payment method needed) -------
const mode = get("CF_STORAGE_MODE") || "r2";
if (mode !== "r2" && mode !== "kv-free") errors.push(`Variable CF_STORAGE_MODE must be "r2" or "kv-free" (got "${mode}").`);
const kvFree = mode === "kv-free";
const kvCacheId = get("CF_KV_CACHE_ID");
const kvImagesId = get("CF_KV_IMAGES_ID");
if (kvFree) {
  if (!/^[0-9a-f]{32}$/i.test(kvCacheId)) errors.push("Variable CF_KV_CACHE_ID is missing or not a KV namespace id (32 characters).");
  if (!/^[0-9a-f]{32}$/i.test(kvImagesId)) errors.push("Variable CF_KV_IMAGES_ID is missing or not a KV namespace id (32 characters).");
  if (kvCacheId && kvCacheId === kvImagesId) errors.push("CF_KV_CACHE_ID and CF_KV_IMAGES_ID must be two different KV namespaces.");
}

// --- Cloudflare access -------------------------------------------------------
if (!get("CLOUDFLARE_API_TOKEN")) errors.push("Secret CLOUDFLARE_API_TOKEN is missing.");
if (!/^[0-9a-f]{32}$/i.test(get("CLOUDFLARE_ACCOUNT_ID"))) errors.push("Secret CLOUDFLARE_ACCOUNT_ID is missing or not a 32-character id.");
const d1Id = get("CF_D1_DATABASE_ID");
if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(d1Id)) {
  errors.push("Variable CF_D1_DATABASE_ID is missing or not a D1 database id (xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx).");
}

// --- Database (Neon, pooled) ---------------------------------------------------
if (get("NEON_WS_PROXY")) errors.push("NEON_WS_PROXY must never be set outside local tests.");
const dbUrl = values.DATABASE_URL;
if (!/^postgres(ql)?:\/\//.test(dbUrl)) {
  errors.push("Secret DATABASE_URL is missing or is not a PostgreSQL URL (use the Neon *pooled* connection string).");
} else {
  try {
    const u = new URL(dbUrl);
    mask(u.hostname); mask(u.username); mask(decodeURIComponent(u.password));
    if (!u.hostname.includes("-pooler")) warnings.push("DATABASE_URL does not look like a Neon *pooled* URL (host without '-pooler').");
  } catch {
    errors.push("Secret DATABASE_URL is not a valid URL.");
  }
}
for (const key of ["DATABASE_URL_DIRECT"]) {
  const v = get(key);
  if (v) try { const u = new URL(v); mask(u.hostname); mask(u.username); mask(decodeURIComponent(u.password)); } catch { /* checked when used */ }
}

// --- Admin ----------------------------------------------------------------------
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.ADMIN_EMAIL)) errors.push("Secret ADMIN_EMAIL is missing or not an e-mail address.");
const adminPassword = env.ADMIN_PASSWORD ?? "";
if (values.ADMIN_PASSWORD_HASH) {
  if (!/^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/.test(values.ADMIN_PASSWORD_HASH)) errors.push("Secret ADMIN_PASSWORD_HASH has the wrong format (expected scrypt:<salt>:<hash>).");
} else if (adminPassword.length >= 10) {
  values.ADMIN_PASSWORD_HASH = hashPassword(adminPassword);
  mask(values.ADMIN_PASSWORD_HASH);
} else {
  errors.push("Secret ADMIN_PASSWORD is missing or shorter than 10 characters (or provide ADMIN_PASSWORD_HASH).");
}

// AUTH_SECRET signs admin sessions and shipping quotes. If none is stored, a new
// random one is made for this upload (admins then simply log in again).
if (!values.AUTH_SECRET) {
  values.AUTH_SECRET = crypto.randomBytes(32).toString("hex");
  warnings.push("AUTH_SECRET not set: a random one was generated for this upload (admin sessions reset on each upload).");
} else if (values.AUTH_SECRET.length < 32) {
  errors.push("Secret AUTH_SECRET must be at least 32 characters.");
}
mask(values.AUTH_SECRET);

// --- Public URLs ------------------------------------------------------------------
values.NEXT_PUBLIC_SITE_URL = values.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
if (!/^https:\/\/[^/]+$/.test(values.NEXT_PUBLIC_SITE_URL)) {
  errors.push("Variable NEXT_PUBLIC_SITE_URL is missing (expected https://preview-luxury-fashion-store.<subdomain>.workers.dev).");
}
values.R2_PUBLIC_URL = values.R2_PUBLIC_URL.replace(/\/+$/, "");
if (kvFree) {
  values.R2_PUBLIC_URL = ""; // photos are stored in Workers KV and served by /bilder/...
} else if (!/^https:\/\/[^/]+$/.test(values.R2_PUBLIC_URL)) {
  errors.push("Variable R2_PUBLIC_URL is missing (public URL of the R2 bucket, e.g. https://pub-xxxx.r2.dev).");
}

// --- Payments: Stripe TEST mode only, Vipps test environment ------------------------
const stripeKey = values.STRIPE_SECRET_KEY;
if (stripeKey && !/^(sk|rk)_test_/.test(stripeKey)) {
  errors.push("STRIPE_SECRET_KEY is not a TEST key (sk_test_… / rk_test_…). Live keys are refused for Preview.");
}
if (stripeKey && !values.STRIPE_WEBHOOK_SECRET) warnings.push("STRIPE_WEBHOOK_SECRET not set: card orders will not be confirmed automatically.");
values.VIPPS_ENV = "test";

// --- Carriers: test mode only (no real, billed bookings) -----------------------------
values.BRING_TEST_MODE = "true";
values.POSTNORD_ENV = "test";
values.HELTHJEM_ENV = "test";
const carriers = (values.BRING_API_KEY ? 1 : 0) + (values.POSTNORD_CLIENT_ID ? 1 : 0) + (values.HELTHJEM_CLIENT_ID ? 1 : 0);
if (!carriers && values.SHIPPING_FIXED_RATES !== "true") {
  warnings.push("No carrier configured and SHIPPING_FIXED_RATES is not 'true': checkout will show no delivery option.");
}

// --- E-mail ----------------------------------------------------------------------------
const email = Boolean(values.RESEND_API_KEY && values.EMAIL_FROM);
if (values.RESEND_API_KEY && !values.EMAIL_FROM) warnings.push("RESEND_API_KEY set without EMAIL_FROM: no e-mails will be sent.");

for (const w of warnings) console.log(env.GITHUB_ACTIONS ? `::warning::${w}` : `WARNING ${w}`);
if (errors.length) {
  for (const e of errors) console.log(env.GITHUB_ACTIONS ? `::error::${e}` : `ERROR ${e}`);
  console.log(`\n${errors.length} problem(s): nothing was built or uploaded.`);
  process.exit(1);
}

// --- Write the files (runner only, never committed) -------------------------------------
const line = (key: string) => `${key}=${JSON.stringify(values[key])}`;
const header = "# Generated in CI by scripts/cloudflare/prepare-preview.ts. Never commit.\n";
fs.writeFileSync(".dev.vars", header + RUNTIME_KEYS.filter((k) => values[k]).map(line).join("\n") + "\n", { mode: 0o600 });
fs.writeFileSync(".env.production.local", header + BUILD_KEYS.filter((k) => values[k]).map(line).join("\n") + "\n", { mode: 0o600 });

const wranglerPath = "wrangler.jsonc";
if (kvFree) {
  fs.copyFileSync("cloudflare/free-preview/wrangler.jsonc", wranglerPath);
  fs.copyFileSync("cloudflare/free-preview/open-next.config.ts", "open-next.config.ts");
}
const placeholder = "00000000-0000-0000-0000-000000000000";
let wrangler = fs.readFileSync(wranglerPath, "utf8");
if (wrangler.includes(placeholder)) {
  wrangler = wrangler.replace(placeholder, d1Id);
} else if (!wrangler.includes(d1Id)) {
  console.log("::error::wrangler.jsonc has neither the D1 placeholder nor CF_D1_DATABASE_ID.");
  process.exit(1);
}
if (kvFree) {
  wrangler = wrangler.replace("KV_CACHE_NAMESPACE_ID", kvCacheId).replace("KV_IMAGES_NAMESPACE_ID", kvImagesId);
  if (/r2_buckets|NAMESPACE_ID/.test(wrangler.replace(/\/\/.*$/gm, ""))) {
    console.log("::error::Card-free configuration still references R2 or a missing KV id.");
    process.exit(1);
  }
}
fs.writeFileSync(wranglerPath, wrangler);

// --- Summary (no values) ------------------------------------------------------------------
const yes = (b: boolean) => (b ? "yes" : "no");
const summary = [
  "## Cloudflare Preview: configuration check",
  "",
  "| Item | Status |",
  "| --- | --- |",
  `| Target | Preview upload only (\`wrangler versions upload\`), no production deploy |`,
  `| Storage | ${kvFree ? "Workers KV + D1 (card-free)" : "R2 + D1"} |`,
  `| Admin login configured | yes |`,
  `| AUTH_SECRET stored | ${yes(Boolean(get("AUTH_SECRET")))} |`,
  `| Stripe (test mode) | ${yes(Boolean(stripeKey))} |`,
  `| Vipps (test environment) | ${yes(Boolean(values.VIPPS_CLIENT_ID))} |`,
  `| Carriers configured (test mode) | ${carriers} |`,
  `| Shop's fixed shipping rates | ${yes(values.SHIPPING_FIXED_RATES === "true")} |`,
  `| E-mails (Resend) | ${yes(email)} |`,
  `| Order alerts | ${yes(email && Boolean(values.ORDER_NOTIFICATION_EMAIL))} |`,
  "",
].join("\n");
if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, summary + "\n");
console.log(summary);
console.log("Configuration OK: .dev.vars and .env.production.local written on the runner.");
