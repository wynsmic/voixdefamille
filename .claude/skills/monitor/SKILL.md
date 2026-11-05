---
name: monitor
description: Produce a health report for Memori staging or production — alarms, service state, error logs, latency, recent deploys. Use after every deploy, on a schedule, or when asked "is prod OK?".
---

# Health report

Use the `ops-monitor` subagent for anything beyond a quick check. Read-only access only
(profile `memori-ops`). `<Env>` = `Staging` | `Prod`, `<env>` = `staging` | `prod`.

1. Outputs: `aws cloudformation describe-stacks --stack-name Memori<Env> --query "Stacks[0].Outputs"`.
2. Liveness/readiness + version: `curl -sf <ApiUrl>/hb/ready`.
3. Alarms: `aws cloudwatch describe-alarms --alarm-name-prefix memori-<env> --query "MetricAlarms[].{n:AlarmName,s:StateValue,r:StateReason}"`.
4. Service: `aws ecs describe-services --cluster <ClusterName> --services <ServiceName> --query "services[0].{running:runningCount,desired:desiredCount,deployments:deployments[].{status:status,rollout:rolloutState,td:taskDefinition},events:events[:5].message}"`.
5. Errors, last 60 min (Logs Insights on `/memori/<env>/api`): count by `err.type`/`msg`, top 5 signatures,
   first/last seen, and the `version` field to correlate with deploys.
6. Latency and 5xx over 24 h from the ALB metrics (dashboard `memori-<env>` shows the same).

Output:

```
<ENV> — OK | DEGRADED | DOWN   (version <sha>, deployed <time>)
Alarms: …            Service: running/desired, rollout state
Errors (60 min): N — top signatures with counts
Latency p95 / 5xx (24 h): …
Actions: none | <recommended next step>
```

If not OK, continue with the `incident` skill.
