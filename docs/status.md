# Status / handoff

_Updated: 2026-11-08 by Claude. Keep ≤ 60 lines. Read this first in every session._

## Now

- Milestone **M1 — Sell** (live target 20/11): code ≈ 75 % done. Next AI work: **P9** Stripe webhook
  (raw body, signature, inbox dedupe, order PAID, gift card ISSUED, emails via outbox/jobs, expire
  stale PENDING orders, payment on a CANCELLED order), then **P10** web gift form + success page +
  printable gift card, then **P12** domain/ACM/SES in CDK (needs the founder's DNS move).
- M2 started early: P5 (cookie) and P6 (outbox/jobs) merged.

## Merged on 2026-11-08

#26 P1 /api/v1 + correlation id + DB pool · #27 P2 data model reset · #28 P8 public site ·
#29 P3 single CloudFront + internal ALB · #31 P4 KMS/lean tasks/CloudTrail · #30 P6 outbox/inbox/jobs ·
#33 P5 HttpOnly refresh cookie · #32 P7 catalogue + gift checkout (Stripe port). Every PR had an
independent fresh-context review; findings fixed before merge.

## Blocked on founder

- AWS account + bootstrap, DNS → Route 53 + Workspace MX (mail does not arrive), GitHub vars,
  Claude GitHub app, micro-entreprise + Stripe, SES production, lawyer review of CGV/privacy.
- Decisions D1–D6 (`docs/founder/actions.md`); D6 gates the devx PR (hooks/agents edit Claude's own config).
- Customer-facing copy of the public site is a draft (`apps/web/src/components/public/`).

## Follow-ups noted by reviewers (not blocking)

- Infra: `NODE_OPTIONS=--max-old-space-size=384`, ECS memory alarm, staging KMS key pendingWindow 7 d, WAF.
- Web: storage event with `key === null` (localStorage.clear in another tab).
- Commerce: expire stale PENDING orders and handle late payment of CANCELLED orders (P9); HTML-escape
  gift fields in emails (P9); purge `Order.requestIp` hashes after the rate-limit window.
- E2E of the real magic-link cookie flow needs a staging test inbox.

## Gotchas

- Never force-push (classifier blocks it): merge `origin/main` into feature branches instead.
- Local dev DB was reset by the P2 migration (demo reseeded); `npx prisma generate` after switching branches.
- Integration tests share one local `memori_test` database: no parallel worktrees running them.
