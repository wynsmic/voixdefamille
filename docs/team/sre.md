# SRE / DevOps / Security plan — Voix de Famille (2026-11-07)

Scope read: infra/lib/{app-stack,shared-stack,config}.ts, infra/bin/memori.ts, infra/cdk.json,
.github/workflows/_, .github/dependabot.yml, scripts/deploy/_, docs/runbook.md,
.claude/skills/{deploy,monitor,incident}, .claude/agents/{ops-monitor,release-manager}.md,
.claude/settings.json (aws rules), apps/api bootstrap/logger/Dockerfile.

Prices: eu-west-3 list prices, rounded, USD≈EUR. Items marked (verify) must be checked before relying on them.

---

## 0. Findings in the current setup (things to fix, ranked)

| #   | Finding                                                                                                                                    | Why it matters                                                                                                                                        | Fix                                                                                                                                                                                                                  | Size    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| F1  | ALB ingress = CloudFront _origin-facing prefix list_, no secret header                                                                     | Any CloudFront distribution (anyone's account) can reach the ALB → bypasses future WAF / rate limits on our distribution                              | ADR 0006 item 3: internal ALB + **CloudFront VPC origin** (also removes 2 public IPv4 = ~7 €/mo and the prefix-list custom resource)                                                                                 | M       |
| F2  | CloudFront→ALB is `HTTP_ONLY` over the public internet                                                                                     | Cookies/PII in clear between edge and origin                                                                                                          | Solved by VPC origin (traffic stays in AWS network); optionally HTTPS listener later                                                                                                                                 | (in F1) |
| F3  | Deploy role trust `repo:wynsmic/voixdefamille:environment:*`; CDK bootstrap exec role = AdministratorAccess; `staging` env has no reviewer | Any branch whose workflow declares `environment: staging` gets admin-equivalent AWS                                                                   | GitHub env **deployment branch policy = `main` only** on `staging` and `production` (founder, S). Later: bootstrap with a custom `--cloudformation-execution-policies` (M)                                           | S       |
| F4  | Ops role trust `repo:…:*` (any ref, incl. PR branches)                                                                                     | PR branch can read logs/metrics                                                                                                                       | Restrict sub to `repo:wynsmic/voixdefamille:ref:refs/heads/main` (scheduled runs use main)                                                                                                                           | S       |
| F5  | RDS storage encrypted with **AWS-managed key**; KMS key cannot be changed in place                                                         | ADR 0006 wants CMK; switching later = snapshot/restore migration with downtime                                                                        | Put CMK in CDK **before the first prod deploy**                                                                                                                                                                      | S       |
| F6  | Fixed `secretName`s (`memori/<env>/auth-jwt-secret`, `…/auth-test-public-key`)                                                             | Destroy/recreate (ephemeral staging) fails: name stays "scheduled for deletion" 7–30 days                                                             | Unnamed secrets for staging; test issuer **public** key passed as a plain env var / GitHub variable (it is not secret)                                                                                               | S       |
| F7  | `ops-watch` cron every 30 min                                                                                                              | ~1 440 billed Actions minutes/month alone; private repo on GitHub Free = 2 000 min/month **for everything** (CI ≈15–20 min per push + Claude reviews) | Cron every 3 h (+ daily report), immediacy from CloudWatch alarms + Route 53 health checks; later SNS→Lambda→`repository_dispatch` (M). Founder: set Actions spending limit; consider GitHub Pro (4 $/mo, 3 000 min) | S       |
| F8  | No CloudTrail trail in CDK (only 90-day event history)                                                                                     | No durable audit trail of what CI / AI / humans did                                                                                                   | Account trail (management events, first copy free) → S3 (SSE, 1-year lifecycle, log file validation) in SharedStack                                                                                                  | S       |
| F9  | RDS `postgresql` logs exported to CloudWatch; ops role can read all logs                                                                   | Postgres errors print values (`Key (email)=(x@y) already exists`) → PII readable by the AI role                                                       | Keep `log_statement=none`, `log_min_error_statement=panic` via parameter group, or stop exporting; document                                                                                                          | S       |
| F10 | Prod config = t4g.small, 0.5 vCPU/1 GB x86, Container Insights on                                                                          | Above the cost floor                                                                                                                                  | See §2                                                                                                                                                                                                               | S       |
| F11 | Claude workflows use `secrets.ANTHROPIC_API_KEY`; runbook makes `Claude / review` a **required** check                                     | Missing key/quota blocks every merge                                                                                                                  | Make Claude review non-required; switch input to `claude_code_oauth_token` if the founder chooses the subscription token                                                                                             | S       |
| F12 | `npx cdk diff` is allowed for Claude but ops role lacks `cloudformation:GetTemplate` / cdk lookup role                                     | Diff will fail with memori-ops                                                                                                                        | Add `cloudformation:GetTemplate` + `ListStacks` to ops role                                                                                                                                                          | S       |
| F13 | Logger redaction covers only authorization/cookie/set-cookie                                                                               | Stripe webhook bodies, emails, phone numbers could leak through error objects                                                                         | Add redact paths (`*.email`, `*.phone`, `req.body`, `err.raw` for Stripe), a unit test asserting no email in a logged error                                                                                          | S       |

