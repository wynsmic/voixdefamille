#!/usr/bin/env bash
# Full local end-to-end run: database, migrations, API build, web build in
# test-token mode, Playwright. Used by developers, by Claude and by CI.
set -euo pipefail
cd "$(dirname "$0")/.."

npm run db:up
[ -f apps/api/.env ] || cp apps/api/.env.example apps/api/.env
(cd apps/api && npx prisma migrate deploy >/dev/null)

TOKEN="$(npm run -s token:dev --workspace apps/api -- --quiet)"
npm run build --workspace apps/api >/dev/null
VITE_SERVER_URL=http://localhost:3002 VITE_AUTH_MODE=mock VITE_MOCK_TOKEN="$TOKEN" \
  npm run build --workspace apps/web >/dev/null

npx --workspace e2e playwright install --with-deps chromium >/dev/null 2>&1 || npx --workspace e2e playwright install chromium
npm run e2e --workspace e2e -- "$@"
