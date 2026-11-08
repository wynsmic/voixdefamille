# Voix de Famille (code name Memori) — state on 2026-11-07

Repo: /Users/mwyns/Perso/memori (GitHub wynsmic/voixdefamille, private). Read: CLAUDE.md, docs/adr/0004–0007, docs/backlog.md, docs/runbook.md, docs/mvp-roadmap.html (v2, French), docs/council/*.md, .claude/ (settings.json, agents/, skills/), .github/workflows/.

## Done (merged on main)

- Monorepo (apps/api NestJS 11 hexagonal, apps/web Vite React MUI, e2e Playwright, infra CDK), CI (lint, unit, integration on Postgres, migration drift, e2e, image build, CDK synth), deploy workflows (staging auto with e2e + rollback, prod manual approval), Dependabot, Claude review workflow (not yet working: Claude GitHub app + ANTHROPIC_API_KEY/CLAUDE_CODE_OAUTH_TOKEN secret missing).
- Prisma 7; MVP domain model (Storyteller, Project, InterviewSession, Recording, Transcript, Chapter, GlossaryTerm, Order); sessions API; magic-link identity (Auth0 removed, SES mailer port, refresh rotation); brand "Voix de Famille" in user-facing texts.
- Council review → ADR 0006 (architecture "adjust now" list) and roadmap v2; ADR 0007 brand.
- Tests: ~52 API unit, 18 integration, 8 web, 8 infra, 5 e2e.

## Not done / blocked

- Nothing deployed: AWS account not bootstrapped (runbook §2), no GitHub variables/secrets (AWS_ACCOUNT_ID, AWS_DEPLOY_ROLE_ARN, MAIL_FROM, AUTH_TEST_PRIVATE_KEY, ALERT_EMAIL…).
- Domain voixdefamille.fr bought today via Google Workspace (DNS at Squarespace: NS nsb1-4.squarespacedns.com). Founder account michael@voixdefamille.fr. DNS currently has NO MX record and SPF "v=spf1 -all" → mailbox setup incomplete.
- Roadmap v2 Stage 1 ("Vendre et poser les fondations", gate 20/12/2026: ≥15 orders from strangers at ≥290 €, CAC ≤120 €): landing page + gift cards + Stripe, sample book; data model reset (UUIDv7, CallAttempt, multi recordings/transcripts, chapter revisions, order lines, Account/org id, staff roles, consent records, audit, fact ledger), outbox/inbox/JobQueue/worker, single CloudFront + VPC origin + HttpOnly cookie + CSP + custom domain, DB pool/timeouts, Multi-AZ, KMS, cost floor (single lean prod until go, staging scale-to-zero).
- Then Stage 2 human-placed calls (API SIP carrier + LiveKit Cloud EU, consent call, dual recording, interviewer back-office, STT bake-off), Stage 3 pipeline (stage runs, cited fact ledger, weekly recap + micro-confirmations, eval harness), Stage 4 book (photos, editor tool, PDF proof, Typst, POD), Stage 5 Fête des mères + B2B + Duo, Stage 6 AI interviewer pilot.
- Founder decisions still pending: who interviews the first books (founder vs freelance), launch price 349/290 € and Christmas gift-card sale start, legal review budget 500–800 €, carrier choice; founder to-dos: INPI/TMview search + filing, Meta name test.

## Working mode

- Claude codes alone (the founder reviews little, approves prod deploys). Claude Code with subagents, skills, hooks; GitHub PRs squash-merged when CI is green; never push to main/force-push; no local cdk deploy (infra via CI only); never prisma migrate reset; never read .env/keys.
- Founder: salaried job, side project, Brittany; budget < 2 000 € until the go decision.
