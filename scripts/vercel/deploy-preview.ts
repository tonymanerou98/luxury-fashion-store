// Creates a Vercel PREVIEW deployment from GitHub Actions (never production).
//
// - Validates the values coming from the GitHub environment "vercel-preview".
// - Refuses Stripe live keys; forces Vipps and every carrier into test mode.
// - Runs `vercel deploy --environment preview` (Vercel builds remotely), then
//   points the stable preview address VERCEL_PREVIEW_ALIAS (*.vercel.app) at
//   the new deployment. No production deployment is ever created.
// - Values are passed to the Vercel CLI as process arguments (no shell, no
//   files) and masked in the GitHub logs; nothing is printed.
//
// Usage (CI): npx tsx scripts/vercel/deploy-preview.ts
// Check only, without deploying: PREVIEW_CHECK_ONLY=true npx tsx scripts/vercel/deploy-preview.ts
import crypto from "node:crypto";
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { hashPassword } from "../../src/lib/password";

const env = process.env;
const ci = Boolean(env.GITHUB_ACTIONS);
const errors: string[] = [];
const warnings: string[] = [];
const get = (key: string) => (env[key] ?? "").trim();
const mask = (value: string) => {
  if (value && ci) console.log(`::add-mask::${value}`);
};

// Values the deployed app reads at run time.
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
  "BLOB_READ_WRITE_TOKEN",
] as const;

// Values needed while Next.js builds (pages are prerendered from the database;
// NEXT_PUBLIC_* are baked into the bundle).
const BUILD_KEYS = [
  "DATABASE_URL", "AUTH_SECRET",
  "NEXT_PUBLIC_SITE_URL", "NEXT_PUBLIC_FREE_SHIPPING_THRESHOLD_NOK",
  "NEXT_PUBLIC_COMPANY_NAME", "NEXT_PUBLIC_COMPANY_LEGAL_NAME", "NEXT_PUBLIC_COMPANY_ORG_NUMBER",
  "NEXT_PUBLIC_COMPANY_ADDRESS", "NEXT_PUBLIC_COMPANY_EMAIL", "NEXT_PUBLIC_COMPANY_PHONE", "NEXT_PUBLIC_COMPANY_HOURS",
  "NEXT_PUBLIC_MAP_TILE_URL", "NEXT_PUBLIC_MAP_TILE_ATTRIBUTION",
] as const;

const values: Record<string, string> = {};
for (const key of new Set<string>([...RUNTIME_KEYS, ...BUILD_KEYS])) values[key] = get(key);

// --- Vercel access and preview address ------------------------------------------
const token = get("VERCEL_TOKEN");
if (!token) errors.push("Secret VERCEL_TOKEN is missing.");
const project = get("VERCEL_PROJECT_NAME") || "luxury-fashion-store";
if (!/^[a-z0-9][a-z0-9._-]{0,98}$/.test(project)) errors.push("Variable VERCEL_PROJECT_NAME must be lowercase letters, digits, '.', '_' or '-'.");
const scope = get("VERCEL_SCOPE");
const alias = get("VERCEL_PREVIEW_ALIAS").toLowerCase().replace(/^https?:\/\//, "").replace(/\/+$/, "");
if (!/^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])\.vercel\.app$/.test(alias)) {
  errors.push("Variable VERCEL_PREVIEW_ALIAS is missing (expected e.g. lf-store-preview-yourname.vercel.app).");
}
values.NEXT_PUBLIC_SITE_URL = `https://${alias}`;

// --- Database (Neon, pooled) ---------------------------------------------------------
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

// --- Admin ------------------------------------------------------------------------------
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
if (!values.AUTH_SECRET) {
  values.AUTH_SECRET = crypto.randomBytes(32).toString("hex");
  warnings.push("AUTH_SECRET not set: a random one was generated for this deployment (admin sessions reset on each preview).");
} else if (values.AUTH_SECRET.length < 32) {
  errors.push("Secret AUTH_SECRET must be at least 32 characters.");
}
mask(values.AUTH_SECRET);

// --- Payments: Stripe TEST mode only, Vipps test environment --------------------------------
const stripeKey = values.STRIPE_SECRET_KEY;
if (stripeKey && !/^(sk|rk)_test_/.test(stripeKey)) {
  errors.push("STRIPE_SECRET_KEY is not a TEST key (sk_test_… / rk_test_…). Live keys are refused for Preview.");
}
if (stripeKey && !values.STRIPE_WEBHOOK_SECRET) warnings.push("STRIPE_WEBHOOK_SECRET not set: card orders will not be confirmed automatically.");
values.VIPPS_ENV = "test";

