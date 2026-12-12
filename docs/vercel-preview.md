# Free Vercel Preview from GitHub Actions (no credit card, no production)

This creates a **Preview** of the LUXURY FASHION store on Vercel's free Hobby
plan. Everything happens in your browser; nothing is installed on your computer.

- Workflow: `.github/workflows/vercel-preview.yml`
- Branch: `claude/stoic-archimedes-s40a4i` only
- Command used: `vercel deploy --environment preview`. No production
  deployment command exists in this workflow.

## Safety summary

| ✅ It does | ⛔ It never does |
| --- | --- |
| Builds the store on Vercel's servers as a **Preview** | Create a production deployment |
| Creates the Vercel project **without** connecting GitHub, so `main` is never deployed | Run on `main` or any other branch |
| Waits for **your** trigger and **your** approval | Start by itself |
| Forces Stripe, Vipps and carriers into **test mode** | Accept a live Stripe key (`sk_live_…`) |
| Masks secrets in the logs | Require a credit card or a paid plan |

> **Do not** use "Add New → Project → Import Git Repository" in the Vercel
> dashboard. Importing connects GitHub and immediately deploys `main` as
> production. This guide never needs it.

Good to know:

- Vercel Hobby is free and needs no credit card. It is meant for personal,
  non-commercial use, which fits a test preview. Selling to customers later
  would need a paid plan or another host: that will be your decision.
- Your GitHub repository is public: code and Actions logs are visible to
  everyone. Secrets stay encrypted and appear as `***`.
- GitHub Actions is free for public repositories.

---

## Step 1: Vercel account (free)

1. Go to vercel.com → **Sign Up** → **Hobby** → continue with GitHub or
   email. No card is asked for the Hobby plan.
2. **Do not import a repository.** If Vercel offers to import one, skip it.

## Step 2: Vercel access token

1. Vercel → your avatar (top right) → **Account Settings** → **Tokens**.
2. **Create Token**:
   - Token name: `github-preview`.
   - Scope: your personal account (Hobby).
   - Expiration: e.g. 90 days.
3. Copy the token **now** (it is shown only once). This is `VERCEL_TOKEN`.

You can delete it at any time on the same page.

## Step 3: Pick your preview address

Choose a unique name ending in `.vercel.app`, for example
`lf-store-preview-tony.vercel.app`. This is `VERCEL_PREVIEW_ALIAS`; your
preview will always be at:

```text
https://lf-store-preview-tony.vercel.app
```

If the name is already taken by someone else, the run tells you; just pick
another one.

## Step 4: Database (Neon, free)

1. console.neon.tech → your project. **Recommended:** **Branches** → **Create
   branch** → name `preview`, so test orders stay away from your main data.
2. **Connect** (on the `preview` branch):
   - **Connection pooling ON** → copy the URL: `DATABASE_URL` (contains
     `-pooler`).
   - **Connection pooling OFF** → copy the URL: `DATABASE_URL_DIRECT` (used
     only to create the tables).

## Step 5: Stripe in test mode (optional)

1. dashboard.stripe.com → switch **Test mode** on.
2. **Developers → API keys** → copy the **Secret key** `sk_test_…`:
   `STRIPE_SECRET_KEY`.
3. The webhook is added after the first preview exists (Step 11).

## Step 6: Product photo uploads (optional, free)

Existing product images always work. To upload **new** photos from `/admin`:

1. Vercel → **Storage** → **Create** → **Blob** → name it, e.g.
   `luxury-fashion-store-photos` → Create. The Hobby plan includes a free
   quota; no card.
2. Open the new Blob store and copy its read-write token, shown as
   `BLOB_READ_WRITE_TOKEN` in the store's quickstart / environment variables
   section.

If you skip this, photo upload in `/admin` shows "storage not configured" and
everything else works.

## Step 7: GitHub environment "vercel-preview" (the secret vault)

On github.com → your repository `luxury-fashion-store`:

1. **Settings → Environments → New environment** → name exactly
   `vercel-preview` → **Configure environment**.
2. Tick **Required reviewers** → add **your** GitHub account → **Save
   protection rules**. Every run now waits for your approval.
3. **Deployment branches and tags** → **Selected branches and tags** → **Add
   deployment branch or tag rule** → `claude/stoic-archimedes-s40a4i`.
4. **Environment secrets → Add environment secret** for each row:

| Secret | Required? | Value |
| --- | --- | --- |
| `VERCEL_TOKEN` | ✅ | Token from Step 2 |
| `DATABASE_URL` | ✅ | Neon **pooled** URL (Step 4) |
| `DATABASE_URL_DIRECT` | ✅ first time | Neon **direct** URL (Step 4) |
| `ADMIN_EMAIL` | ✅ | The e-mail you will log in with at `/admin` |
| `ADMIN_PASSWORD` | ✅ | Your admin password (10+ characters). The workflow turns it into a secure hash; it is never stored in plain text in the app. |
| `AUTH_SECRET` | recommended | A long random value. Without it, a new one is made on each preview and you log in again. On a Mac, Terminal: `openssl rand -hex 32` (built in). |
| `STRIPE_SECRET_KEY` | optional | `sk_test_…` (Step 5) |
| `STRIPE_WEBHOOK_SECRET` | optional | `whsec_…` (Step 11) |
| `BLOB_READ_WRITE_TOKEN` | optional | From Step 6 |
| `RESEND_API_KEY`, `ORDER_NOTIFICATION_EMAIL` | optional | E-mail notifications (resend.com, free tier) |

