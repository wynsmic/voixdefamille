# infra — AWS CDK

Stacks (`bin/memori.ts`): `MemoriShared` (ECR, GitHub OIDC deploy role, read-only ops role),
`MemoriStaging`, `MemoriProd` (`lib/app-stack.ts`, per-env settings in `lib/config.ts`).

- Every change: `npm test --workspace infra` (assertion tests) and `npx cdk diff -c env=<env>` with the
  read-only profile if credentials are available. Paste the relevant diff in the PR.
- Never run `cdk deploy` yourself: deploys happen in GitHub Actions with OIDC (and human approval for prod).
- Do not weaken: DB deletion protection in prod, deployment circuit breaker rollback, the rule that the
  test token issuer exists only in staging, alarms. Each is covered by a test in `test/app-stack.test.ts`.
- Stateful resources (RDS, S3, ECR) need an explicit migration plan in the PR before any replacement.
- Cost matters (solo project): no NAT gateways, t4g instances, one API task until the signaling
  gateway has a Redis adapter.
