# Operating model — one AI engineer, one part-time founder

**Status: proposed (2026-11-07), pending founder approval — decision D6 in `docs/founder/actions.md`.** Written after the tech-team review (`docs/team/`: lead, staff, qa, sre, devx).

## Roles and decision rights

| Decides alone (Claude)                                                                                    | Stops and asks the founder (`needs-founder` label, batched)                                                                                                                                                                                                    | Interrupts immediately                                 |
| --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Implementation, refactors, tests, PR split, ADRs on technical choices, merging green PRs, staging deploys | Money (prices, spend > 20 €/month), legal or customer-facing text (CGV, consent script, emails, landing copy), personal-data handling, scope or schedule slips > 3 days, any credentialed operation (AWS root/admin, Stripe, DNS, secrets), production deploys | Production incident, data loss risk, security exposure |

Reversible product choices carry a recommended default and a deadline; no answer by then = the default ships.

## Sources of truth

- **Plan**: GitHub milestones (one per roadmap stage / milestone M0–M2…) and issues (one per PR slice). `docs/plan.md` is the dated overview; `docs/backlog.md` keeps only unscheduled ideas.
- **Handoff**: `docs/status.md` (≤ 60 lines) — updated at the end of every session.
- **Decisions**: ADRs in `docs/adr/` (technical), `decision` issues (product).
- **Context**: `CLAUDE.md` files, `docs/council/`, `docs/team/`.

## Session protocol

1. **Start**: read `docs/status.md`; check CI on `main`, open PRs, alarms/incidents. Order of work: red CI or incident → finish open PRs → next issue of the active milestone.
2. **During**: one active epic, one PR in progress, at most two open PRs. The PR body holds the acceptance criteria checklist.
3. **End**: push, update `docs/status.md`, open issues for deferred work, record durable lessons in memory.

## Units of work

- Milestone = dated, observable exit criterion. Epic ≤ 1 week. PR ≈ 400 changed lines (hard cap 800, generated code and lockfiles excluded).
- **Definition of Ready**: testable acceptance criteria, out-of-scope list, ≤ 2 days, dependencies merged.
- **Definition of Done**: tests written from the acceptance criteria (not from the code); `npm run verify`, integration, migration drift and e2e green; independent review passed; docs/ADR updated; migration rules respected; rollback note; cost and personal-data impact stated in the PR.

## Independent review loop

The implementer never reviews its own work in the same context.

1. A fresh-context reviewer subagent receives only: PR number, acceptance criteria, diff. Never the implementer's narrative.
2. Triggered extra reviewers, in parallel: **security** (auth, payments, personal data, infra, webhooks), **migration** (any `prisma/` change).
3. CI Claude review (`claude.yml`) as a second opinion that never saw the session — advisory, not a required check (a missing key must not block merges).
4. Every finding is answered on the PR (fixed or justified). After 3 rounds without convergence → `needs-founder`.

## Merge and deploy policy

- Claude squash-merges its PRs when all CI checks and the review loop are green — including migrations, auth, infra and payments, which get the extra reviewers above. The founder does not review code.
- `main` → staging automatically (e2e + automatic rollback). Production: weekly release train (Thursday) or on demand, **founder approval** in the `production` environment.
- Never push to `main`, never force-push, never `prisma migrate reset`, no local `cdk deploy` after bootstrap, never read `.env*`/keys.
- Branch protection needs GitHub Pro on a private repo (≈ 4 $/month): until then a merge guard (`scripts/wait-merge.sh`-style: merge only if every check on the head SHA succeeded) enforces it.

## Parallelism

Default: one main session plus subagents. Git worktrees only for slices touching disjoint files; never two worktrees on `prisma/` schema/migrations, `package-lock.json`, wire types, `infra/lib/app-stack.ts` or `docs/status.md`. Background agents for e2e, CI watching, staging QA and research.

## Founder communication

- **Weekly status** (Friday, French, one phone screen) as a GitHub issue: shipped, funnel/cost metrics, blockers, coded decisions (« D3 : A ou B ? défaut A le 15/11 »), founder actions with minutes and deadline.
- One 20-minute review at the end of each milestone. Assumed founder time on tech: ~3 h/week.
