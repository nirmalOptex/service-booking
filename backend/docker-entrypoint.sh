#!/bin/sh
set -e
echo "Applying database migrations..."
alembic upgrade head
if [ "${SEED_ON_START:-false}" = "true" ]; then
  echo "Seeding demo data..."
  python -m scripts.seed
fi
exec "$@"
