# Memori — brand: Voix de Famille

Voix de Famille records life stories over the phone and turns them into a family book.
"Memori" is the internal code name (repository, packages, AWS stacks); every user-facing text
says **Voix de Famille** (ADR 0007).
Users (family members) order a **project** (one book) for a **storyteller**, who is
reached by phone only and never logs in. Weekly **interview sessions** are recorded
and transcribed; **chapters** are drafted from transcripts. Domain model:
`docs/adr/0004-mvp-domain-model.md`.

You (Claude) are expected to own changes end to end: implement, test, review
your own diff, open the PR, watch CI, verify staging, and help release and
monitor production. Humans approve production deploys.

## Repository map

| Path       | What                                                     | Stack                                              |
| ---------- | -------------------------------------------------------- | -------------------------------------------------- |
| `apps/api` | HTTP API                                                 | NestJS 11, Prisma 7, PostgreSQL, hexagonal modules |
| `apps/web` | Family web app (SPA)                                     | React 18, Vite, MUI, Redux Toolkit                 |
| `e2e`      | End-to-end tests (local, staging, prod smoke)            | Playwright                                         |
| `infra`    | AWS (eu-west-3): ECS Fargate, RDS, S3/CloudFront, alarms | CDK v2                                             |
| `docs`     | ADRs, runbook, backlog                                   | Markdown                                           |
| `.claude`  | Agents, skills, hooks for this repo                      | —                                                  |

Each app has its own `CLAUDE.md` with local conventions. Read it before editing there.

## Commands (run from the repo root)

```bash
npm run verify        # format check + lint + typecheck + unit tests (all workspaces) — run before every commit
npm run test:int      # API integration tests on a real Postgres (starts docker compose db)
npm run e2e           # full local e2e: db, migrations, builds, Playwright
npm run verify:full   # everything above; required before opening a PR
npm run db:up         # Postgres on localhost:5433 (user/pass/db: memori)
npm run dev:api / dev:web
npm run token:dev --workspace apps/api   # mint a local test JWT
npm run db:drift --workspace apps/api    # schema.prisma vs migrations (needs SHADOW_DATABASE_URL)
```

## Non-negotiable rules

**Security**

- Every project-scoped read/write goes through `ProjectsService` / `ProjectAccessPolicy`.
  Non-members get **404**, never 403, so ids cannot be probed. Add an integration test for every new endpoint proving another user is denied.
- Identity comes from the verified token (`CurrentPrincipal`) — never from the request body.
- Never log tokens, `Authorization` headers, request or response bodies, transcripts or phone numbers.
- The test token issuer (`AUTH_TEST_PUBLIC_KEY`) must never reach production (enforced by config validation and an infra test — keep both).
- Never read or print `.env*`, `*.pem`, `*.key`, `apps/api/config/*`. Never commit secrets.

**Architecture** (enforced by ESLint `no-restricted-imports`)

- `modules/<x>/domain`: pure TypeScript, no framework, no Prisma. Ports (interfaces + DI tokens) live here.
- `modules/<x>/application`: use cases; depend on ports, never on adapters or Prisma.
- `modules/<x>/adapters/{http,persistence}`: Nest controllers/DTOs and Prisma repositories.
- Keep JSON wire formats backward compatible with `apps/web` (types in `apps/web/src/types`). If you must change one, change both sides in the same PR.

**Database**

- Never edit a migration that exists on `main`. Create a new one (`npm run db:migrate:dev --workspace apps/api -- --name <change>` against the local db only).
- Migrations run _before_ the new code is deployed: they must be backward compatible with the running version (expand → deploy → contract in a later PR).
- `prisma migrate reset` and any destructive command on a non-local database are forbidden. Prisma will also refuse them.

**Git**

- Never push to `main` and never force-push. Work on `feat/…`, `fix/…`, `chore/…` branches; open a PR with `gh pr create`.
- Conventional commits (`feat(api): …`, `fix(web): …`). One logical change per PR.

## Definition of done (for every change)

1. Tests first or alongside: unit tests for domain/application logic, integration test for every endpoint behavior, e2e test when a user journey changes.
2. `npm run verify:full` passes locally.
3. Self-review with the `code-reviewer` subagent on the diff against `main`; fix every blocker and major finding.
4. PR description: what, why, how it was tested, rollout/migration notes. CI green, including the automated Claude review.
5. After merge: staging deploy and staging e2e are green (see the `ship` and `deploy` skills).

## Workflows (skills in `.claude/skills`)

- `ship` — the end-to-end loop for any feature or fix.
- `add-api-endpoint` — recipe for a new use case through the hexagon.
- `db-migration` — safe schema changes.
- `deploy` — staging (automatic on `main`) and production (manual approval) + rollback.
- `monitor` — health report for staging/prod (alarms, error logs, latency).
- `incident` — triage playbook when something is broken.

Subagents in `.claude/agents`: `code-reviewer`, `test-engineer`, `release-manager`, `ops-monitor`.

## Environments

| Env     | Trigger                                 | URL source                    | Auth                               |
| ------- | --------------------------------------- | ----------------------------- | ---------------------------------- |
| local   | `npm run e2e` / `dev:*`                 | localhost:3000 / :3002        | test token (`VITE_AUTH_MODE=mock`) |
| staging | merge to `main`                         | `MemoriStaging` stack outputs | magic link + test issuer for e2e   |
| prod    | `deploy-prod` workflow + human approval | `MemoriProd` stack outputs    | magic link only                    |

AWS access for Claude is read-only (`memori-ops-readonly` role, profile `memori-ops`). All infrastructure
changes go through `infra/` and CI — never through the console or ad-hoc CLI writes.

## Known debt

See `docs/backlog.md` before starting work; prefer fixing an existing backlog item over adding new debt.
