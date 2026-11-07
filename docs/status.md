# Status / handoff

_Updated: 2026-11-07 by Claude. Keep ≤ 60 lines. Read this first in every session._

## Now

- Milestone **M0 — Unblock** (to 13/11): founder bootstrap actions (`docs/founder/actions.md`), operating model proposed (`docs/engineering/operating-model.md`, pending D6), plan in `docs/plan.md`.
- Next AI work: PR "devx": session hooks, Bash guard, gitleaks, reviewer subagents (security, migration, planner, product-qa), merge guard; then M1 PRs P1/P2/P8 (see plan).

## Open PRs

- docs/operating-model (this change).

## Blocked on founder

- Workspace mail broken: no MX record, SPF `v=spf1 -all` on voixdefamille.fr (DNS at Squarespace).
- AWS account + bootstrap, GitHub variables/environments, Claude GitHub app secret, Stripe account (needs SIRET), CGV.
- Decisions D1–D6 in `docs/founder/actions.md` (D6 = adopt the operating model and reference it from CLAUDE.md).

## Recent

- 2026-11-07: brand Voix de Famille (ADR 0007); council review (ADR 0006); magic-link identity; MVP domain model.

## Gotchas

- Nothing deployed yet. Tables empty: the data-model reset is still allowed (guarded migration), until the first real order.
- Integration tests share one local `memori_test` database: no parallel worktrees running integration tests.
