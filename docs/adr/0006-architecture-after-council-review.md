# 0006 — Architecture after the council review

Date: 2026-11-07 · Status: accepted (product decisions marked _pending_ await the founder)

Eight independent reviews (`docs/council/`) challenged the MVP and its architecture against the
goal "easy to scale and evolve, no future restrictions, without building everything now".

## Where the load really is

At 10 000 active projects the web API stays under ~20 req/s. The bottlenecks, in order:
concurrent calls in the morning slots (150–250 calls, 300–500 SIP channels), AI/STT/TTS provider
quotas, human editor throughput, database connections once workers scale out, transcript write
volume — the web API last. Memori is an **asynchronous, event-driven work system with a thin web
front**, and is designed as such.

## Decisions

**Keep**: monorepo, NestJS modular monolith with hexagonal modules (new rule: modules interact only
through application facades or domain events), PostgreSQL on RDS with Prisma 7, ECS Fargate (API
and workers from one image), SES, Secrets Manager, CI/CD with OIDC, expand/contract migrations,
automatic rollback.

**Adjust now** (cheap while tables are empty and traffic is zero):

1. Data model reset: UUIDv7 (`@db.Uuid`); `CallAttempt`; several recordings per speaker and
   session; several transcripts per session tagged with engine and version; chapter revisions;
   orders with lines and several orders per project (copies, gift cards); `Account` /
   organisation id on projects and orders (B2B); staff roles (interviewer, editor); consent
   records (versioned script, recording reference); audit events; fact ledger (people, stories,
   facts with EDTF dates and segment/millisecond provenance).
2. Seams: transactional outbox + inbox (exactly-once handling of webhooks and messages),
   `JobQueue` port on SQS with dead-letter queues, worker entrypoint, ports for telephony,
   transcription, LLM (recording model and prompt version on every output), media storage,
   payment and mail; `/api/v1` with a generated OpenAPI contract checked in CI; feature flags;
   correlation id from request to job to event.
3. Edge: one CloudFront distribution (`/` → S3, `/api/v1/*` → ALB through a VPC origin, ALB no
   longer public); refresh token in an `HttpOnly; Secure; SameSite=Strict` cookie; CSP; own
   domain as soon as it is bought, with `/q/:id` permanent redirects for printed QR codes.
4. Database: explicit pool size and connection/statement timeouts; Multi-AZ in prod; customer
   managed KMS key; audio buckets split raw/derived with KMS, lifecycle and per-project deletion.
5. Cost floor: a single lean production until the go decision; staging scaled to zero between CI
   runs; ARM64 tasks.

**Change**:

- Telephony: an API-driven SIP carrier instead of the OVH "unlimited" plan (number and duration
  limits, no call-control API); **LiveKit Cloud (EU)** first, self-hosted LiveKit beyond
  ~5 000 h/month (same APIs). Recordings are made twice (LiveKit track egress + carrier copy) and a
  session completes only when both are verified.
- Calls in v1 are **placed by a human** (interviewer clicks "Call"); automated dialling only for the
  AI interviewer, from the Arcep-mandated ranges, printed on the welcome card. Scheduler = one
  EventBridge Scheduler tick per minute claiming due attempts with `SKIP LOCKED` and a concurrency
  cap per carrier — never one schedule per session.
- Speech-to-text chosen by a bake-off on real elderly phone calls (Speechmatics, Gladia, Voxtral,
  Deepgram, Transcribe) instead of defaulting to Amazon Transcribe.
- Post-call pipeline is story-centric: stage runs keyed by (inputs, prompt version, model,
  params) in Postgres, a cited fact ledger instead of a vector "life graph", weekly recap with
  micro-confirmations via signed links (no SMS replies — French sender IDs are one-way), book
  chapters drafted from accumulated stories with Claude citations, Typst fed with JSON.

**Later, on measured triggers**: RDS Proxy / read replicas (worker connections > ~100), pgvector
(cross-book search), Step Functions or a workflow engine (> ~5 stages with long human waits),
EventBridge bus (several consumers per event), self-hosted LiveKit, second carrier and LLM
provider failover, multi-region, HDS hosting (care/EHPAD channel only).

**Product (pending founder confirmation)**: human interviewer for the first 20–30 books;
elder-centred consent (recorded onboarding call, veto, family roles chosen by the elder);
single launch offer at 349 € (290 € founders) + extra copies; 30-day gift-card sales test with a
go/kill decision on 20/12/2026; AI interviewer pilot only after ~30 human-led books.

## Consequences

- The next PRs implement "adjust now" before any telephony code: data model reset, seams, edge and
  database hardening, cost floor.
- Migrations rewriting the MVP tables are allowed once more because no environment holds customer
  data yet; from the first real customer, expand/contract applies strictly.