5. **Environment variables → Add environment variable**:

| Variable | Required? | Value |
| --- | --- | --- |
| `VERCEL_PREVIEW_ALIAS` | ✅ | Your address from Step 3, e.g. `lf-store-preview-tony.vercel.app` |
| `VERCEL_PREVIEW_RUN_MIGRATIONS` | ✅ first time | `true`: creates the tables in Neon |
| `VERCEL_PREVIEW_SEED_IF_EMPTY` | optional | `true`: loads the demo products **only if the database has no products** |
| `SHIPPING_FIXED_RATES` | recommended | `true` if you have no carrier contracts yet: the shop's own flat prices, for the preview only |
| `VERCEL_PROJECT_NAME` | optional | Defaults to `luxury-fashion-store` |
| `EMAIL_FROM` | optional | Sender for e-mails, on a domain verified in Resend |
| `NEXT_PUBLIC_COMPANY_NAME`, `NEXT_PUBLIC_COMPANY_EMAIL`, `NEXT_PUBLIC_COMPANY_PHONE`, … | optional | Company details shown on the site |

## Step 8: The main switch

**Settings → Secrets and variables → Actions → Variables** tab → **New
repository variable**:

- Name: `VERCEL_PREVIEW_ENABLED`
- Value: `true`

Without it (or with `false`), the workflow does **nothing**.

## Step 9: Start the preview (when you decide)

1. On the repository page, pick the branch `claude/stoic-archimedes-s40a4i`
   in the branch menu (top left).
2. **Add file → Create new file** → name: `deploy/vercel-preview-request.txt`
   → content: `1`.
3. **Commit changes…** → **Commit directly to the
   `claude/stoic-archimedes-s40a4i` branch** → **Commit changes**.
4. **Actions** tab → **Vercel Preview** → the run waits for you → **Review
   deployments** → tick `vercel-preview` → **Approve and deploy**. Despite
   the button's name, this approves a **Preview** only.
5. After about 5–10 minutes, the run's **Summary** shows your preview address.

For later previews, open `deploy/vercel-preview-request.txt`, click the pencil,
change the number, and commit on the same branch. After the first successful
run, set `VERCEL_PREVIEW_RUN_MIGRATIONS` to `false`.

## Step 10: Open your preview

Open `https://<your alias>.vercel.app`. Vercel protects preview deployments by
default: you may be asked to log in with your Vercel account, which is normal.
Only you can see it.

Check:

- [ ] The home page, categories, product pages and search open.
- [ ] `/admin` → log in with `ADMIN_EMAIL` and your password.
- [ ] Hide a product in the admin, then check it disappears from the shop;
      publish it again.
- [ ] (If Step 6 is done) upload a photo for a product.
- [ ] (If Stripe is set up) checkout with test card `4242 4242 4242 4242`,
      any future date, any CVC.

## Step 11: Stripe webhook (optional)

Because the preview is protected by Vercel login, Stripe needs a bypass key
to deliver its confirmations:

1. Vercel → your project `luxury-fashion-store` → **Settings → Deployment
   Protection → Protection Bypass for Automation** → create a secret and copy
   it.
2. Stripe (test mode) → **Developers → Webhooks → Add endpoint**:
   - URL:
     `https://<your alias>.vercel.app/api/webhooks/stripe?x-vercel-protection-bypass=<that secret>`
   - Events: `checkout.session.completed`,
     `checkout.session.async_payment_succeeded`,
     `checkout.session.async_payment_failed`, `checkout.session.expired`,
     `payment_intent.canceled`
3. Copy the **Signing secret** `whsec_…` into the GitHub secret
   `STRIPE_WEBHOOK_SECRET`, then start a new preview (Step 9).

If your plan does not offer the bypass, Stripe orders still appear in the
admin but are not confirmed automatically on the preview.

---

## Troubleshooting

| Message | What to do |
| --- | --- |
| Run "skipped" or not shown | `VERCEL_PREVIEW_ENABLED` must be `true` (Step 8), and the file changed must be `deploy/vercel-preview-request.txt` on the right branch. |
| `Secret … is missing` | Add it to the `vercel-preview` environment (Step 7). |
| `STRIPE_SECRET_KEY is not a TEST key` | Use `sk_test_…`; live keys are refused. |
| `Could not point … at the preview` | The alias name is taken: choose another `VERCEL_PREVIEW_ALIAS`. |
| Build error about the database | Check `DATABASE_URL` (pooled) and that migrations ran (`VERCEL_PREVIEW_RUN_MIGRATIONS=true`). |
| `vercel deploy failed` with an auth error | The token expired or was deleted: create a new one (Step 2). |

## Stop everything

- Set `VERCEL_PREVIEW_ENABLED` to `false`.
- Optionally delete the Vercel token (Account Settings → Tokens), or the
  project (Vercel → project → Settings → Delete).
