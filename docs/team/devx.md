# DevX: how Claude should organise itself on Voix de Famille (2026-11-07)

Inspected (read-only): CLAUDE.md, apps/api|web/CLAUDE.md, infra/CLAUDE.md, .claude/settings.json(+local),
agents (code-reviewer, test-engineer, release-manager, ops-monitor), skills (ship, add-api-endpoint,
db-migration, deploy, monitor, incident), hooks (guard-files, format, verify-on-stop), .mcp.json,
workflows claude.yml + ops-watch.yml, docs/backlog.md.

## 0. Diagnosis in one paragraph

The setup is strong on _delivery mechanics_ (ship loop, migration guard, deploy/rollback, ops) and weak on
_continuity_ and _independence_. Nothing records "where are we" between sessions (no plan file, no handoff,
no SessionStart hook, backlog is a flat list without owners/status, state.md lives in a /tmp scratchpad).
The only reviewer is the same model, invoked by the implementer with a prompt the implementer writes, and
the CI review is not running (no secret). There is no product/QA agent although the product is for 84-year-olds
and gift buyers, Playwright MCP is disabled locally, and nothing covers the LLM pipeline (Stage 3) with evals.

## 1. Session protocol

Source of truth, in order: **GitHub** (issues = work items, milestones = roadmap stages, PRs = work in flight,
labels `blocked`, `needs-founder`, `incident`, `epic`) > **docs/status.md** (committed, <=60 lines, the
handoff) > **docs/plan/<epic>.md** (epic plans with acceptance criteria) > docs/backlog.md (ideas/debt only,
each item eventually becomes an issue) > auto-memory (cross-session lessons, gotchas, never task state).

docs/status.md sections: Now (epic, branch/PR, next step) / Blocked on founder (decision, since, default if no
answer) / Environments (staging/prod sha + health) / Recently merged (5) / Next up (3 issue links) / Traps.

**Start (SessionStart hook + `/start` skill, ~1 min):**

1. Hook (`startup|resume|compact`) injects as additionalContext: `git status -sb`, current branch,
   `gh pr list --author @me --json number,title,headRefName,statusCheckRollup` (compact), open
   `incident`/`needs-founder` issues, last main CI + deploy-staging conclusion, head of docs/status.md.
   Must be fast (<5 s), offline-tolerant (ignore gh failures), and print nothing secret.
2. Claude then: red CI on main or open incident -> fix that first; open PR with review comments -> finish it;
   else take "Next up" from status.md / top of the milestone. Never start new work with an un-merged PR
   of its own that is red.
3. On `compact` source re-inject the active epic plan path + current PR's "Progress" checklist.

**During:** the PR body carries a living checklist (`- [x] step`) updated at each milestone (`gh pr edit`), so
compaction or a crash loses nothing. Decisions taken mid-way -> ADR (write-adr skill) or PR body "Decisions".

**End (`/handoff` skill; Stop hook reminds when status.md is stale vs. commits):**

1. Push the branch (never leave unpushed commits), update PR checklist.
2. Update docs/status.md (in the current PR, or a `chore/status` PR if none; keep it tiny to avoid conflicts).
3. Deferred work -> GitHub issue (+ backlog.md line only for unscheduled ideas).
4. Durable lessons -> auto-memory / CLAUDE.md "Traps" (only when a rule would have prevented a mistake).
5. Founder questions -> one issue labelled `needs-founder` with a proposed default and a deadline.
   Add a PreCompact hook that appends the PR checklist + branch to a local `.claude/state/last-compact.md`
   (gitignored) as a safety net.

## 2. Agent team

Principles: subagents for **independent judgement** or **bulk context** (fresh window, return a verdict);
skills for **procedures** the main agent follows. Set `model` and minimal `tools` on every agent
(currently none set). Use `disallowedTools: Edit, Write` on reviewers (Bash can still write - accept or
give reviewers no Bash except allowlisted read commands via their prompt + permission rules).

