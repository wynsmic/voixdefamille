# Runbook — one-time setup and operations

Everything Claude cannot (and must not) do alone. Do these once, in order.

## 0. Security clean-up (urgent)

The old `memories-api` repository contained a **TLS private key** (`certif_key.rsa`, with
`certificate.pem`). It is removed from the monorepo tree but still exists in the git history of both
`memories-api` and this monorepo (imported history).

1. Revoke/rotate that certificate at its issuer (Cloudflare origin certificate, judging from the old
   nginx setup) — consider it compromised.
2. Done for the monorepo: the key was purged from its history before the first push to
   `wynsmic/memory` (2026-11-06). It is still in the history of the old `memories-api` repository:
   archive or purge that repository too.
3. The old workflows printed secrets in CI logs (`echo key: ${{ secrets.AWS_SSH_KEY }}`; GitHub masks
   them, but rotate `AWS_SSH_KEY` anyway) and the old Lightsail instance should be retired after the
   migration.
4. The old Auth0 tenant id and the `SupApi` audience are configuration, not secrets.

## 1. GitHub

1. Repository: `wynsmic/memory` holds the monorepo. The 2024 prototype is archived in branch
   `archive/prototype-2024` and tag `prototype-2024`.
2. Branch protection on `main`: PR required, status checks `CI / *` and `Claude / review` required,
   no force push, linear history.
3. Environments:
   - `staging`: secret `AUTH_TEST_PRIVATE_KEY` (see §3). No reviewer.
   - `production`: **required reviewer = you**. No test key.
4. Repository variables: `AWS_ACCOUNT_ID`, `AWS_DEPLOY_ROLE_ARN`, `AWS_OPS_ROLE_ARN` (outputs of
   `MemoriShared`), `AUTH0_ISSUER` (with trailing slash), `AUTH0_AUDIENCE`, `AUTH0_DOMAIN`,
   `AUTH0_CLIENT_ID`, `ALERT_EMAIL`.
5. Secret `ANTHROPIC_API_KEY` (or install the Claude GitHub app and use `CLAUDE_CODE_OAUTH_TOKEN`)
   for `.github/workflows/claude.yml` and `ops-watch.yml`.

## 2. AWS (account in eu-west-3)

```bash
npx cdk bootstrap aws://<account>/eu-west-3           # once
cd infra && npx cdk deploy MemoriShared -c account=<account> -c githubRepo=wynsmic/memory
```

Then copy its outputs to the GitHub variables above. Staging and prod stacks are created by the
deploy workflows on the first run (`Deploy staging` runs after the first green CI on `main`).

Local read-only profile for Claude (`~/.aws/config`):

```ini
[profile memori-ops]
role_arn = arn:aws:iam::<account>:role/memori-ops-readonly
source_profile = <your admin or SSO profile>
region = eu-west-3
```

## 3. E2E test issuer for staging

```bash
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out e2e.key
openssl pkey -in e2e.key -pubout -out e2e.pub
aws secretsmanager put-secret-value --secret-id memori/staging/auth-test-public-key --secret-string file://e2e.pub
gh secret set AUTH_TEST_PRIVATE_KEY --env staging < e2e.key
rm e2e.key e2e.pub
```

(The secret exists after the first staging deploy; redeploy staging once after setting it.)

## 4. Auth0

The tenant was blocked when this was written: until it is restored, local dev uses the test-token
mode. Add the staging/prod web URLs (CloudFront outputs) to the Auth0 application's allowed callback,
logout and web origins.

## 5. Data migration from the old database (if any)

Old Postgres → RDS: `pg_dump` from the old database, `pg_restore` into the staging RDS through a
temporary bastion or an ECS exec session, then `npm run db:migrate` (the new migration
`20261105000000_user_phone_optional` converts empty phones to NULL). Do it for prod only after
staging has been verified with a copy.

## Operations

- Deploys, rollbacks, monitoring, incidents: `.claude/skills/{deploy,monitor,incident}`.
- Dashboards: CloudWatch `memori-staging`, `memori-prod`. Alarms → SNS → `ALERT_EMAIL`, plus the
  `Ops watch` workflow opening `incident` issues.
