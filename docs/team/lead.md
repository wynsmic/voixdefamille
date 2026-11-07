# Tech lead — operating model for "one AI engineer + part-time founder"

Date: 2026-11-07. Sources read: state.md, memori CLAUDE.md, docs/backlog.md, ADR 0006, runbook, mvp-roadmap.html v2,
council/growth.md, .claude/{settings.json, agents/code-reviewer.md, skills/ship}, .github/workflows/claude.yml,
apps/api/src/prisma/schema.prisma (Order model).

## 0. Three findings that shape everything

1. **Roadmap Stage 1 is two projects pretending to be one "~2 weeks" stage.** "Sell" (landing, Stripe, gift card)
   is gate-critical and date-bound (ads need ~4 weeks before 20/12); "Foundations" (ADR 0006 adjust-now list:
   data-model reset, outbox/inbox/JobQueue/worker, single CloudFront + cookie + CSP, DB pool/KMS/Multi-AZ, cost
   floor) is ~3–4 weeks of AI work and is NOT needed to decide go/kill. Split into **1a Sell (live by Fri 20/11)**
   and **1b Foundations (23/11 → 18/12, during the ad test)**. Nothing from 1b may delay 1a.
2. **The first sale breaks ADR 0006's "tables are empty" assumption.** Today `Order` is 1:1 with `Project`
   (`projectId @unique`, `tier`), but a Christmas gift card has no project, no storyteller yet. So the commerce
   slice of the data-model reset (UUIDv7, Account/buyer, Order + OrderLine, GiftCard with code/redemption,
   payment events via an inbox for Stripe webhooks) must ship **before** the first real euro, in its target
   shape. The rest of the reset (sessions, recordings, transcripts, consent, fact ledger) stays free to rewrite
   until the first storyteller is onboarded (January).
