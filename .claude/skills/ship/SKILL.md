---
name: ship
description: End-to-end delivery loop for any feature, fix or refactor in Memori — branch, plan, test-first implementation, full verification, self-review, PR, CI, staging verification. Use whenever asked to implement or fix something.
---

# Ship a change

Follow every step; report briefly after each milestone. Stop and ask only for product decisions,
for production releases, or when a step needs a permission you do not have.

1. **Understand.** Read the request, the relevant `CLAUDE.md` files and `docs/backlog.md`. If the change
   touches the database, also follow the `db-migration` skill; new API behavior, the `add-api-endpoint` skill.
2. **Branch.** `git fetch && git switch -c <feat|fix|chore>/<short-slug> origin/main`.
3. **Plan.** List the files to change and the tests that will prove it. For anything larger than ~1 day,
   split into PRs that each ship value and stay green.
4. **Test first.** Write the failing test(s) at the right level (use the `test-engineer` subagent for
   non-trivial suites). Run them and see them fail for the right reason.
5. **Implement** the smallest change that makes them pass, respecting the architecture rules.
6. **Verify locally:** `npm run verify:full` (format, lint, typecheck, unit, integration, e2e).
   Fix until green. Never skip or weaken a test to get green.
7. **Self-review.** Run the `code-reviewer` subagent. Fix every BLOCKER and MAJOR, re-run step 6,
   repeat until APPROVE.
8. **Commit** with conventional messages; **push** `git push -u origin <branch>`;
   **open the PR** with `gh pr create` — body: what / why / how tested (commands + results) /
   migrations & rollout notes / screenshots for UI.
9. **CI.** `gh pr checks --watch`. Fix failures on the branch. Address the automated Claude review
   comments (fix or reply with reasoning).
10. **Merge** only when the user asked you to (`gh pr merge --squash`); otherwise report the PR link and stop.
11. **After merge:** hand over to the `release-manager` subagent (or follow the `deploy` skill):
    watch `Deploy staging`, confirm staging e2e and `/hb/ready`, run the `monitor` skill for staging.
12. **Report:** PR link, what changed, test evidence, staging status, follow-ups added to `docs/backlog.md`.
