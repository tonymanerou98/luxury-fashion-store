# Deploying LUXURY FASHION on Cloudflare Workers

The app runs on Cloudflare Workers through the official adapter
[`@opennextjs/cloudflare`](https://opennext.js.org/cloudflare). The existing
paths keep working unchanged: local development (SQLite, `npm run dev`) and
Vercel (`npm run build:prod`).

> Nothing in this repository deploys automatically. Every command below that
> talks to Cloudflare must be run by you, after `npx wrangler login`.

## What was added

| File | Purpose |
| --- | --- |
| `wrangler.jsonc` | Worker name, compatibility flags, bindings (R2, D1, Images, assets) |
| `open-next.config.ts` | Adapter cache configuration (R2 incremental cache, D1 tag cache) |
| `.dev.vars.example` | Names of the runtime variables (copy to `.dev.vars`, git-ignored) |
| `cloudflare-env.d.ts` | Generated binding types (`npm run cf:typegen`) |
| `src/lib/prisma-client.ts` | Prisma client factory: Neon driver adapter for PostgreSQL, default engine for SQLite |
| `src/lib/db.ts` | One Prisma client per request on Workers (required by the runtime) |

Code adjustments (no feature removed):

- **Prisma**: `prisma/schema.postgres.prisma` is now generated with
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

## One-time setup (free resources)

R2 and D1 have free tiers. Creating these resources does not activate a paid
plan, but R2 requires a payment method on the account before it can be enabled.

```bash
npx wrangler login
npx wrangler r2 bucket create luxury-fashion-store-opennext-cache
npx wrangler r2 bucket create luxury-fashion-store-images
npx wrangler d1 create luxury-fashion-store-tag-cache
```

1. Copy the `database_id` printed by `d1 create` into `wrangler.jsonc`
   (it replaces `00000000-0000-0000-0000-000000000000`).
2. Make the image bucket publicly readable: Cloudflare dashboard → R2 →
   `luxury-fashion-store-images` → Settings → Public access (custom domain, or
   the `r2.dev` URL for testing). Put that URL, without a trailing slash, in
   `R2_PUBLIC_URL`.

## Database (Neon)

- **Runtime (`DATABASE_URL`)**: the *pooled* Neon connection string (host
  contains `-pooler`).
- **Migrations**: the *direct* (unpooled) string, from your own computer:

```bash
DATABASE_URL="<Neon direct URL>" npm run db:prod:migrate
```

- Demo products (only on an empty database):
  `DATABASE_URL="<Neon direct URL>" npm run db:prod:seed`.

## Environment variables

**Secrets** (Cloudflare dashboard → Workers → `luxury-fashion-store` →
Settings → Variables and Secrets → type *Secret*, or `npx wrangler secret put NAME`):

`DATABASE_URL`, `AUTH_SECRET`, `ADMIN_PASSWORD_HASH`, `STRIPE_SECRET_KEY`,
`STRIPE_WEBHOOK_SECRET`, `VIPPS_CLIENT_ID`, `VIPPS_CLIENT_SECRET`,
`VIPPS_SUBSCRIPTION_KEY`, `VIPPS_WEBHOOK_SECRET`, `BRING_API_KEY`,
`POSTNORD_CLIENT_SECRET`, `HELTHJEM_CLIENT_SECRET`, `RESEND_API_KEY`.

**Plain variables** (type *Text*): `ADMIN_EMAIL`, `VIPPS_ENV`,
`VIPPS_MERCHANT_SERIAL_NUMBER`, `SHIPPING_FIXED_RATES`, `SHIP_FROM_*`,
`PARCEL_DEFAULT_*`, `BRING_API_UID`, `BRING_CUSTOMER_NUMBER`, `BRING_SERVICES`,
`BRING_TEST_MODE`, `POSTNORD_CLIENT_ID`, `POSTNORD_CUSTOMER_NUMBER`,
`POSTNORD_SERVICES`, `POSTNORD_ENV`, `POSTNORD_PICKUP_TYPE`, `HELTHJEM_*`
(non-secret), `EMAIL_FROM`, `ORDER_NOTIFICATION_EMAIL`, `R2_PUBLIC_URL`.
`wrangler.jsonc` sets `keep_vars: true`, so uploads keep what you set in the
dashboard.

**Build time** (in the shell or `.env` of the machine running `cf:build`;
`NEXT_PUBLIC_*` values are baked into the bundle): `NEXT_PUBLIC_SITE_URL`,
`NEXT_PUBLIC_COMPANY_*`, `NEXT_PUBLIC_FREE_SHIPPING_THRESHOLD_NOK`,
`NEXT_PUBLIC_MAP_TILE_*`, plus `DATABASE_URL` and `AUTH_SECRET` (pages are
prerendered from the database).

Never set `NEON_WS_PROXY` in Cloudflare: it exists only for local tests
against a local PostgreSQL.

## Commands

| Command | What it does |
| --- | --- |
| `npm run cf:build` | Generates the PostgreSQL Prisma client and builds `.open-next/` |
| `npm run cf:preview` | Build, then run the Worker locally in `workerd` (uses `.dev.vars`) |
| `npm run cf:upload -- --preview-alias preview --secrets-file .dev.vars` | Uploads a **new version with a preview URL, without sending it traffic** |
| `npm run cf:deploy` | **Production** deploy: only when you decide to go live |
| `npm run cf:typegen` | Regenerates `cloudflare-env.d.ts` after changing `wrangler.jsonc` |

After `cf:build` or `cf:preview`, run `npx prisma generate` to switch your local Prisma client back to SQLite for
`npm run dev`.

On Windows, run the Cloudflare commands in WSL: the adapter does not support
native Windows builds.

## Plan limits

Measured with `npx wrangler deploy --dry-run`: the Worker is about
**2.9 MiB gzipped** (12.3 MiB uncompressed). The Workers Free plan allows
3 MiB compressed and 10 ms CPU per request, so it fits, but with almost no
headroom. The Paid plan (USD 5/month) raises this to 10 MiB and 30 s of CPU.
Server-rendered pages and admin login (scrypt) may exceed 10 ms CPU on the Free
plan; if Cloudflare reports "Exceeded CPU limit" errors, the Paid plan is
required. Activating it is your decision.

## Known adapter limitations

- `proxy.ts` (Node.js middleware) support is marked experimental by OpenNext.
- Next.js Cache Components are "not fully supported" by OpenNext yet
  (opennextjs-cloudflare PR #1318). The shop, checkout, admin area and cache
  refresh after a product change (`updateTag`) were tested locally in
  `workerd`; repeat a quick check on the preview URL before going live.
