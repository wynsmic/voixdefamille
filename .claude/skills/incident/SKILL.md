---
name: incident
description: Triage playbook when staging or production is broken or degraded (alarm, failed deploy, user report). Stabilize first, then diagnose, then fix through a PR. Use as soon as the monitor skill reports DEGRADED or DOWN.
---

# Incident triage

1. **Assess impact** (5 min): which env, since when, what users cannot do. Run the `monitor` skill.
2. **Correlate with change**: was there a deploy just before? (`gh run list --workflow deploy-prod.yml`,
   `version` field in error logs vs deployed tag, ECS service events.)
3. **Stabilize**: if a recent deploy is the likely cause and the issue is user-facing, recommend an
   immediate rollback to the previous image tag (see `deploy` skill) and ask the user to confirm it.
   Stabilizing beats diagnosing.
4. **Diagnose** with the `ops-monitor` subagent: dominant error signature, code path, root cause with
   evidence. Reproduce locally as a failing test (`test-engineer`) whenever possible.
5. **Fix** via the `ship` workflow on a `fix/` branch, referencing the incident.
6. **Write up** in a GitHub issue labelled `incident`: timeline, impact, root cause, fix, what detection
   should have caught it earlier → add missing alarm/test to `docs/backlog.md` or fix it in the same PR.

Never: change AWS resources by hand, read secrets, query user data in the production database.
