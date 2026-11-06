---
name: db-migration
description: Safe database schema changes for apps/api (Prisma + PostgreSQL) — expand/contract, local-only migration generation, drift check, deploy ordering. Use whenever schema.prisma changes.
---

# Change the database schema safely

Deploy order is: **migrations run first** (one-off ECS task with the new image), **then** the new code
replaces the old. The old code therefore runs against the new schema for a few minutes, and after a
rollback it can run against it indefinitely. Every migration must be **backward compatible**.

Expand / contract:

- Add a column: nullable or with a default (expand). Make it required in a later PR once all code writes it.
- Rename: add new column → dual write → backfill → switch reads → drop old in a later PR.
- Drop: stop using it in code first (PR 1, deployed to prod), drop it later (PR 2).
- Never rewrite a large table in a single blocking statement; never lock long.

Steps:

1. Edit `apps/api/src/prisma/schema.prisma`.
2. Generate against the **local** database only:
   `npm run db:up && npm run db:migrate:dev --workspace apps/api -- --name <snake_case_change>`
   (never on staging/prod; `migrate reset` and `db push` are forbidden). Prefer idempotent SQL
   (`IF NOT EXISTS`) for anything that may already exist somewhere.
   Prisma 7: then run `npx prisma generate` (migrate dev no longer does it).
3. Read the generated SQL. Add data backfills explicitly in the same migration if needed.
4. `npm run db:drift --workspace apps/api` must report "No difference detected".
5. `npm run test:int` (it rebuilds the test DB from all migrations — proves they apply on empty DB).
6. Never edit a migration that is already on `main` (a hook blocks it); write a new one.
7. In the PR description: the SQL summary, compatibility reasoning, expected duration/locks, and the
   contract follow-up if any (add it to `docs/backlog.md`).
