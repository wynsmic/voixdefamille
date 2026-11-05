---
name: deploy
description: How Memori reaches staging and production (GitHub Actions + AWS CDK, OIDC), how to verify a deploy and how to roll back. Use after a merge, when asked to release to production, or when a deploy fails.
---

# Deploy and roll back

Pipelines (`.github/workflows`):

- `ci.yml` — every PR and push to `main`: verify, integration (+ drift), e2e local, infra tests, image build.
- `deploy-staging.yml` — after `CI` succeeds on `main`: push image `memori-api:<sha>` to ECR →
  run migrations (one-off ECS task, new image) → `cdk deploy MemoriStaging -c imageTag=<sha>` (ECS
  circuit breaker rolls back automatically if tasks fail health checks) → build & publish the web app →
  **full e2e against staging** → on failure, automatic redeploy of the previous image tag.
- `deploy-prod.yml` — manual `workflow_dispatch` with `image_tag` (must be a sha that passed staging) →
  waits for **human approval** (GitHub environment `production`) → migrations → cdk deploy → web →
  `@smoke` e2e → automatic rollback to the previous tag on failure.

Verify a deploy:

1. `gh run watch <run-id>`; on failure `gh run view <run-id> --log-failed`.
2. `aws cloudformation describe-stacks --stack-name MemoriStaging --query "Stacks[0].Outputs"` for URLs.
3. `curl -sf <ApiUrl>/hb/ready` → `{"status":"ok","db":"up","version":"<sha>"}`; the version must match.
4. Run the `monitor` skill: no alarm, no new error signature in the last 15 minutes.

Release to production (only when the user asks):

1. Pick the sha currently on staging (`/hb/ready` version) and check its staging run was green.
2. Write release notes: `git log <prod-version>..<sha> --oneline`, migrations, risks, rollback tag.
3. Ask the user to confirm, then `gh workflow run deploy-prod.yml -f image_tag=<sha>`; tell the user an
   approval is pending in GitHub; watch the run; verify like above on `MemoriProd`.

Roll back: `gh workflow run deploy-prod.yml -f image_tag=<previous-sha>` (same for staging).
Migrations are not reverted: if a migration itself is the problem, write a forward fix.

Never: `cdk deploy` from a laptop, `aws ecs update-service`, console changes. Infra drift is a bug.