3. **The critical path is the founder, not the code.** Nothing is deployed because AWS bootstrap, GitHub
   vars/secrets, DNS (no MX, SPF `-all`), SES, Stripe account (needs a legal entity → micro-entreprise SIRET,
   plus a check of his employment contract's exclusivity clause) and CGV are all founder-only actions. The plan
   front-loads these into ~4–5 h this week, with a Plan B if they slip.

## 1. Cadence and units of work

**Hierarchy**

- **Milestone** = GitHub Milestone, 1–3 weeks, a dated **exit criterion stated as an observable outcome**
  (e.g. "a stranger can buy a 290 € gift card on voixdefamille.fr and receives a PDF within 2 min"), never
  "epics X, Y done". Maps to a roadmap stage or half-stage.
- **Epic** = GitHub issue labelled `epic` with a task list of child issues; ≤ 1 week of AI work; one
  coherent capability (e.g. "Stripe Checkout + webhook inbox"). An epic that grows past 8 PRs is split.
- **PR** = one child issue, one logical change. **Soft limit 400 changed lines, hard limit 800** (excluding
  lockfiles, generated Prisma/OpenAPI, migration SQL, snapshots). Above the hard limit: split or justify in the
  PR body ("why this cannot be split"); the reviewer checks it. Target cycle: ≤ 1 day from branch to merge.
- **Feature flags** for anything user-visible that spans several PRs (seam already in ADR 0006), so main is
  always releasable.

**WIP limits**

- 1 active epic (2 only when one is blocked on a founder action, labelled `blocked:founder`).
- 1 PR being written + at most 2 open PRs waiting on CI/review. No new branch while a PR has red CI.
- Parallel subagents: allowed for read-only research, test-writing in a worktree, and reviews; never two
  implementers on overlapping files.

**Planning — single source of truth = GitHub**

- **GitHub Issues + Milestones + one Project board** (columns: Inbox → Ready → In progress → In review →
  Done; plus a `Founder` view filtered on `founder-action` / `decision`). The AI already has `gh issue
create/comment/list` permissions.
- `docs/backlog.md` is retired to a short pointer ("work items live in GitHub issues; known debt = label
  `debt`"), migrated in one chore PR. Reason: two backlogs drift; issues link to PRs automatically and
  survive session context loss.
- Labels: `stage-1a…stage-6`, `epic`, `P0/P1/P2`, `debt`, `founder-action`, `decision`, `blocked:founder`,
  `risk:payments|auth|data|infra|legal`.
- Planning rhythm: **Monday** (AI, async) — pull next issues into Ready, check DoR, post the week plan in the
  weekly status issue. **Friday** — weekly status (§3). **Milestone end** — 20-min founder review (only
  synchronous ritual), re-plan next milestone.
- Session discipline (AI): every session starts by reading CLAUDE.md, the open milestone and the board; every
  session ends with a handoff comment on the active issue (done / next step / open questions / branch state).

**Decision logging**

- **ADR** (`docs/adr/NNNN-*.md`, existing format) for any technical decision that is costly to reverse or
  changes a convention: new vendor, data-model shape, security model, infra topology, deviation from an
  existing ADR. Written by the AI in the same PR as the change, status `accepted` if within its rights,
  `proposed` + `decision` issue if founder-owned.
- **Product decisions** = GitHub issues labelled `decision`, closed with a comment quoting the founder's
  choice; the AI then records it in the roadmap / ADR "Product" section. Every decision issue has: context
  (≤ 5 lines), options, recommendation, cost, **default and deadline** ("if no answer by Wed 18/11 I proceed
  with B").

**Decision rights**

| AI decides alone (reports in weekly status)                                                                        | AI decides, founder informed before prod (release note)                                                                                      | Stop and ask the founder (batched in weekly unless marked urgent)                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Implementation, refactors, test strategy, libraries inside the current stack (no paid tier), file/module structure | Changes in `risk:payments/auth/data/infra` classes — still merged after two independent reviews + staging green; flagged in the release note | **Money**: any new recurring cost, any vendor/contract, one-off > 20 €, AWS cost forecast rising > 20 %                                                              |
| Technical ADRs consistent with ADR 0006 and the roadmap                                                            | Forward-only migrations on tables holding customer data (expand/contract)                                                                    | **Customer-facing promises and legal text**: prices, CGV, refund/guarantee wording, consent script, privacy policy, cookie banner, marketing claims, brand use       |
| Merging green PRs (standing authorization, replaces "merge only when asked" in the ship skill) and staging deploys | Dependency major upgrades                                                                                                                    | **Personal data**: new data collected, new processor (STT, LLM, carrier), retention changes, anything DPIA-relevant                                                  |
| Reordering issues inside a milestone; splitting/deferring tasks that don't change the exit criterion               |                                                                                                                                              | **Scope/order**: changing a milestone exit criterion, slipping a milestone > 3 working days, starting work outside the current stage, deviating from an accepted ADR |
| Opening `debt` issues; small UX copy fixes in the app (not legal/marketing)                                        |                                                                                                                                              | **Irreversible / credentialed ops**: DNS, domain, AWS console, secrets, data deletion, anything outside CI                                                           |
|                                                                                                                    |                                                                                                                                              | **Production deploy** (GitHub environment approval)                                                                                                                  |
|                                                                                                                    |                                                                                                                                              | **Interrupt immediately** (not batched): prod incident with customer impact, suspected data/secret leak, payment failures, a gate-critical blocker                   |

## 2. Definition of Ready / Definition of Done

**DoR (issue can move to Ready)**

1. Goal and _why_ in ≤ 5 lines, linked to milestone + roadmap stage / ADR.
2. Acceptance criteria written as testable statements (become the tests).
3. Explicit out-of-scope list (anti-overbuild).
4. Estimated ≤ 2 days of AI work, else split; PR plan if > 1 PR.
5. Dependencies resolved or stubbed: founder actions done, `decision` issues closed, external accounts
   available (else a port + fake adapter is the deliverable).
6. Risk tags set; data/migration impact noted (none / expand / contract / customer data touched).
7. For user-facing text: source of copy identified (founder-approved or placeholder clearly marked).

**DoD (PR can merge)** — extends the CLAUDE.md list

1. Tests first/alongside at the right level; every new endpoint has the "other user gets 404" integration test;
   e2e updated when a journey changes. No skipped/weakened tests.
2. `npm run verify:full` green locally; CI green, **including `Claude / review`** (required check once the
   secret exists).
3. **Independent review**: `code-reviewer` subagent run in a fresh context (gets only the diff + issue, not the
   implementer's reasoning); zero BLOCKER/MAJOR. For `risk:*` PRs, a second pass with `/security-review`
   (payments/auth/data) or a migration-focused prompt. Disagreements with the reviewer are written in the PR,
   not silently dismissed.
4. Size within limits (or justified).
5. **Migrations**: classified expand/contract; backward compatible with the running version; `db:drift`
   clean; never edits a migration on main; on customer-data tables, the contract step is a separate later PR;
   a data backfill is idempotent and re-runnable.
6. **Rollback plan** in the PR body: "revert = ECS circuit-breaker / previous image" plus what does NOT roll
   back (migrations are forward-only → state the compensating step; SPA rollback limitation until the
   backlog item lands; Stripe webhooks replay via inbox).
7. **Docs**: ADR if a decision was made; runbook if ops changed; CLAUDE.md/skills if a convention changed;
   `.env.example` + `env.ts` + infra for new config; deferred work → `debt` issue linked.
8. PR body sections: What / Why / How tested (commands + results) / Risk & rollback / Migration / Cost impact /
   Personal-data impact / Screenshots (UI).
9. After merge: staging deploy + staging e2e green, `/hb/ready` OK, `monitor` skill on staging clean; issue
   closed with the PR link. If staging fails: fix-forward within 2 h or revert.
10. **Prod**: weekly release train (Thursday), release note in French ≤ 10 lines listing risk-tagged changes;
    founder approves in GitHub; AI runs prod smoke + monitor and posts the result. Hotfixes outside the train
    only for incidents.

## 3. Founder communication

**Weekly status** — one GitHub issue per week ("Semaine 46 — statut", label `status`), posted Friday 18:00 so
it's read over the weekend; also emailed if he prefers (GitHub notification). French, fits on one phone screen:

```
## Semaine 46 (9–13/11) — 🟢/🟠/🔴 vs jalon "1a Vendre" (20/11)
**En une phrase :** …
**Livré** (prod / staging) : 3 puces max, en termes utilisateur, liens PR.
**Chiffres** : visites landing · taux de conversion · commandes (dont inconnus) · CA · dépense pub · CAC ·
  coût AWS mois en cours · coût tokens semaine · incidents · CI (taux vert).
**Décisions demandées** (répondre "D1-B, D2-OK") :
  D1 — … options A/B, recommandation B, coût, **défaut si pas de réponse le mer. 18/11 : B**.
**Actions fondateur** (checklist, durée estimée, échéance, ce qui est bloqué sinon) :
  - [ ] Créer compte Stripe (20 min, lun. 9/11) — bloque le paiement réel.
**Risques / alertes** : …
**Semaine prochaine** : 3 puces + date du prochain déploiement prod.
```

**Batching asks**

- All asks go into the Founder view (`founder-action` / `decision` issues); the weekly status is the only push
  except the "interrupt immediately" list. Each ask is pre-chewed: exact steps (commands/links), time estimate,
  default answer, deadline. Reversible decisions use **"silence = recommendation"**; irreversible/money/legal
  ones never default — they block and the plan shows the slip.
- Prod approvals are batched into the Thursday train (one click per week).
- Founder time budget assumed: **~3 h/week of tech-facing time** (status read, decisions, approvals, milestone
  review) on top of his business work (ads, sample book, B2B calls, later interviews). The AI plans against
  that and says in the status when asks exceed it.

**Cheap steering**

- Reply to the status with codes ("D1-A", "stop X", "priorité Y avant Z").
- Edit milestone exit criteria or drag issues on the board — the AI re-plans at the next session.
- Standing vetoes he can add to CLAUDE.md "Founder rules" section (the AI must respect them).
- `@claude` in an issue for questions (once the GitHub app/secret is set).
- 20-min milestone review: demo on staging/prod link, gate metrics, next milestone confirmation.

## 4. Dated plan 2026-11-07 → end of Stage 6

Assumptions: AI works daily; founder ~3 h/week tech + his own business tasks, evenings/weekends; holidays
24/12–1/1 = no prod deploys except incidents. Buffers are explicit.

### M0 — Unblock (Sat 7/11 → Fri 13/11)

- **Founder (≈ 4–5 h, mostly this weekend):** decide D1 price (349/290 founders, recommend yes), D2 gift-card
  sale start (recommend Fri 20/11), D3 who interviews first books (recommend founder for ≤ 5, freelance quote
  in parallel — 16–22 h/book makes 15 orders ≈ 300 h, impossible solo); check employment-contract
  exclusivity; register micro-entreprise (SIRET can take 1–3 weeks → start Monday); open Stripe account
  (test mode immediately, live mode needs SIRET); AWS bootstrap + `MemoriShared` deploy (runbook §2);
  GitHub variables/secrets/environments + branch protection (runbook §1); install Claude GitHub app; Google
  Workspace MX + SPF fix, SES domain + DKIM/DMARC, request SES production access (≈ 24–48 h); record the
  audio sample with a relative (needed by 18/11); start CGV from a template + book the legal review.
- **AI:** order/gift-card domain slice ADR (ADR 0008 "commerce model") + migration (UUIDv7, Account/buyer,
  Order + OrderLine, GiftCard, payment inbox); `PaymentGateway` port + Stripe Checkout adapter (hosted page,
  no card data on our side) + webhook inbox, all testable in Stripe test mode; landing page scaffold
  (static, SEO-friendly, inside `apps/web` or a lean `apps/site` — decide in ADR); gift-card PDF generator;
  retire backlog.md → GitHub issues/board/labels; prepare all founder actions as pre-chewed issues.
- **Plan B trigger (Fri 13/11):** if AWS or SES are not ready, landing goes out on the same CDK S3/CloudFront
  only if AWS exists; else Stripe Payment Link + static page on a free static host, gift card emailed by hand.
  Selling date does not move.

### M1 — 1a "Vendre" live (Mon 16/11 → **Fri 20/11**, hard date)

- **AI:** voixdefamille.fr on CloudFront with TLS; landing (audio sample next to its transcribed page, one
  offer, founders' price counter, guarantee, FAQ RGPD), Stripe live checkout, confirmation email via SES
  with printable gift card PDF, order admin list (staff-only, minimal), analytics (privacy-friendly,
  consent-free config) + UTM capture to compute CAC; prod smoke e2e on the purchase journey (Stripe test
  mode in staging).
- **Founder:** approve copy + CGV/legal text (D4), Stripe live activation, Meta/Google ad accounts and
  creatives, prod approval Thu 19/11.
- Exit: a stranger can pay 290 € and receive the gift card within 2 minutes; funnel metrics visible.
- Buffer: Sat 21/11 – Sun 22/11 (ads start Mon 23/11 at the latest → 4 weeks of test).

### M2 — 1b Foundations, during the ad test (Mon 23/11 → Fri 18/12)

Order, each epic ≤ 1 week, sale path frozen except fixes/conversion tweaks (conversion work pre-empts
foundations any time the founder asks):

1. (23–27/11) Cost floor: single lean prod, staging scale-to-zero, ARM64; DB pool + timeouts; correlation id.
2. (30/11–4/12) Seams: outbox + inbox generalized, `JobQueue` port on SQS + DLQ, worker entrypoint,
   `/api/v1` + OpenAPI contract check, feature flags.
3. (7–11/12) Edge: single distribution, ALB via VPC origin, HttpOnly refresh cookie, CSP, `/q/:id` redirects.
4. (14–18/12) Rest of the data-model reset on still-empty tables: CallAttempt, multi recordings/transcripts,
   chapter revisions, staff roles, consent records, audit events, fact-ledger skeleton. KMS customer key +
   audio buckets raw/derived.

- **Deferred until GO:** Multi-AZ (contradicts the cost floor; flip at go, it's a config change).
- **Founder:** run ads, B2B meetings (2–3), sample-book recording, legal review feedback; weekly approvals.
- Buffer: none inside M2 on purpose — epic 4 is the shock absorber (can slip into January).

### GATE — Sun 20/12/2026

- AI delivers Fri 18/12 a gate pack: orders (strangers vs network), CAC, CVR, spend vs 2 000 € budget, AWS +
  token cost, B2B signals; recommendation. Founder decides by Mon 21/12.
- **KILL/PIVOT branch:** prod scaled to the floor, code frozen except security updates (Dependabot), AI
  prepares either "Fête des mères retry" (sample book in hand, same funnel) or a B2B pilot kit. Re-plan
  in January.
- **GO branch:** below.

### Holiday freeze (21/12 → 3/1)

- AI: no prod deploys; finishes M2 epic 4 on staging, STT bake-off harness, carrier comparison doc (D5
  carrier choice ready for founder on 4/1). Founder: off, except incident interrupts.
- Interim fulfilment: the first gift-card welcome calls happen manually in January (founder's phone + a
  recorder + recorded oral consent per a lawyer-checked script) — the product must not wait for Stage 2.

### M3 — Stage 2 human-placed calls (Mon 4/1 → Fri 12/2/2027, 6 weeks vs roadmap's 3)

- Prereqs (founder): carrier contract + French numbers (D5, by 8/1), LiveKit Cloud EU account, legal OK on
  consent script and call announcement, Multi-AZ go approval (cost).
- AI: telephony ports + carrier/LiveKit adapters, "Appeler" button, consent call flow, dual recording with
  verification, inbound memory line + PIN, interviewer back-office; STT bake-off on 3 real calls (needs
  founder's recorded calls + storyteller consent).
- Exit: ≥ 90 % first calls answered, 100 % recordings verified. Buffer: week of 8/2.

### M4 — Stage 3 post-call pipeline (Mon 15/2 → Fri 26/3, 6 weeks)

- AI: stage runs (keyed inputs/prompt/model), cited fact ledger, weekly recap + micro-confirmations via
  signed links, monthly printed page export, eval harness v0 (5 annotated sessions — founder annotates
  ≈ 3 h). Founder: processor decision for LLM (Bedrock EU) + DPIA update (D6).
- Exit: < 2 % unsourced sentences, editing minutes/page trending down. Buffer: week of 22/3.

### M5 — Stage 4 the book (Mon 29/3 → Fri 30/4, 5 weeks; hard because Christmas buyers' books are due ~May)

- AI: photos upload, story-based plan, cited drafting + coherence pass, editor tool, PDF proof multi-reviewer,
  Typst from JSON, QR permanent links, POD integration, extra copies + multi-address shipping.
- Founder: POD printer choice + quotes (D7, by 15/3), editing of the first books, proof approvals.
- Exit: first books printed; on the way to 10 delivered, "sounds like him" ≥ 8/10, zero invented fact.

### M6 — Stage 5 Fête des mères, B2B, Duo (Mon 3/5 → Sun 30/5/2027)

- AI: campaign landing variant, Duo offer behind a flag, B2B org accounts (Account id already there),
  telephony in its own CDK stack, OpenTelemetry traces. Order cut-off for Mother's Day delivery ~mid-May.
- Founder: campaign, freelance biographers recruitment, B2B pilot contract.
- Exit: CAC < margin per book on one repeatable channel.

### M7 — Stage 6 AI interviewer pilot (earliest Mon 7/6/2027 → Fri 24/9/2027; starts only when ~30

human-led books exist — realistically July–Sept)

- AI: inbound-first AI interviewer (storyteller calls), AI disclosure (AI Act art. 50), distress protocol,
  fact-ledger-fed questions, Arcep-range outbound later, evals against human-call corpus.
- Founder: ethics/legal sign-off, Arcep number, pilot cohort consent, go/no-go on the pilot.
- Exit: ≥ 80 % reach the 8th conversation, ≥ 10 min useful story/call, ≥ 70 % "wait for the call".
- Roadmap end ≈ end of September 2027 (buffer: October).

Total slack vs roadmap: Stages 2–4 stretched from 11 to 17 weeks — the roadmap's durations assume a
founder available for prerequisites on demand, which he is not.

## 5. Top risks of the solo-AI model and mitigations

| Risk                                                                                                  | How it shows up                                                                           | Mitigation                                                                                                                                                                                                                                                                                                                                                           |
| ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Overbuilding** (biggest, already visible: ADR 0006 adjust-now list ≈ 4 weeks before the first euro) | Foundations work while the gate is unproven; gold-plated seams                            | Milestones defined by business outcomes; DoR "out of scope" list; "no epic outside the current stage"; 1a before 1b rule; YAGNI check in reviewer prompt ("is anything here unused by the current milestone?"); kill branch freezes code                                                                                                                             |
| **Drift** from intent across many sessions                                                            | PRs not traceable to a goal; roadmap and code diverge                                     | Every PR ↔ issue ↔ milestone; ADRs for decisions; weekly status compares against exit criterion; milestone-end founder review; CLAUDE.md "Founder rules"                                                                                                                                                                                                             |
| **Silent quality decay** (implementer and reviewer share model blind spots; no human reviewer)        | Tests that assert implementation, weakened assertions, creeping `any`, architecture leaks | Fresh-context reviewer + CI Claude review as required check; ESLint boundary rules; coverage threshold on new code (diff coverage ≥ 80 %); monthly **architecture audit** by a fresh subagent against ADRs/CLAUDE.md producing `debt` issues; staging + prod smoke e2e; error/latency alarms; "never weaken a test" in DoD; mutation testing on domain modules later |
| **Context loss across sessions**                                                                      | Re-deciding settled questions, duplicate work, lost half-done branches                    | GitHub board as memory; handoff comment per session; ADR index; weekly status archive; branch naming ↔ issue number; session-start ritual in CLAUDE.md                                                                                                                                                                                                               |
| **Founder bottleneck / bus factor**                                                                   | Unapproved deploys pile up, credentials only with him, decisions stall                    | Batched asks with defaults; weekly release train; pre-chewed founder issues with exact steps; break-glass doc (where root creds, registrar, Stripe live are held); AI read-only AWS keeps blast radius small                                                                                                                                                         |
| **Token cost**                                                                                        | API key billing for CI review + long agentic sessions eating the < 2 000 € budget         | Track tokens weekly in status with a cap (e.g. 60 €/month API for CI review until go); small PRs keep review cheap; cheaper models for exploration/test subagents, strongest model for implementation and security reviews; don't re-run full e2e loops needlessly; prefer subscription (OAuth token) for CI if possible                                             |
| **Legal/compliance errors written by the AI**                                                         | CGV, consent script, privacy claims, marketing promises shipped without a human           | These are always "stop and ask"; placeholders clearly marked; lawyer review budget used on CGV + consent + DPIA first                                                                                                                                                                                                                                                |
| **Security lapse with no human eyes**                                                                 | Payment/auth bug, PII in logs                                                             | `risk:*` labels trigger second review pass; Stripe hosted checkout (no card data); webhook signature + inbox idempotency; security-review on every risk PR; secrets never readable by the AI (hooks already guard)                                                                                                                                                   |
| **Sale path breaks during the test**                                                                  | Lost orders during 4 critical weeks                                                       | Synthetic prod purchase check (Stripe test card on a test product) daily; alarm on webhook failures; freeze on the sale path except fixes                                                                                                                                                                                                                            |