Good already: OIDC (no AWS keys), immutable ECR tags + scan on push, migrations as one-off task with the new image, circuit breaker + auto rollback, production approval gate, Claude AWS_PROFILE=memori-ops with deny rules on deploy/run-task/get-secret-value, magic-link token in URL fragment + POST body (never in access logs), helmet, sign-in rate limit with correct `trust proxy 2`.

---

## 1. Founder actions — bootstrap (batched, in order)

Total founder time ≈ 2 h 30, in three sittings. Everything else is a PR by the AI.

### Sitting A (≈60 min): DNS + mail first (everything else depends on a working mailbox)

**Recommendation: delegate the whole zone `voixdefamille.fr` to Route 53** (0.50 €/mo).
Why: (1) the landing page lives at the apex, and Squarespace DNS cannot ALIAS/ANAME the apex to
CloudFront; (2) CDK can then create ACM validation records, SES Easy-DKIM records, the CloudFront
aliases and the health checks automatically (no manual copy-paste per change, no drift);
(3) mail is not working today, so there is nothing to break. Rejected: subdomain delegation
(`app.`/`api.` → Route 53) keeps the apex unusable for the landing page and splits mail records
across two providers. Registrar stays Squarespace (only the NS change).

A1. In Squarespace Domains → voixdefamille.fr → DNS: **screenshot/export every existing record**
(especially any `google-site-verification` TXT). Turn **DNSSEC off** if enabled.
A2. Create the hosted zone (needs AWS, so do Sitting B1–B3 first if no account yet; order is B1–B3 → A2–A5):

```bash
aws route53 create-hosted-zone --name voixdefamille.fr --caller-reference vdf-$(date +%s) --profile memori-admin
aws route53 get-hosted-zone --id <ZONE_ID> --query DelegationSet.NameServers --profile memori-admin
```

    (The AI will later import this zone into CDK with `HostedZone.fromLookup`/`fromHostedZoneAttributes`;
    creating it by hand keeps NS stable across stack rebuilds.)

A3. Records to create in Route 53 **before** switching NS (founder via console or AI-provided
`change-resource-record-sets` JSON):

