#!/usr/bin/env bash
# One-time setup of the hosted (Neon) database: create the tables, then the demo accounts and services.
# Run from the repo root. The connection string is read from Vercel into a private temp file and never printed.
set -euo pipefail

cd "$(dirname "$0")/.."
tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT

vercel env pull "$tmp" --environment production --yes >/dev/null

# Read only the direct (non-pooler) URL; migrations need it. Sourcing the whole file would also
# load "[SENSITIVE]" placeholders for the app's secret settings and break config parsing.
db_url="$(sed -n 's/^DATABASE_URL_UNPOOLED=//p' "$tmp" | tr -d '"')"
if [[ -z "$db_url" || "$db_url" == *SENSITIVE* ]]; then
  echo "DATABASE_URL_UNPOOLED is missing or hidden in Vercel; cannot continue." >&2
  exit 1
fi

# Start from a clean environment so local .env values cannot leak in. The JWT secret is only
# needed so the settings load; nothing is signed here.
unset ENVIRONMENT REFRESH_COOKIE_SECURE
export DATABASE_URL="$db_url" JWT_SECRET="$(openssl rand -hex 32)" DB_NULL_POOL=true

cd backend
echo "Applying migrations..."
uv run alembic upgrade head
echo "Seeding demo data..."
uv run python -m scripts.seed
echo "Done: tables and demo accounts are in the Neon database."