| Agent                       | Status                           | Model                           | Tools                                                        | Invoked when                                                                                                                                                                                                                                                               |
| --------------------------- | -------------------------------- | ------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| planner                     | ADD                              | opus                            | Read/Grep/Glob, gh read, WebFetch                            | start of an epic/issue > ~half day: writes docs/plan/<epic>.md: PR slices, acceptance criteria (Given/When/Then), test list, migration/rollout, risks. Output reviewed by product-qa for user value before coding                                                          |
| implementer                 | = main session                   | opus                            | all                                                          | the main thread implements; no separate agent (keeps context of the plan)                                                                                                                                                                                                  |
| code-reviewer               | KEEP, harden                     | opus (different prompt)         | Read/Grep/Glob, Bash(git diff/log, npm run verify, test:int) | after every green verify, before PR, and on every push                                                                                                                                                                                                                     |
| security-reviewer           | ADD                              | opus                            | read-only                                                    | diff touches auth/identity, access policy, DTOs, logging, infra IAM/SG/CSP, webhooks (Stripe/SIP), PII/recordings, consent. Checklist: IDOR (404), token handling, cookie/CSP, webhook signature, S3/KMS, RGPD retention, prompt injection from transcripts                |
| migration-reviewer          | ADD (or a mode of code-reviewer) | opus                            | read-only + `prisma migrate diff`, test:int                  | any change under prisma/ ; checks expand/contract vs. code running in prod, locks, backfill, UUIDv7 reset plan                                                                                                                                                             |
| test-engineer               | KEEP                             | sonnet                          | edit tests only (prompt), Bash                               | writes acceptance tests **from the plan, before / independently of the implementation** (see loop) ; diagnoses flaky CI                                                                                                                                                    |
| product-qa (user simulator) | ADD                              | sonnet                          | Playwright MCP (enable it), Read                             | before PR for any UI change and nightly on staging. Personas: "Jeanne, 84, low vision, keyboard+large font, French only" and "Sophie, 45, buys a gift on mobile in 3 min". Reports friction, a11y (axe), copy in French/brand, broken flows, screenshots. Never edits code |
| release-manager             | KEEP                             | sonnet                          | read + gh run/workflow (ask)                                 | after merge; prod release prep                                                                                                                                                                                                                                             |
| ops-monitor                 | KEEP                             | sonnet (haiku for probe triage) | read-only AWS                                                | alarms, ops-watch, after deploys                                                                                                                                                                                                                                           |
| docs-writer                 | ADD (light)                      | haiku/sonnet                    | Edit docs/** only                                            | at end of epic: runbook, ADR consistency, CLAUDE.md drift (e.g. apps/api CLAUDE.md still says Prisma 6), user-facing FAQ/CGV drafts                                                                                                                                        |
| prompt/eval engineer        | ADD at Stage 3                   | opus                            | edit prompts/evals                                           | any change to an LLM prompt or model: runs eval set, compares to baseline                                                                                                                                                                                                  |

**Genuinely independent review loop**

1. _Spec before code_: planner writes acceptance criteria in docs/plan; committed before implementation.
2. _Tests from spec, not from code_: test-engineer writes the acceptance/integration tests from the plan
   in a separate context (ideally a separate worktree commit) before implementation; implementer may not
   weaken them (Stop/PreToolUse hook: editing a test that was added by the "spec tests" commit requires
   explaining in the PR; simpler: reviewer flags any diff to those tests).
3. _Reviewer gets only artefacts_: the review-pr skill launches code-reviewer with a **fixed template**
   (PR number, plan path, acceptance criteria) — never the implementer's narrative or "I fixed X". It reads
   `gh pr diff` itself. Same for security/migration reviewers, launched in parallel.
4. _Second, out-of-session reviewer_: the CI claude.yml review (fresh runner, no local context). Make it
   work (secret) and make it a required check; it posts the VERDICT as a PR comment. Optionally use a
   different model in CI than locally for diversity.
5. _Verdict is a gate_: findings are posted to the PR (`gh pr comment`) and each BLOCKER/MAJOR must be
   answered "fixed in <sha>" or "won't fix because …". Re-review sees only the new diff + open findings.
   Max 3 rounds; then label `needs-founder` with the disagreement summarised. A PR merges only with
   CI green + local reviewer APPROVE + CI reviewer no BLOCKER + product-qa pass for UI.
6. _Auto-merge policy_: resolve the contradiction (state.md: "squash-merged when CI green"; ship skill:
   "merge only when the user asked"). Recommend: auto-merge allowed for PRs not touching migrations,
   auth, infra, deploy workflows, payments; others wait for founder or `needs-founder` 48 h default.

## 3. Skills and hooks

Skills to add (keep `ship` as the umbrella that calls them):

- `start` / `handoff` — session protocol above.
- `plan-epic` — milestone/epic -> docs/plan/<epic>.md + GitHub issues per PR slice (`gh issue create`).
- `review-pr` — fan out code/security/migration reviewers in parallel with the fixed template; aggregate;
  post to PR; loop rules. (Could replace step 7 of ship.)
- `write-adr` — numbered ADR template, link from status.md.
- `add-job` — outbox/inbox + JobQueue port + worker handler + idempotency key + DLQ alarm + int test (Stage 1 seams).
- `add-provider-adapter` — port in domain, adapter per vendor (SIP, LiveKit, STT, Stripe, SES, POD),
  contract test with recorded fixtures, fake for tests, config via env.ts + infra secret, webhook signature check, cost note.
- `prompt-change-with-evals` — prompts versioned in repo, eval dataset (anonymised transcripts), run eval,
  compare to baseline, record scores in PR; never ship a prompt change without it.
- `qa-persona` — how to drive the PWA with Playwright MCP as each persona, a11y checks, report format.
- `weekly-status` — Sunday: merged PRs, gate metrics (orders, CAC), costs (AWS Cost Explorer read), risks,
  founder decisions pending -> issue or docs/status.md; can run as a scheduled cloud routine / GH Action.
- `stripe-change` / `payments` later (idempotency, webhooks, test mode only).
- Mark side-effecting skills (deploy, release) `disable-model-invocation: true` so they only run on request.

Hooks:

- **SessionStart**: context injection (above). **PreCompact**: state dump.
- **PreToolUse Bash guard** (missing): current guard only covers Edit/Write, so `sed -i`/`cat >`/`rm` on
  migrations, `.env`, keys bypass it; `cat .env` is not denied (only Read is). Add a Bash hook that blocks
  commands referencing `.env*`, `*.pem`, `*.key`, `apps/api/config/`, writes to `prisma/migrations/*` on main,
  `git push` to main, `--no-verify`, `prisma migrate reset|db push`, `DATABASE_URL=` pointing non-local.
- **Secret scan**: PreToolUse on `git commit` (and a git pre-commit hook + CI step) running gitleaks
  on the staged diff; the backlog already records a leaked TLS key.
- **PostToolUse format**: keep; skip on large files; it currently runs eslint --fix per edit (fine).
- **Stop**: keep verify-on-stop but (a) skip when only docs changed, (b) only run tests related to changed
  files (`jest --findRelatedTests`, `vitest related`) to stay < 60 s, (c) add a check "branch has commits not
  pushed" and "docs/status.md not touched since N commits" as reminders (exit 0 with message, not block).
- **SubagentStop** for reviewers: verify the output contains `VERDICT:` (else exit 2 to make it finish).
- Permissions: remove `npm install:*` from allow (supply chain; ask instead), narrow `curl -s:*` (allows
  POST/exfil) to GET on known hosts or ask; add deny `Bash(cat *.env*)`, `Bash(git commit --no-verify:*)`.
- `.mcp.json`: enable Playwright for the product-qa agent (scope it via agent `mcpServers`); consider
  GitHub MCP unnecessary (gh CLI is fine).

## 4. Parallelism

- Default: one main session, sequential PRs, subagents for review/research (cheap, no conflicts).
- **Worktrees** (`claude --worktree` / agent `isolation: worktree`) when two PR slices are independent
  by file area (e.g. web landing page vs. infra edge vs. API jobs). Rules: one worktree = one branch = one PR;
  never two worktrees touching `schema.prisma`/migrations, `package-lock.json`, `apps/web/src/types`,
  `infra/lib/app-stack.ts` or docs/status.md at once (declare "owned paths" in the plan; planner assigns).
  Each worktree needs its own ports/db (`memori_test` collision: integration tests truncate a shared DB ->
  parameterise DB name/port per worktree before parallel test runs; this is a real blocker today).
- **Background agents** for long, non-interactive work: verify:full / e2e, CI watch (`gh pr checks --watch`),
  product-qa runs on staging, research (STT bake-off, carrier comparison), weekly-status.
- **Workflows/multi-agent fan-out** for review (3 reviewers in parallel), council-style studies, and
  bulk mechanical changes (data-model reset across modules) where a coordinator splits by module.
- Rebase discipline: `git rebase origin/main` before review and before merge; migrations get a timestamp
  at creation, so re-generate if another migration merged first (drift check catches it).
- Cloud/headless: @claude on issues for small isolated tasks, ops-watch already headless.

## 5. Gaps and prioritised change list

| #   | Change                                                                                                                         | Size        | Why                                                |
| --- | ------------------------------------------------------------------------------------------------------------------------------ | ----------- | -------------------------------------------------- |
| 1   | Configure CLAUDE_CODE_OAUTH_TOKEN/ANTHROPIC_API_KEY + install Claude GitHub app; make Claude review a required check           | S (founder) | the only out-of-session reviewer is dead           |
| 2   | docs/status.md + start/handoff skills + SessionStart/PreCompact hooks; move state.md content into repo                         | S           | continuity across sessions/compaction              |
| 3   | Bash guard hook (secrets, migrations, push main, --no-verify) + gitleaks pre-commit/CI; tighten allow list (npm install, curl) | S           | Edit-only guard is bypassable; leaked key history  |
| 4   | Resolve merge policy contradiction (ship vs state.md); write it in CLAUDE.md                                                   | S           | autonomy rules must be unambiguous                 |
| 5   | review-pr skill with fixed template, parallel security + migration reviewers, findings posted on PR, 3-round cap               | M           | genuine independence                               |
| 6   | planner agent + plan-epic skill; GitHub milestones per roadmap stage, issues per PR slice                                      | M           | backlog is a flat list; Stage 1 is large           |
| 7   | Set model/tools on all agents; SubagentStop VERDICT check; faster Stop hook (related tests, skip docs)                         | S           | cost/latency, reliability                          |
| 8   | product-qa agent + qa-persona skill + enable Playwright MCP; nightly staging run                                               | M           | product for 84-year-olds/buyers, no UX check today |
| 9   | Per-worktree DB/ports for integration + e2e                                                                                    | M           | prerequisite for safe parallel work                |
| 10  | add-job, add-provider-adapter, write-adr skills                                                                                | M           | Stage 1 seams + Stage 2 vendors                    |
| 11  | prompt-change-with-evals skill + eval harness                                                                                  | L (Stage 3) | LLM quality regressions are silent                 |
| 12  | weekly-status as scheduled routine/GH Action (gate metrics, AWS cost, decisions)                                               | M           | founder visibility with little time                |
| 13  | Fix CLAUDE.md drift (apps/api says Prisma 6; Auth0 mentions gone?); docs-writer pass per epic                                  | S           | stale instructions mislead future sessions         |