// --- Carriers: test mode only ---------------------------------------------------------------
values.BRING_TEST_MODE = "true";
values.POSTNORD_ENV = "test";
values.HELTHJEM_ENV = "test";
const carriers = (values.BRING_API_KEY ? 1 : 0) + (values.POSTNORD_CLIENT_ID ? 1 : 0) + (values.HELTHJEM_CLIENT_ID ? 1 : 0);
if (!carriers && values.SHIPPING_FIXED_RATES !== "true") {
  warnings.push("No carrier configured and SHIPPING_FIXED_RATES is not 'true': checkout will show no delivery option.");
}
if (!values.BLOB_READ_WRITE_TOKEN) warnings.push("BLOB_READ_WRITE_TOKEN not set: photo upload in /admin is disabled (existing product images still show).");
const email = Boolean(values.RESEND_API_KEY && values.EMAIL_FROM);

for (const w of warnings) console.log(ci ? `::warning::${w}` : `WARNING ${w}`);
if (errors.length) {
  for (const e of errors) console.log(ci ? `::error::${e}` : `ERROR ${e}`);
  console.log(`\n${errors.length} problem(s): nothing was deployed.`);
  process.exit(1);
}

// --- Vercel CLI ----------------------------------------------------------------------------
const base = ["--token", token, ...(scope ? ["--scope", scope] : [])];
const deployArgs = [
  "deploy",
  "--environment", "preview", // explicit: never production
  "--yes",
  "--project", project,
  "--create-if-missing",
  ...base,
  ...BUILD_KEYS.filter((k) => values[k]).flatMap((k) => ["--build-env", `${k}=${values[k]}`]),
  ...RUNTIME_KEYS.filter((k) => values[k]).flatMap((k) => ["--env", `${k}=${values[k]}`]),
];
if (deployArgs.includes("--prod") || deployArgs.includes("production")) {
  console.log("::error::Refusing: production flag detected.");
  process.exit(1);
}

const yes = (b: boolean) => (b ? "yes" : "no");
const summary = (url: string) =>
  [
    "## Vercel Preview",
    "",
    "| Item | Status |",
    "| --- | --- |",
    `| Target | **Preview** deployment only (\`vercel deploy --environment preview\`) |`,
    `| Preview address | ${url} |`,
    `| Stripe (test mode) | ${yes(Boolean(stripeKey))} |`,
    `| Carriers configured (test mode) | ${carriers} |`,
    `| Shop's fixed shipping rates | ${yes(values.SHIPPING_FIXED_RATES === "true")} |`,
    `| Photo upload (Vercel Blob) | ${yes(Boolean(values.BLOB_READ_WRITE_TOKEN))} |`,
    `| E-mails (Resend) | ${yes(email)} |`,
    "",
  ].join("\n");

if (env.PREVIEW_CHECK_ONLY === "true") {
  console.log(summary(`https://${alias}`));
  console.log(`Check only: would run "vercel deploy --environment preview --project ${project}" with ` +
    `${BUILD_KEYS.filter((k) => values[k]).length} build values and ${RUNTIME_KEYS.filter((k) => values[k]).length} runtime values.`);
  process.exit(0);
}

const vercel = (args: string[]) =>
  spawnSync("npx", ["--yes", "vercel@69", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
    env: { ...env, VERCEL_TELEMETRY_DISABLED: "1" },
    maxBuffer: 64 * 1024 * 1024,
  });

console.log(`Creating a Preview deployment of project "${project}" (Vercel builds it, ~5 minutes)…`);
const deployed = vercel(deployArgs);
const deploymentUrl = (deployed.stdout ?? "").trim().split(/\s+/).filter((s) => /^https:\/\/\S+\.vercel\.app$/.test(s)).pop();
if (deployed.status !== 0 || !deploymentUrl) {
  console.log("::error::vercel deploy failed (see the build output above).");
  process.exit(1);
}
console.log(`Preview deployment ready: ${deploymentUrl}`);

const aliased = vercel(["alias", "set", deploymentUrl, alias, ...base]);
if (aliased.status !== 0) {
  console.log(`::error::Could not point ${alias} at the preview (name taken by someone else? choose another VERCEL_PREVIEW_ALIAS).`);
  process.exit(1);
}
const text = summary(`https://${alias}`) + `\nThis run's own deployment URL: ${deploymentUrl}\n`;
if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, text);
console.log(text);
