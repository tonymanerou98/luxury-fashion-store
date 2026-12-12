#!/usr/bin/env bash
# Build command used by Vercel (see vercel.json).
#
# - Always generates the PostgreSQL Prisma client, then runs `next build`.
# - Only on a PREVIEW build (VERCEL_ENV=preview), and only when the matching
#   flag is set on the Vercel project, it also:
#     PREVIEW_RUN_MIGRATIONS=true  -> applies prisma/migrations to the database
#     PREVIEW_SEED_IF_EMPTY=true   -> loads the demo products if the database
#                                     has NO product at all (never touches
#                                     existing products)
# - A production build never runs migrations or seeding from here.
set -euo pipefail

npm run db:prod:generate

if [ "${VERCEL_ENV:-}" = "preview" ]; then
  # Neon's Vercel integration provides a direct (unpooled) URL for migrations.
  MIGRATION_URL="${DATABASE_URL_UNPOOLED:-${DATABASE_URL:-}}"

  if [ "${PREVIEW_RUN_MIGRATIONS:-}" = "true" ]; then
    if [ -z "$MIGRATION_URL" ]; then
      echo "PREVIEW_RUN_MIGRATIONS=true but no DATABASE_URL is set." >&2
      exit 1
    fi
    echo "Preview build: applying database migrations."
    DATABASE_URL="$MIGRATION_URL" npx prisma migrate deploy --schema prisma/schema.postgres.prisma
  fi

  if [ "${PREVIEW_SEED_IF_EMPTY:-}" = "true" ]; then
    echo "Preview build: loading demo products only if the database is empty."
    DATABASE_URL="$MIGRATION_URL" npx tsx scripts/cloudflare/seed-if-empty.ts
  fi
fi

npm run build
