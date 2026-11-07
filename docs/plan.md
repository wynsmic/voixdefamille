# Delivery plan

Dated overview; the detailed PR plan, target schema and seam signatures are in `docs/team/staff.md`,
the infra/ops plan in `docs/team/sre.md`, the quality system in `docs/team/qa.md`.

## Milestones

| Milestone          | Dates                        | Exit criterion                                                                                                  |
| ------------------ | ---------------------------- | --------------------------------------------------------------------------------------------------------------- |
| **M0 Unblock**     | → 13/11                      | Founder bootstrap done (AWS, DNS/mail, GitHub, Stripe account started, D1–D5 answered); devx guard-rails merged |
| **M1 Sell**        | → 20/11 live, ads from 23/11 | Landing + gift card + Stripe Checkout in production on voixdefamille.fr; a test purchase end to end             |
| **M2 Foundations** | 23/11 → 18/12                | ADR 0006 "adjust now" merged (runs during the ad test)                                                          |
| **Gate**           | 18/12 pack, 20/12 decision   | ≥ 15 orders from strangers at ≥ 290 €, CAC ≤ 120 € — else freeze code, prod to cost floor                       |
| Holiday freeze     | → 3/1                        | No prod deploys; welcome calls manual                                                                           |
| Stage 2 calls      | 4/1 → 12/2                   | Human-placed calls, consent call, dual recording verified                                                       |
| Stage 3 pipeline   | 15/2 → 26/3                  | Cited fact ledger, weekly recap, eval harness                                                                   |
| Stage 4 book       | 29/3 → 30/4                  | 10 books delivered                                                                                              |
| Stage 5            | 3/5 → 30/5                   | Fête des mères, B2B pilot, Duo offer                                                                            |
| Stage 6 AI pilot   | Jun → Sep 2027               | After ~30 human-led books                                                                                       |

Fallback if infra slips past 25/11: Stripe Payment Link on a static page, gift cards sent by hand;
the sale date does not move.

## PR sequence (M0–M2)

| Wave | PR      | Scope                                                                                                                    | Depends on                              |
| ---- | ------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------- |
| 0    | D1 devx | Session start/handoff, Bash guard, gitleaks, reviewer subagents + review-pr skill, merge guard, harness auto-truncate    | founder approval of the operating model |
| 1    | P1      | `/api/v1`, correlation id, pg pool and timeouts                                                                          | —                                       |
| 1    | P2      | Data-model reset (UUIDv7, Account, staff roles, Order/OrderLine/GiftCard, Outbox/Inbox/Audit), guarded reset migration   | —                                       |
| 1    | P8      | Landing `/`, `/offrir`, legal pages; signed-in app under `/espace`                                                       | —                                       |
| 1    | P3      | Single CloudFront, VPC origin → internal ALB, CSP, `/q/*` reserved                                                       | P1                                      |
| 2    | P4      | KMS CMK on RDS, Multi-AZ flag, ARM64, ephemeral staging, CloudTrail                                                      | P3 (before first deploy)                |
| 2    | P5      | Refresh token in HttpOnly cookie, Vite proxy                                                                             | P1                                      |
| 2    | P6      | Outbox relay, inbox, JobQueue (in-process adapter), worker entrypoint                                                    | P2                                      |
| 2    | P7      | Catalogue, PaymentGateway, Stripe Checkout                                                                               | P2                                      |
| 3    | P9      | Stripe webhook (raw body, inbox dedupe, order paid, gift card issued, emails via outbox)                                 | P6, P7                                  |
| 3    | P10     | Printable gift card page, `GiftCard.sendAt` scheduler                                                                    | P9                                      |
| 3    | P11     | SQS + DLQ adapter                                                                                                        | P6                                      |
| 3    | P12     | Route 53 zone import, ACM, SES identity + DKIM, custom domain                                                            | founder DNS move                        |
| 4    | P13–P17 | Interview/pipeline model, provider ports with fakes, OpenAPI contract check, feature flags + audit writer, audio buckets | before any telephony code               |

Critical path to selling: D1 → P1 + P2 + P8 → P3 → P7 → P6 → P9 → P10 (+ P12 and founder actions).
