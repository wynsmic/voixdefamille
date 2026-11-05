#!/bin/sh
# Builds POSTGRES_URL from the RDS secret fields injected by ECS, unless given directly.
set -e
if [ -z "$POSTGRES_URL" ] && [ -n "$DB_HOST" ]; then
  export POSTGRES_URL="postgresql://${DB_USER}:${DB_PASSWORD}@${DB_HOST}:${DB_PORT:-5432}/${DB_NAME:-memori}?sslmode=require"
fi
exec "$@"
