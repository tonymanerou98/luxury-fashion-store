# Deploying LUXURY FASHION on Cloudflare Workers

The app runs on Cloudflare Workers through the official adapter
[`@opennextjs/cloudflare`](https://opennext.js.org/cloudflare). The existing
paths keep working unchanged: local development (SQLite, `npm run dev`) and
Vercel (`npm run build:prod`).

> **No computer setup?** `docs/cloudflare-github-actions.md` (in French)
> builds and uploads the **Preview** on GitHub's servers with the workflow
> `.github/workflows/cloudflare-preview.yml`: nothing to install locally, and
> no production deploy.

This guide has two clearly separated stages:

| | **Part A: Preview** | **Part B: Production** |
| --- | --- | --- |
| Command | `npm run cf:upload -- --preview-alias preview --secrets-file .dev.vars` | `npm run cf:deploy` |
| What happens | Uploads a *version* with its own preview URL. It receives **no traffic**; the Worker's main address is not changed. | Makes a version **live** on the Worker's main address (and any custom domain). |
| Secrets | Passed with `--secrets-file` (attached to the version only) | Dashboard or `wrangler secret put` (each of these deploys) |
| Payments | Stripe **test** keys, Vipps **test** environment | Live keys |
| When | Now | Only after the owner explicitly approves going live |

> **Rules for this project**
>
> - Nothing in this repository deploys automatically. Every Cloudflare command
>   is run manually by the owner, after `npx wrangler login`.
> - Do **not** run `npm run cf:deploy`, `npx wrangler deploy` or
>   `npx wrangler versions deploy` during the Preview stage.
> - Do **not** merge into, or deploy from, the `main` branch. Work on
>   `claude/stoic-archimedes-s40a4i`.
> - Do **not** enable any paid resource or plan (Workers Paid, R2 beyond the
>   free tier, Cloudflare Images paid, Neon paid, Resend paid, …) without the
>   owner's explicit approval.

---

## ⚠️ Warning: actions that deploy without saying so

These actions create a new Worker version **and immediately deploy it** to the
Worker's main address, which counts as a production deployment. Do not use any
of them during the Preview stage:

1. **Adding or editing a variable or secret in the Cloudflare dashboard**
   (Workers & Pages → `luxury-fashion-store` → Settings → Variables and
   Secrets). Saving there deploys a new version.
2. **`npx wrangler secret put NAME`** and **`npx wrangler secret bulk`**: both
   deploy a new version.
3. **Connecting the GitHub repository in the dashboard** (Workers Builds /
   "Connect to Git"): it starts automatic builds, and pushes to the production
   branch run `wrangler deploy`. Leave it disconnected for this guide.
4. **Rollback / "Deploy version"** buttons in the dashboard's Deployments tab.

For the Preview stage, secrets go **only** through
`--secrets-file .dev.vars` on the upload command (Part A, step A8).
`npx wrangler versions secret put NAME` is the other non-deploying alternative:
it creates a new version without deploying it.

---

## Part A: Preview deployment

### A1. Prerequisites (your computer)

- A Cloudflare account (free).
- Node.js 22.
- macOS or Linux. **On Windows, use WSL (Ubuntu)**: the adapter does not
  support native Windows builds.

```bash
git clone -b claude/stoic-archimedes-s40a4i https://github.com/tonymanerou98/luxury-fashion-store.git
```

```bash
cd luxury-fashion-store
```

```bash
npm ci
```

```bash
npx wrangler login
```

`wrangler login` opens your browser to authorise Wrangler on your account. It
does not deploy anything.

### A2. Cloudflare resources (free tiers)

| Resource | Used for | Cost |
| --- | --- | --- |
| R2 bucket `luxury-fashion-store-images` | Product photos uploaded in `/admin` | Free tier (10 GB storage); **R2 requires a payment method on the account before it can be enabled**: owner's decision |
| R2 bucket `luxury-fashion-store-opennext-cache` | Next.js page cache | Same free tier |
| D1 database `luxury-fashion-store-tag-cache` | Cache refresh after product edits | Free tier |
| Workers Free plan | Runs the site | Free |

> **Owner approval needed:** enabling R2 means adding a payment method in the
> Cloudflare dashboard (R2 → "Purchase R2 Plan" shows a USD 0 free tier).
> Only continue once you have decided to do so. Do not upgrade to Workers
> Paid at this stage.

Create the resources, one command at a time:

```bash
npx wrangler r2 bucket create luxury-fashion-store-images
```

```bash
npx wrangler r2 bucket create luxury-fashion-store-opennext-cache
```

```bash
npx wrangler d1 create luxury-fashion-store-tag-cache
```

Then:

1. **D1 id**: copy the `database_id` printed by the last command into
   `wrangler.jsonc`, replacing `00000000-0000-0000-0000-000000000000`. This
   id is not a secret; commit it to `claude/stoic-archimedes-s40a4i` only.
2. **Public photo URL**: Cloudflare dashboard → R2 →
   `luxury-fashion-store-images` → Settings → Public access → enable the
   **r2.dev** URL. Copy it (for example `https://pub-xxxxxxxx.r2.dev`), without
   a trailing `/`. This becomes `R2_PUBLIC_URL`. The r2.dev URL is rate-limited
   and meant for testing; production should use a custom domain (Part B).
3. **Your preview address**: Workers & Pages → Overview shows your
   `workers.dev` subdomain. The preview URL will be:

   ```text
   https://preview-luxury-fashion-store.<your-subdomain>.workers.dev
   ```

   Preview URLs are public to anyone who has the link. To restrict access,
   you can put Cloudflare Access (Zero Trust free plan, up to 50 users) in
   front of it.

### A3. Database (Neon)

1. **Recommended:** in the Neon console, create a branch named `preview`
   (free). Test orders then never touch your main data.
2. From the Neon console (Connect), copy two connection strings for that
   branch:
   - the **pooled** string: host contains `-pooler`. Used by the website
     (`DATABASE_URL` in A7 and A8).
   - the **direct** string: host without `-pooler`. Used only for migrations.
3. Apply the database structure:

   ```bash
   DATABASE_URL="<Neon direct URL>" npm run db:prod:migrate
   ```

4. Demo products: **only if the database has no products yet**. The seed
   updates any product with the same slug, so it would overwrite products you
   have already edited.

   ```bash
   DATABASE_URL="<Neon direct URL>" npm run db:prod:seed
   ```

### A4. Admin dashboard (`/admin`)

| Variable | Value |
| --- | --- |
| `ADMIN_EMAIL` | The email address you log in with at `/admin/logg-inn`. It is only a login identity; it does not receive mail. |
| `ADMIN_PASSWORD_HASH` | Generated below. Your password itself is never stored. |
| `AUTH_SECRET` | Random value that signs the admin session cookie. |

Generate `ADMIN_PASSWORD_HASH` (the password is typed hidden, not saved in
shell history):

```bash
read -rs -p "Admin password: " P && echo && P="$P" node -e 'const c=require("crypto");const s=c.randomBytes(16);console.log("scrypt:"+s.toString("hex")+":"+c.scryptSync(process.env.P,s,64).toString("hex"))'; unset P
```

Generate `AUTH_SECRET`:

```bash
openssl rand -hex 32
```

### A5. Email notifications (Resend, free tier)

1. Create an account at resend.com.
2. Add and verify a domain you own (Resend → Domains, then add the DNS records
   it shows). Without a verified domain, Resend only delivers to your own
   address.
3. Create an API key (Resend → API Keys).

| Variable | Value |
| --- | --- |
| `RESEND_API_KEY` | The API key (secret) |
| `EMAIL_FROM` | Sender on the verified domain, e.g. `LUXURY FASHION <ordre@yourdomain.no>` |
| `ORDER_NOTIFICATION_EMAIL` | Where "new order" alerts for the shop are sent |

Emails sent by the shop: order confirmation to the customer, a new-order alert
to `ORDER_NOTIFICATION_EMAIL`, and a shipping email with tracking when an
order is marked as sent. If `RESEND_API_KEY` or `EMAIL_FROM` is empty, orders
still work; emails are just skipped.

### A6. Payments and shipping (test mode only)

**Stripe (card):** use **test mode** only.

1. Stripe Dashboard (test mode) → Developers → API keys → copy the secret key
   `sk_test_…` → `STRIPE_SECRET_KEY`.
2. Developers → Webhooks → Add endpoint:
   - URL: `https://preview-luxury-fashion-store.<your-subdomain>.workers.dev/api/webhooks/stripe`
   - Events: `checkout.session.completed`,
     `checkout.session.async_payment_succeeded`,
     `checkout.session.async_payment_failed`, `checkout.session.expired`,
     `payment_intent.canceled`
   - Copy the signing secret `whsec_…` → `STRIPE_WEBHOOK_SECRET`.

**Vipps MobilePay:** if you have test credentials, set `VIPPS_ENV=test` and
the Vipps values (see README, "Vipps MobilePay"; webhook URL
`https://preview-luxury-fashion-store.<your-subdomain>.workers.dev/api/webhooks/vipps`).
Otherwise leave every `VIPPS_*` value empty: Vipps is shown as not activated
and nothing is charged.

**Shipping:** checkout needs at least one delivery option.

- With carrier agreements: fill in the Bring / PostNord / Helthjem values from
  `.env.example` (use `BRING_TEST_MODE=true`, `POSTNORD_ENV=test`,
  `HELTHJEM_ENV=test` for the preview), plus `SHIP_FROM_*`.
- Without them, for the preview only: `SHIPPING_FIXED_RATES=true`. These are
  the shop's own flat prices, not carrier prices; switch them off before going
  live.

### A7. Build-time configuration: `.env.production.local`

Create `.env.production.local` in the project folder (git-ignored, never
commit it). These values are read while building; `NEXT_PUBLIC_*` values are
baked into the site:

```dotenv
DATABASE_URL="<Neon pooled URL>"
AUTH_SECRET="<same value as in .dev.vars>"
NEXT_PUBLIC_SITE_URL="https://preview-luxury-fashion-store.<your-subdomain>.workers.dev"
NEXT_PUBLIC_COMPANY_NAME="LUXURY FASHION"
NEXT_PUBLIC_COMPANY_LEGAL_NAME=""
NEXT_PUBLIC_COMPANY_ORG_NUMBER=""
NEXT_PUBLIC_COMPANY_ADDRESS=""
NEXT_PUBLIC_COMPANY_EMAIL=""
NEXT_PUBLIC_COMPANY_PHONE=""
NEXT_PUBLIC_FREE_SHIPPING_THRESHOLD_NOK="1500"
```

The map tile variables (`NEXT_PUBLIC_MAP_TILE_*`) are optional; see
`.env.example`.

### A8. Runtime configuration: `.dev.vars`

```bash
cp .dev.vars.example .dev.vars
```

Fill in `.dev.vars` (git-ignored, never commit it) with the values from A2 to
A6:

- `DATABASE_URL`: the **pooled** Neon URL.
- `AUTH_SECRET`: the **same** value as in `.env.production.local`.
- `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`.
- `RESEND_API_KEY`, `EMAIL_FROM`, `ORDER_NOTIFICATION_EMAIL`.
- `STRIPE_SECRET_KEY` (`sk_test_…`), `STRIPE_WEBHOOK_SECRET`.
- Vipps, carrier and `SHIP_FROM_*` values (or `SHIPPING_FIXED_RATES=true`).
- `R2_PUBLIC_URL`: the r2.dev URL, without a trailing `/`.

Never add `NEON_WS_PROXY`: it exists only for local tests against a local
PostgreSQL.

### A9. Optional: test locally first

This runs the Worker on your computer in `workerd`, using `.dev.vars`. Nothing
is uploaded, and R2 / D1 are simulated locally:

```bash
npm run cf:preview
```

Open `http://localhost:8787`. Note that this uses your real Neon preview branch.

### A10. Upload the Preview

```bash
npm run cf:upload -- --preview-alias preview --secrets-file .dev.vars
```

This builds the site, fills the page cache (R2 + D1), and uploads a **new
version without deploying it**. The output prints two links:

- **Version Preview URL**: unique to this upload.
- **Preview Alias URL**:
  `https://preview-luxury-fashion-store.<your-subdomain>.workers.dev`, which
  always points to the latest upload with this alias.

The Worker's main address (`https://luxury-fashion-store.<your-subdomain>.workers.dev`)
stays without a deployed version. Preview links exist because `wrangler.jsonc`
sets `"preview_urls": true` (Wrangler's default is `false`).

Repeat this command after every code change, or after changing a value in
`.env.production.local` or `.dev.vars`.

After building, switch your local Prisma client back to SQLite before using
`npm run dev`:

```bash
npx prisma generate
```

### A11. Preview checklist

- [ ] Home, categories, product pages and search load.
- [ ] `/admin` → log in with `ADMIN_EMAIL` and your password.
- [ ] Admin → Produkter → edit a product → upload a photo: the image URL starts
      with your `R2_PUBLIC_URL` and the photo displays.
- [ ] Hide a product in the admin: it disappears from the shop; publish it again.
- [ ] Checkout with Stripe test card `4242 4242 4242 4242` (any future date,
      any CVC). The order shows as paid/authorized in Admin → Ordrer.
- [ ] Customer confirmation email and the new-order alert arrive.
- [ ] Admin → order → "Merk som sendt": the test payment is captured in
      Stripe, and the shipping email arrives.
- [ ] Stripe Dashboard → Webhooks shows successful (200) deliveries.

### A12. Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| Upload error mentioning `WORKER_SELF_REFERENCE` or a missing service | The Worker does not exist yet and the self-reference binding cannot resolve. Report the exact error; do **not** work around it with `wrangler deploy`. |
| "Exceeded CPU limit" in the Worker logs | The Free plan's 10 ms CPU limit is too low for some pages. The fix is Workers Paid (USD 5/month): **owner's decision**. |
| Upload error about bundle size | Free plan limit is 3 MiB compressed; the Worker measures about 2.9 MiB. Same decision as above. |
| `/admin` login always fails | `ADMIN_EMAIL` / `ADMIN_PASSWORD_HASH` mismatch, or `AUTH_SECRET` differs between `.dev.vars` and `.env.production.local`. |
| Photo upload says storage is not configured | `R2_PUBLIC_URL` missing in `.dev.vars`, or the R2 bucket does not exist. |
| Links in emails point to the wrong site | `NEXT_PUBLIC_SITE_URL` in `.env.production.local` is wrong; fix it and upload again. |
| Stripe orders stay "waiting for payment" | Webhook URL or `STRIPE_WEBHOOK_SECRET` is wrong. |
| Database errors | `DATABASE_URL` must be the **pooled** Neon URL, and A3 migrations must have run. |

Worker logs: `npx wrangler tail` (read-only), or the dashboard → Workers &
Pages → `luxury-fashion-store` → Logs.

---

## Part B: Production (only after explicit owner approval)

**Do not start Part B until the owner has explicitly approved going live.** It
changes the public site and switches to real payments.

Before going live, the owner decides on:

- Workers Paid (USD 5/month), if the Preview showed CPU or size limits.
- A custom domain for the shop and for the R2 photo bucket (replaces r2.dev).
- Live Stripe keys, a production Vipps agreement, and carrier agreements.
- Which Neon branch is production, and its migrations
  (`DATABASE_URL="<direct URL>" npm run db:prod:migrate`).

Steps, once approved:

1. Change `NEXT_PUBLIC_SITE_URL` in `.env.production.local` to the production
   address.
2. Set the production secrets: dashboard (Variables and Secrets, type
   *Secret*) or `npx wrangler secret put NAME`. These deploy, so do this only
   now. Plain values (`ADMIN_EMAIL`, `EMAIL_FROM`, `R2_PUBLIC_URL`, …) can be
   type *Text*. `wrangler.jsonc` sets `keep_vars: true`, so later deploys keep
   them.
3. Turn off `SHIPPING_FIXED_RATES` and the carrier test modes; set
   `VIPPS_ENV=production`.
4. Create live Stripe and Vipps webhooks pointing at the production address.
5. Deploy:

   ```bash
   npm run cf:deploy
   ```

6. Run the A11 checklist again on the production address.

**Secrets** (type *Secret*): `DATABASE_URL`, `AUTH_SECRET`,
`ADMIN_PASSWORD_HASH`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`,
`VIPPS_CLIENT_ID`, `VIPPS_CLIENT_SECRET`, `VIPPS_SUBSCRIPTION_KEY`,
`VIPPS_WEBHOOK_SECRET`, `BRING_API_KEY`, `POSTNORD_CLIENT_SECRET`,
`HELTHJEM_CLIENT_SECRET`, `RESEND_API_KEY`.

**Plain variables** (type *Text*): `ADMIN_EMAIL`, `VIPPS_ENV`,
`VIPPS_MERCHANT_SERIAL_NUMBER`, `SHIPPING_FIXED_RATES`, `SHIP_FROM_*`,
`PARCEL_DEFAULT_*`, `BRING_API_UID`, `BRING_CUSTOMER_NUMBER`,
`BRING_SERVICES`, `BRING_TEST_MODE`, `POSTNORD_CLIENT_ID`,
`POSTNORD_CUSTOMER_NUMBER`, `POSTNORD_SERVICES`, `POSTNORD_ENV`,
`POSTNORD_PICKUP_TYPE`, `HELTHJEM_*` (non-secret), `EMAIL_FROM`,
`ORDER_NOTIFICATION_EMAIL`, `R2_PUBLIC_URL`.

---

## Reference

### Commands

| Command | Stage | What it does |
| --- | --- | --- |
| `npm run cf:build` | both | Generates the PostgreSQL Prisma client and builds `.open-next/` |
| `npm run cf:preview` | local | Build, then run the Worker locally in `workerd` (uses `.dev.vars`) |
| `npm run cf:upload -- --preview-alias preview --secrets-file .dev.vars` | **Preview** | New version with a preview URL, **no traffic, not deployed** |
| `npm run cf:deploy` | **Production** | Deploys live: only with the owner's approval |
| `npm run cf:typegen` | both | Regenerates `cloudflare-env.d.ts` after changing `wrangler.jsonc` |

### What was added to the repository

| File | Purpose |
| --- | --- |
| `wrangler.jsonc` | Worker name, compatibility flags, bindings (R2, D1, Images, assets) |
| `open-next.config.ts` | Adapter cache configuration (R2 incremental cache, D1 tag cache) |
| `.dev.vars.example` | Names of the runtime variables (copy to `.dev.vars`, git-ignored) |
| `cloudflare-env.d.ts` | Generated binding types (`npm run cf:typegen`) |
| `src/lib/prisma-client.ts` | Prisma client factory: Neon driver adapter for PostgreSQL, default engine for SQLite |
| `src/lib/db.ts` | One Prisma client per request on Workers (required by the runtime) |

Code adjustments (no feature removed):

- **Prisma**: `prisma/schema.postgres.prisma` is generated with
  `engineType = "client"` (Rust-free client, works on Workers and Node.js) and
  connects through `@prisma/adapter-neon`. The SQLite schema is unchanged.
  Prisma's new client reads the clock on every query, which Next.js Cache
  Components forbids during prerendering; `db.ts` therefore calls Next.js
  `io()` before each PostgreSQL query (a no-op at request time and inside
  `"use cache"`).
- **Stripe webhook**: uses `constructEventAsync` (Web Crypto), which works on
  Workers and Node.js.
- **Product photos**: on Workers, admin uploads go to the R2 bucket bound as
  `PRODUCT_IMAGES` and are served from `R2_PUBLIC_URL`. Vercel Blob and the
  local `public/uploads` fallback are unchanged.

### Plan limits

Measured with `npx wrangler deploy --dry-run`: the Worker is about
**2.9 MiB gzipped** (12.3 MiB uncompressed). The Workers Free plan allows
3 MiB compressed and 10 ms CPU per request, so it fits, but with almost no
headroom. The Paid plan (USD 5/month) raises this to 10 MiB and 30 s of CPU.
Server-rendered pages and admin login (scrypt) may exceed 10 ms CPU on the Free
plan. On the Free plan such requests fail; nothing is billed. Upgrading is the
owner's decision.

The `IMAGES` binding is used only by Next.js image optimisation. Product photos
(local SVGs and R2 URLs) are served unoptimised, so it sees little or no use.

### Known adapter limitations

- `proxy.ts` (Node.js middleware) support is marked experimental by OpenNext.
- **Known issue (not fixed): pages can return error 500 after a product edit.**
  Next.js Cache Components are "not fully supported" by OpenNext
  (`@opennextjs/cloudflare` 1.21.0, the latest release; opennextjs-cloudflare
  PR #1318). Local `workerd` tests showed that after a product is changed in
  `/admin`, re-rendering a cached static page can hang in the Workers runtime.
  The home page and some product pages then return 500 until the next upload
  (each upload rebuilds the cache). Category pages, search, checkout and
  `/admin` are not affected. Do not go live on Cloudflare until this is
  resolved; Vercel (Node.js) is not affected.

### Card-free preview (Workers KV instead of R2)

R2 requires a payment method; Workers KV, D1 and Workers Free do not. Set the
GitHub variable `CF_STORAGE_MODE` to `kv-free` and provide `CF_KV_CACHE_ID`
and `CF_KV_IMAGES_ID` (two KV namespaces created in the dashboard under
Storage & Databases → KV). `R2_PUBLIC_URL` is then not needed. The workflow
copies `cloudflare/free-preview/wrangler.jsonc` and `open-next.config.ts` over
the root files on the runner only. Admin photo uploads are stored in KV and
served from `/bilder/...`. The known issue above applies to this mode too.
