# Memori

Life stories captured over the phone, turned into a family book.

|            |                                                                |
| ---------- | -------------------------------------------------------------- |
| `apps/api` | NestJS API (HTTP + WebSocket signaling), Prisma/PostgreSQL     |
| `apps/web` | React + Vite web app for families                              |
| `e2e`      | Playwright end-to-end tests (local, staging, production smoke) |
| `infra`    | AWS CDK: ECS Fargate, RDS, S3/CloudFront, alarms               |
| `docs`     | Runbook, ADRs, backlog                                         |

## Quick start

```bash
nvm use                          # Node 22
npm install
cp apps/api/.env.example apps/api/.env
npm run db:up                    # Postgres in Docker on :5433
(cd apps/api && npx prisma migrate deploy)
npm run token:dev --workspace apps/api   # prints a local test token
cp apps/web/.env.example apps/web/.env   # paste the token in VITE_MOCK_TOKEN
npm run dev:api                  # http://localhost:3002/hb/ready
npm run dev:web                  # http://localhost:3000
```

Quality gates: `npm run verify` (fast) and `npm run verify:full` (integration + e2e).

## Working with Claude Code

This repository is set up so Claude can develop, test, review, ship to staging and monitor
production autonomously, with humans approving production releases:
`CLAUDE.md` (rules), `.claude/agents` (reviewer, test engineer, release manager, ops monitor),
`.claude/skills` (ship, add-api-endpoint, db-migration, deploy, monitor, incident), `.claude/hooks`
(format on edit, guard secrets and applied migrations, verify before stopping), and
`.github/workflows` (CI, Claude PR review and @claude, deploys with auto-rollback, ops watch).

One-time setup (GitHub, AWS, secrets): [docs/runbook.md](docs/runbook.md).
