# Status / handoff

_Updated: 2026-11-08 (evening) by Claude. Keep ≤ 60 lines. Read this first in every session._

## Now

- **M1 — Sell: code complete** (P1–P12 merged). Going live needs the founder actions below; the gift
  journey runs end to end locally (fake payments) and in CI e2e.
- Next AI work (M2, 23/11 → 18/12): P11 SQS adapter + worker service in CDK, P13 interview/pipeline
  model, P14 provider ports with fakes, P15 OpenAPI contract, P16 audit writer + feature flags,
  P17 audio buckets; infra follow-ups (NODE_OPTIONS, ECS memory alarm, WAF + public GET limits).

## Merged since 2026-11-08 (morning)

#35 P9 payment webhook + order e-mails · #36 P10a print token, order status, scheduled gift sending ·
#37 P10b gift form, confirmation page, printable card · #38 P12 domain, certificate, SES identity.

## Blocked on founder

- AWS account + bootstrap, DNS → Route 53 + Workspace MX (mail does not arrive), GitHub vars,
  Claude GitHub app, micro-entreprise + Stripe, SES production, lawyer review of CGV/privacy.
- Decisions D1–D6 (`docs/founder/actions.md`); D6 gates the devx PR (hooks/agents edit Claude's own config).
- Customer-facing copy of the public site is a draft (`apps/web/src/components/public/`).

## Follow-ups noted by reviewers (not blocking)

- Infra: `NODE_OPTIONS=--max-old-space-size=384`, ECS memory alarm, staging KMS key pendingWindow 7 d, WAF.
- Web: storage event with `key === null` (localStorage.clear in another tab).
- Commerce: purge `Order.requestIp` hashes after the rate-limit window; e-mail jobs are in-memory
  until SQS (P11).
- E2E of the real magic-link cookie flow needs a staging test inbox.

## Gotchas

- Never force-push (classifier blocks it): merge `origin/main` into feature branches instead.
- Local dev DB was reset by the P2 migration (demo reseeded); `npx prisma generate` after switching branches.
- Integration tests share one local `memori_test` database: no parallel worktrees running them.