| Name                               | Type           | Value                                                                              | Purpose                                                             |
| ---------------------------------- | -------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| voixdefamille.fr                   | MX             | `1 smtp.google.com.`                                                               | Workspace mail (Google's current single-MX value)                   |
| voixdefamille.fr                   | TXT            | `"v=spf1 include:_spf.google.com ~all"`                                            | SPF for Workspace only (SES uses its own MAIL FROM subdomain below) |
| voixdefamille.fr                   | TXT            | existing `google-site-verification=…`                                              | keep Workspace verified (same TXT RRset as SPF)                     |
| google._domainkey.voixdefamille.fr | TXT            | value from Admin console → Apps → Gmail → Authenticate email → Generate (2048-bit) | Workspace DKIM                                                      |
| _dmarc.voixdefamille.fr            | TXT            | `"v=DMARC1; p=none; rua=mailto:dmarc@voixdefamille.fr; adkim=r; aspf=r"`           | DMARC; move to `p=quarantine` after 2–4 weeks of clean reports      |
| `<t1>._domainkey` ×3               | CNAME          | `<t>.dkim.amazonses.com`                                                           | SES Easy DKIM (CDK `EmailIdentity` creates them automatically)      |
| bounce.voixdefamille.fr            | MX             | `10 feedback-smtp.eu-west-3.amazonses.com`                                         | SES custom MAIL FROM (SPF alignment) — CDK                          |
| bounce.voixdefamille.fr            | TXT            | `"v=spf1 include:amazonses.com -all"`                                              | SPF of the SES MAIL FROM — CDK                                      |
| `_<x>.voixdefamille.fr`            | CNAME          | `_<y>.acm-validations.aws.`                                                        | ACM DNS validation (us-east-1 cert for apex + www + staging) — CDK  |
| voixdefamille.fr / www             | A+AAAA ALIAS   | CloudFront distribution                                                            | single distribution (web + `/api/v1/*`) — CDK                       |
| voixdefamille.fr                   | CAA (optional) | `0 issue "amazon.com"` + `0 issue "pki.goog"`                                      | only if CAA is wanted; must include amazon.com or ACM fails         |

    Coexistence: Google signs `d=voixdefamille.fr` with selector `google`, SES with its 3 Easy-DKIM
    selectors; both align with DMARC on DKIM. SPF does not conflict because SES bounces use
    `bounce.voixdefamille.fr`. Do NOT add `include:amazonses.com` to the apex SPF (runbook §4 says so: update it).
    Sign-in sender: `no-reply@voixdefamille.fr`, reply-to `contact@` (Workspace group/alias).

A4. Squarespace → Domains → voixdefamille.fr → Nameservers → **Use custom nameservers** → the 4 Route 53 NS.
A5. Google Admin → Gmail → Authenticate email → **Start authentication** (after propagation, ≤ 1 h–48 h);
send a test from/to an external Gmail; check headers `spf=pass dkim=pass dmarc=pass`.
Create aliases/groups: `aws@`, `alerts@`, `dmarc@`, `contact@`, `stripe@` (all to michael@).

### Sitting B (≈60 min): AWS account hygiene + bootstrap

B1. New **dedicated** AWS account, root email `aws@voixdefamille.fr` (or `michael+aws@` until A is done).
Choose the paid plan when asked or upgrade before go-live (verify: new-account free plan gives
up to 200 $ credits for 6 months; credits stay after upgrade). Region of work: eu-west-3.
B2. Root: **MFA (passkey or hardware key, + a second one)**, no root access keys, alternate contacts
(billing/ops/security = alerts@), Billing preferences → invoice currency EUR, "IAM access to
billing" on. Apply for **AWS Activate Founders** credits (verify eligibility: company + website).
B3. **IAM Identity Center: yes** (free; needs AWS Organizations, the account becomes management).
Gives short-lived `aws sso login` credentials instead of an IAM user with permanent keys. - User `michael`, MFA required; permission set `AdministratorAccess`, **session 1 h**. - Local profiles:

```ini
# ~/.aws/config
[sso-session vdf]
sso_start_url = https://<your-subdomain>.awsapps.com/start
sso_region = eu-west-3
sso_registration_scopes = sso:account:access

[profile memori-admin]          # founder only, break-glass + one-time bootstrap
sso_session = vdf
sso_account_id = <ACCOUNT_ID>
sso_role_name = AdministratorAccess
region = eu-west-3

[profile memori-ops]            # what Claude uses (AWS_PROFILE in .claude/settings.json)
role_arn = arn:aws:iam::<ACCOUNT_ID>:role/memori-ops-readonly
source_profile = memori-admin
region = eu-west-3
```

      Caveat: `memori-ops` chains from the admin SSO session; the 1-h session limits exposure. Later
      (M): a dedicated `MemoriOpsReadOnly` permission set so Claude never needs the admin session.

B4. Cost guard-rails (free):

```bash
aws budgets create-budget --account-id <ACCOUNT_ID> --profile memori-admin \
  --budget '{"BudgetName":"memori-monthly","BudgetLimit":{"Amount":"60","Unit":"USD"},"TimeUnit":"MONTHLY","BudgetType":"COST"}' \
  --notifications-with-subscribers '[
   {"Notification":{"NotificationType":"ACTUAL","ComparisonOperator":"GREATER_THAN","Threshold":50,"ThresholdType":"PERCENTAGE"},"Subscribers":[{"SubscriptionType":"EMAIL","Address":"alerts@voixdefamille.fr"}]},
   {"Notification":{"NotificationType":"ACTUAL","ComparisonOperator":"GREATER_THAN","Threshold":100,"ThresholdType":"PERCENTAGE"},"Subscribers":[{"SubscriptionType":"EMAIL","Address":"alerts@voixdefamille.fr"}]},
   {"Notification":{"NotificationType":"FORECASTED","ComparisonOperator":"GREATER_THAN","Threshold":100,"ThresholdType":"PERCENTAGE"},"Subscribers":[{"SubscriptionType":"EMAIL","Address":"alerts@voixdefamille.fr"}]}]'
```

    Console → Cost Anomaly Detection → default monitor, daily email to alerts@. (Budget is in USD: AWS bills in USD.)
    Also enable IAM Access Analyzer (free, external access findings).

B5. Bootstrap (both regions: CloudFront certificates must live in us-east-1) and the shared stack:

```bash
aws sso login --profile memori-admin
cd ~/Perso/memori/infra
npx cdk bootstrap aws://<ACCOUNT_ID>/eu-west-3 aws://<ACCOUNT_ID>/us-east-1 --profile memori-admin
npx cdk deploy MemoriShared -c account=<ACCOUNT_ID> -c githubRepo=wynsmic/voixdefamille --profile memori-admin
aws cloudformation describe-stacks --stack-name MemoriShared --query "Stacks[0].Outputs" --profile memori-admin
```

    (Run after the AI's PR that adds CMK, CloudTrail, ops-role fixes to SharedStack is merged; otherwise redeploy later via CI.)

B6. SES: nothing manual if the AI's DNS/SES PR lands (CDK `EmailIdentity` + Route 53). Then request
**SES production access** (console → Account dashboard; use case "transactional sign-in links and
order confirmations, < 1 000/month, bounces/complaints handled via SNS"). Takes ~24 h; do it early.

### Sitting C (≈30 min): GitHub + Claude

```bash
R=wynsmic/voixdefamille
gh variable set AWS_ACCOUNT_ID      -R $R -b <ACCOUNT_ID>
gh variable set AWS_DEPLOY_ROLE_ARN -R $R -b arn:aws:iam::<ACCOUNT_ID>:role/memori-github-deploy
gh variable set AWS_OPS_ROLE_ARN    -R $R -b arn:aws:iam::<ACCOUNT_ID>:role/memori-ops-readonly
gh variable set MAIL_FROM           -R $R -b no-reply@voixdefamille.fr
gh variable set ALERT_EMAIL         -R $R -b alerts@voixdefamille.fr
gh variable set DOMAIN              -R $R -b voixdefamille.fr          # used by the DNS/cert PR

# environments with deployment branch policy = main only (fixes F3)
for e in staging production; do
  gh api -X PUT repos/$R/environments/$e --input - <<'JSON'
{"deployment_branch_policy":{"protected_branches":false,"custom_branch_policies":true}}
JSON
  gh api -X POST repos/$R/environments/$e/deployment-branch-policies -f name=main
done
gh api -X PUT repos/$R/environments/production --input - <<JSON
{"reviewers":[{"type":"User","id":$(gh api users/wynsmic -q .id)}],"deployment_branch_policy":{"protected_branches":false,"custom_branch_policies":true}}
JSON
# Stripe (test keys now, live keys at launch) — per environment
gh secret set STRIPE_SECRET_KEY     --env staging    -R $R   # rk_test_… restricted key
gh secret set STRIPE_WEBHOOK_SECRET --env staging    -R $R   # whsec_…
gh secret set STRIPE_SECRET_KEY     --env production -R $R   # rk_live_… at launch
gh secret set STRIPE_WEBHOOK_SECRET --env production -R $R
```

(Better: Stripe secrets in Secrets Manager created by CDK and filled once with `aws secretsmanager put-secret-value`
by the founder — then ECS reads them directly and GitHub never holds them. AI decides in the Stripe PR.)

Branch protection: PR required, checks `CI / *` required, **not** `Claude / review` (F11), linear history, no force push.
Settings → Actions → **spending limit 0–10 $**; Settings → Code security → Dependabot alerts + security updates ON (free).

Claude GitHub app: in Claude Code at the repo root run `/install-github-app` → installs the app on
`wynsmic/voixdefamille` and stores the secret. Choose one:

- API key (`ANTHROPIC_API_KEY`): pay-per-use; set a **monthly spend limit (e.g. 50 $)** on the Console workspace. Workflows work as-is.
- Subscription token (`CLAUDE_CODE_OAUTH_TOKEN` via `claude setup-token`): no extra bill within plan limits; AI switches the workflow input.

Then: Actions → `Deploy staging` → Run workflow (or merge any PR) → first stacks are created.
Then runbook §3 (test issuer key) only if staging keeps a Secrets Manager key (F6 removes that step).

---

## 2. Environment strategy under the ~40 €/month floor

**Decision: one lean production + ephemeral staging (create → e2e → destroy) + no preview environments.**

- Prod is the only always-on stack. Releases: CI (incl. local-stack e2e, which is already strong) →
  image built once and pushed to ECR → prod deploy with migrations, smoke e2e, auto-rollback.
- Staging only when it pays: changes touching migrations, infra, auth, Stripe, email; and a pre-campaign
  rehearsal. Label `needs-staging` on the PR or `workflow_dispatch`. A `staging-reaper` scheduled
  workflow (daily) destroys MemoriStaging if older than 4 h. Cost per use ≈ 0.10 €/h (+ ~20 min to create: RDS + CloudFront).
- Preview envs: no (cost, CloudFront creation time, duplicated secrets). Local stack + Playwright covers it.
- Aurora Serverless v2 scale-to-zero was considered for staging: it is cheaper idle but differs from prod's RDS; ephemeral RDS micro is simpler.

### Cost estimate, lean prod (per month, eu-west-3)

| Item                                | Current config                                 | Lean config                                                   |
| ----------------------------------- | ---------------------------------------------- | ------------------------------------------------------------- |
| Fargate 1 task                      | 0.5 vCPU/1 GB x86 ≈ 22 €                       | **0.25 vCPU/0.5 GB ARM64 ≈ 8 €** (bump at go)                 |
| Public IPv4 (task + 2 ALB)          | 3 × 3.6 ≈ 11 €                                 | task only ≈ 3.6 € (internal ALB via VPC origin)               |
| ALB (hours + ~1 LCU)                | ≈ 19 €                                         | ≈ 19 € (internal)                                             |
| RDS PostgreSQL 16                   | t4g.small ≈ 27 € + 20 GB                       | **t4g.micro ≈ 13 € + 20 GB gp3 ≈ 2.5 €** (single-AZ until go) |
| CloudFront + S3                     | ≈ 0 (always-free 1 TB / 10 M req)              | ≈ 0                                                           |
| CloudWatch                          | Container Insights ≈ 3–6 € + logs/alarms ≈ 1 € | Insights **off** in prod; logs + ~12 alarms + dashboard ≈ 2 € |
| Route 53 zone + 2 health checks     | —                                              | ≈ 0.5 + 2 €                                                   |
| Secrets Manager (3–4) / KMS CMK (1) | ≈ 1 € / —                                      | ≈ 1.5 € / 1 €                                                 |
| ECR, CloudTrail S3, SES, SNS        | ≈ 0.5 €                                        | ≈ 0.5 €                                                       |
| **Subtotal**                        | **≈ 85 €**                                     | **≈ 54 €**                                                    |
| WAF (web ACL + 4 rules + requests)  | —                                              | + 9 € → **≈ 63 €**                                            |

Honest reading: the floor of 40 € is not reachable with ALB + RDS + Fargate; ~50–55 € is the realistic
minimum (ALB alone is 19 €). Options: (a) accept ~55 €, offset by new-account credits (up to 200 $) and
Activate credits → near 0 € out of pocket until the go decision; (b) check **CloudFront flat-rate "Free"
pricing plan** (verify CDK/CloudFormation support and limits) which bundles WAF + DDoS + Route 53 DNS
for 0 € → keeps WAF at 0; (c) fallback to hit 40 €: ECS on one t4g.small EC2 behind a CloudFront VPC
origin, no ALB (−15 €) — more ops burden, not recommended. Staging, if persistent, would add ~45 € → that is why it is ephemeral.
At the go decision: Multi-AZ (+15 €), t4g.small, 2 tasks, Compute Savings Plan.

### CDK changes (AI, one PR per line where possible)

1. `config.ts`: per env `cpu`, `memoryMiB`, `arm64`, `containerInsights`, `ephemeral`, `db.instanceClass` (prod → micro),
   `logRetentionDays` (prod 30, staging 7), `domain` (`voixdefamille.fr` / `staging.voixdefamille.fr`).
2. `app-stack.ts`: `runtimePlatform: { cpuArchitecture: ARM64 }` (+ CI `docker buildx --platform linux/arm64`, Dockerfile is node:22-slim multi-arch OK);
   internal ALB (`publicLoadBalancer: false`) + `origins.VpcOrigin.withApplicationLoadBalancer`; **single
   distribution**: `/` → S3 (OAC), `/api/v1/*` → VPC origin; remove the prefix-list custom resource and the separate ApiCdn;
   ResponseHeadersPolicy (CSP etc., §4); custom domain + certificate; staging: unnamed secrets, DESTROY everywhere, no snapshot.
3. New `EdgeStack`/`CertStack` in us-east-1 (`crossRegionReferences: true`) for the ACM cert (and the WAF web ACL, which must be in us-east-1 for CloudFront).
4. `SharedStack`: CMK (`enableKeyRotation`), CloudTrail trail + bucket, Route 53 zone import, SES `EmailIdentity` with
   `mailFromDomain: bounce.voixdefamille.fr` + configuration set → SNS for bounces/complaints, ops-role fixes (F4, F12).
5. Workflows: `release.yml` builds+scans+pushes the image after green CI on main; `deploy-prod` promotes it;
   `staging-up.yml` (label/dispatch) and `staging-reaper.yml`; prod approval kept (see decision below).
6. Founder decision: keep the manual production approval for every release (current) or allow auto-deploy to prod
   when the release has no migration and no infra diff (AI-operated, auto-rollback). Recommend: keep approval
   until the first 15 orders, revisit after.

---

## 3. Operations for a solo AI operator

### Alerting — where alerts go

- SNS topic `memori-prod-alarms` → email `alerts@voixdefamille.fr` (→ michael@, Gmail filter "important" +
  mobile push on that label). SMS via SNS in France is possible (≈0.07 €/SMS) but needs sender setup; only for P1
  (site down / checkout broken) during the campaign — optional (S).
- Same SNS → (later, M) tiny Lambda → GitHub `repository_dispatch` → `ops-watch` investigation immediately,
  fine-grained PAT in Secrets Manager. Until then: ops-watch every 3 h + `workflow_dispatch`.
- Staging alarms: none (ephemeral). Budget/anomaly → alerts@.

### Alarm set (prod)

Keep: 5xx, p95 latency, unhealthy hosts, error logs, DB CPU, DB storage. Add:

1. **Route 53 health checks** on `https://voixdefamille.fr/` and `/api/v1/hb/ready` (string match `"status":"ok"`) → alarm (external, catches CloudFront/DNS/cert issues).
2. ECS `RunningTaskCount < 1` (2 periods).
3. RDS `FreeableMemory` low, `DatabaseConnections` > 80 % of max.
4. **SES**: `Reputation.BounceRate > 5 %`, `Reputation.ComplaintRate > 0.1 %` (AWS pauses sending at 10 % / 0.5 % → nobody can sign in).
5. Log metric filters: `stripe_webhook_signature_failed`, `stripe_webhook_processing_failed`, `mail_send_failed`, `order_paid` (business heartbeat: daily digest, no page).
6. CloudFront 5xx error rate > 5 % (us-east-1 metric; alarm in us-east-1 stack).
7. Certificate expiry is automatic with ACM DNS validation; Route 53 health check covers it.

### ops-watch workflow

- Cron `17 */3 * * *` (8 runs/day ≈ 240 min/month) + daily `0 7 * * *` health report posted as a pinned issue comment
  (the founder reads one line a day). Probe only prod (staging is ephemeral).
- Keep investigate job as is (read-only role, allowedTools already tight). Add `--max-turns 25` and a concurrency group so two alerts don't spawn two investigations.

### Error tracking

- API: **CloudWatch only** (structured pino JSON, metric filter, Logs Insights — the AI already queries it with the ops role; no extra subprocessor for stories of elderly people).
- Web SPA: **Sentry free (Developer plan, EU data region `de.sentry.io`)** for front-end errors during checkout/landing — CloudWatch sees nothing of the browser. `sendDefaultPii: false`, no session replay, `beforeSend` stripping emails/query strings, release = git sha. Add to the subprocessor list. Alternative zero-vendor: `/api/v1/client-errors` endpoint logging to CloudWatch (S) — acceptable if the founder prefers no new vendor.

### Backups and restore drills

- RDS automated backups 14 days + PITR (already), deletion protection (already), `copyTagsToSnapshot`.
- Monthly manual snapshot retained 12 months (AWS Backup plan in CDK, ~0.1 €/GB-month) — protects against logical corruption noticed late.
- **Restore drill** monthly (and once before the campaign): workflow `restore-drill.yml` in environment `production`
  (approval) restores PITR to `memori-drill` (t4g.micro), runs a one-off ECS task with the API image doing
  `prisma migrate status` + row counts, records RTO/RPO in the run summary, deletes the instance. Target RPO 5 min, RTO 1 h.
- S3 (audio, later): versioning + lifecycle; audio deletion per project is a product requirement (GDPR), so no Object Lock.

### Incident runbook (extend docs/runbook.md + incident skill)

- Severity: P1 = site/checkout/sign-in down → founder emailed + AI investigates + rollback recommended within 15 min;
  P2 = degraded; P3 = bug. Founder role: approve rollback (`gh workflow run deploy-prod.yml -f image_tag=<prev>` + approval in GitHub app on phone).
- Pre-approved rollback (decision for founder): allow the AI to trigger rollback-to-previous-tag without asking during P1; approval gate still applies.
- Status communication template (email to customers who paid) — product/support side.
- Break-glass: founder `memori-admin` SSO, actions logged in CloudTrail, follow-up PR to remove drift.

### Secrets rotation

| Secret                          | Where                           | Rotation                                                                                                                                                                |
| ------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AWS deploy access               | GitHub OIDC                     | nothing to rotate                                                                                                                                                       |
| DB master password              | Secrets Manager (CDK generated) | annual / on incident: `aws secretsmanager rotate-secret` needs a Lambda with network path (NAT/endpoint ≈7 €/mo) → manual procedure instead: CDK-rotation PR at go-time |
| Session JWT secret              | Secrets Manager                 | on incident only (signs everyone out)                                                                                                                                   |
| Stripe restricted key + whsec   | Secrets Manager / GitHub env    | yearly + on incident; roll in Stripe dashboard (old key expiry window)                                                                                                  |
| Anthropic key / OAuth token     | GitHub secret                   | yearly; spend limit                                                                                                                                                     |
| E2E test key                    | GitHub staging env              | not secret on AWS side (public key)                                                                                                                                     |
| Old leaked TLS key, AWS_SSH_KEY | runbook §0                      | founder: revoke now (still open)                                                                                                                                        |

### Dependency / security scanning (CodeQL is **not free on private repos** — needs GitHub Code Security)

- Dependabot alerts + security updates ON (free) — config exists.
- CI: `npm audit --omit=dev --audit-level=high` (S), **gitleaks** secret scan on PRs (S, replaces paid push protection),
  **Semgrep CE** (`p/typescript`, `p/nodejs`, `p/secrets`) as CodeQL substitute (S), **Trivy** image scan in the image job, fail on fixable CRITICAL (S).
  ECR scan-on-push already on (basic).
- `actions/*` pinned by major; consider SHA pinning for third-party actions (claude-code-action, aws-actions) (S).

### Least privilege for the AI + audit trail

- Local: AWS_PROFILE=memori-ops (read-only), deny rules already present; add deny for `--profile memori-admin` and `aws sso login` in `.claude/settings.json`.
- CI: ops role (read-only) for ops-watch; deploy role only in `staging`/`production` environments restricted to `main`; prod gated by founder approval.
- The AI never gets: data access (no RDS Data API, no secret read, CMK key policy denies `kms:Decrypt` to the ops role), console access, IAM.
- Audit: CloudTrail (role session names show `GitHubActions` vs `botocore-session`), GitHub audit log + PR history, incident issues. Quarterly: founder reviews IAM Access Analyzer + CloudTrail for `AssumeRole` of the deploy role outside workflow runs.

---

## 4. Security baseline before money + personal data

1. **Edge**: single CloudFront distribution, VPC origin (F1/F2). WAF web ACL (us-east-1): `AWSManagedRulesAmazonIpReputationList`,
   `AWSManagedRulesCommonRuleSet` (**exclude `SizeRestrictions_BODY` on `/api/v1/webhooks/stripe`** — Stripe events exceed 8 KB),
   `AWSManagedRulesKnownBadInputsRuleSet`, rate-based rules: 100 req/5 min per IP on `/api/v1/auth/*`, 1 000 req/5 min per IP global. Count mode for 48 h, then block.
   App-level sign-in rate limit stays (defense in depth).
2. **Headers** (CloudFront ResponseHeadersPolicy for the SPA; helmet already on the API):
   `Strict-Transport-Security: max-age=31536000; includeSubDomains` (preload later),
   `Content-Security-Policy: default-src 'self'; script-src 'self' https://js.stripe.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.stripe.com; font-src 'self' data:; connect-src 'self' https://api.stripe.com https://*.ingest.de.sentry.io; frame-src https://js.stripe.com https://checkout.stripe.com; form-action 'self' https://checkout.stripe.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; upgrade-insecure-requests`
   (`'unsafe-inline'` for styles because MUI/emotion injects style tags; script-src stays strict). Ship as `Content-Security-Policy-Report-Only` one week first.
   `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), geolocation=(), microphone=(self)`, `Cross-Origin-Opener-Policy: same-origin`.
   Refresh token: `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth` (same-origin thanks to single distribution; CORS can then be removed).
3. **KMS**: one CMK per env (rotation on): RDS storage (before first prod deploy, F5), Secrets Manager, future audio buckets
   (SSE-KMS + bucket keys). Key policy: deploy/exec roles admin, ECS task role decrypt, **ops role no decrypt**. Logs stay on AWS-owned keys (no PII by design).
4. **S3**: web bucket already BlockPublicAccess + enforceSSL + OAC. Audio buckets (Stage 2): raw/derived split, BPA, enforceSSL,
   deny `PutObject` without `aws:kms`, versioning + lifecycle (noncurrent 30 d), presigned URLs ≤ 15 min, per-project prefix for deletion,
   CloudTrail data events on the raw bucket (low volume, cheap).
5. **Logging redaction** (F13, F9): extend pino `redact`; never log bodies; ban `console.log` via ESLint; test asserting no email in logs;
   no CloudFront/ALB access logs with query strings (none enabled; keep it that way or strip query strings).
6. **Stripe**: hosted Checkout (card data never touches us, PCI SAQ A); `NestFactory.create(AppModule, { rawBody: true })`,
   `stripe.webhooks.constructEvent(req.rawBody, sig, whsec, 300)`; reject + metric on failure; **idempotency by `event.id`** in the inbox table;
   respond 2xx fast, process via JobQueue; fulfil only on `checkout.session.completed` with `payment_status=paid`
   (+ `checkout.session.async_payment_succeeded`), never on the success redirect; amounts from server-side price IDs only;
   **restricted key** (`rk_`) with only Checkout Sessions/Customers/Prices write; separate test/live keys per env;
   webhook endpoint subscribed to the minimal event list; Stripe Radar default rules on; refunds by founder in Stripe dashboard.
7. **Account**: root MFA, SSO, budget, CloudTrail, Access Analyzer; GuardDuty (30-day trial, then ~3–5 €/mo) — enable at go.
8. **Old exposure** (runbook §0): revoke the leaked TLS cert, rotate AWS_SSH_KEY, archive/purge `memories-api`, retire Lightsail, delete Auth0 tenant — founder, still open.

---

## 5. Prioritised checklist (Christmas test path)

Order = dependency order. S ≤ 2 h, M ≤ 1 day, L > 1 day (AI time; founder sizes are founder time).

### Week 1 — foundations (target: prod reachable at https://voixdefamille.fr by ~15/11)

| #   | Task                                                                                                                                                                    | Who                     | Size |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- | ---- |
| 1   | AWS account, root MFA ×2, alternate contacts, EUR invoices, Activate application                                                                                        | Founder                 | S    |
| 2   | Identity Center + `memori-admin` SSO profile, budget 60 $ + anomaly detection + Access Analyzer                                                                         | Founder                 | S    |
| 3   | Export Squarespace DNS, create Route 53 zone, Workspace MX/SPF/DKIM/DMARC records, switch NS, start Gmail DKIM                                                          | Founder (AI gives JSON) | S    |
| 4   | PR: SharedStack hardening (CMK, CloudTrail, ops-role trust/permissions F4/F12, zone import, SES identity + MAIL FROM + bounce SNS)                                      | AI                      | M    |
| 5   | PR: lean config (ARM64 0.25/0.5, t4g.micro, Insights off, retention), unnamed staging secrets, test key as variable (F6)                                                | AI                      | S    |
| 6   | PR: single CloudFront + VPC origin + internal ALB + cert (us-east-1 stack) + custom domain + headers (CSP report-only)                                                  | AI                      | L    |
| 7   | `cdk bootstrap` both regions + `cdk deploy MemoriShared`; GitHub variables, environments (branch policy main, prod reviewer), branch protection, Actions spending limit | Founder                 | S    |
| 8   | `/install-github-app` + Anthropic key with spend limit (or OAuth token)                                                                                                 | Founder                 | S    |
| 9   | Request SES production access                                                                                                                                           | Founder                 | S    |
| 10  | PR: release/ephemeral staging workflows (image built once, staging-up, reaper), ops-watch cron 3 h + daily report, Claude review not required                           | AI                      | M    |
| 11  | First staging-up → green e2e → first prod deploy (founder approval)                                                                                                     | AI + Founder (approve)  | S    |

### Week 2 — before taking money

| #   | Task                                                                                                               | Who                                             | Size |
| --- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------- | ---- |
| 12  | Alarm set additions (health checks, task count, SES reputation, Stripe/mail log metrics, CloudFront 5xx)           | AI                                              | M    |
| 13  | Stripe account (company, bank, Radar), restricted keys, webhook endpoint, put secrets                              | Founder                                         | S    |
| 14  | PR: Stripe webhook (raw body, signature, idempotent inbox, async fulfilment) + metrics                             | AI                                              | M    |
| 15  | WAF (or CloudFront flat-rate Free plan after verification), count → block after 48 h                               | AI                                              | M    |
| 16  | Logging redaction extension + Postgres log params (F9/F13)                                                         | AI                                              | S    |
| 17  | CI security: npm audit, gitleaks, Semgrep CE, Trivy                                                                | AI                                              | S    |
| 18  | CSP report-only → enforce; cookie refresh token HttpOnly (ADR 0006)                                                | AI                                              | M    |
| 19  | Sentry EU free for the SPA (or client-errors endpoint)                                                             | AI (+ founder creates Sentry account if chosen) | S    |
| 20  | Runbook update: DNS/mail records, incident severities, break-glass, rotation table, pre-approved rollback decision | AI                                              | S    |

### Week 3 — before the campaign push

| #   | Task                                                                                      | Who                            | Size |
| --- | ----------------------------------------------------------------------------------------- | ------------------------------ | ---- |
| 21  | AWS Backup monthly snapshot plan + restore-drill workflow; first drill (RTO/RPO recorded) | AI (founder approves run)      | M    |
| 22  | Load sanity (k6 against staging, 20 rps landing + checkout create) to size the task       | AI                             | S    |
| 23  | DMARC → `p=quarantine` after clean reports                                                | Founder (or AI if zone in CDK) | S    |
| 24  | Close runbook §0 (leaked cert, AWS_SSH_KEY, memories-api, Lightsail, Auth0)               | Founder                        | S    |
| 25  | Game day: simulate bad deploy → alarm → ops-watch issue → rollback approval from phone    | AI + Founder                   | S    |

### At the go decision (not before)

Multi-AZ, t4g.small, 2 tasks, GuardDuty, dedicated ops permission set, SNS→Lambda→repository_dispatch, custom CDK exec policy, DB secret rotation Lambda + endpoint, Savings Plan, persistent staging if team grows.
