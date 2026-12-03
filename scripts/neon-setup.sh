#!/usr/bin/env bash
# One-time setup of the hosted (Neon) database: create the tables, then the demo accounts and services.
# Run from the repo root. The connection string is read from Vercel into a private temp file and never printed.
set -euo pipefail

cd "$(dirname "$0")/.."
tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT

vercel env pull "$tmp" --environment production --yes >/dev/null
set -a
# shellcheck disable=SC1090
. "$tmp"
set +a

# Migrations need a direct connection, not the pooler. The JWT secret is only needed so the
# settings load; nothing is signed here.
export DATABASE_URL="$DATABASE_URL_UNPOOLED" JWT_SECRET="$(openssl rand -hex 32)" DB_NULL_POOL=true

cd backend
echo "Applying migrations..."
uv run alembic upgrade head
echo "Seeding demo data..."
uv run python -m scripts.seed
echo "Done: tables and demo accounts are in the Neon database."
