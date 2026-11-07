# Backlog

Ordered by priority. Claude: prefer picking from here; add items when you knowingly defer work.

## P0 — foundations from the council review (ADR 0006), before any telephony code

- [ ] Data model reset while tables are empty: UUIDv7, CallAttempt, multiple recordings/transcripts
      per session, chapter revisions, order lines, Account/organisation id, staff roles, consent
      records, audit events, fact ledger with provenance.
- [ ] Seams: outbox + inbox, `JobQueue` port (SQS + DLQ), worker entrypoint, `/api/v1` + OpenAPI
      contract check, correlation id, feature flags.
- [ ] Edge: single CloudFront distribution, ALB behind a VPC origin, refresh token in an HttpOnly
      cookie, CSP; own domain + `/q/:id` permanent QR redirects.
- [ ] Database: pool size and timeouts, prod Multi-AZ (config says false), customer-managed KMS key;
      audio buckets raw/derived with KMS and lifecycle.
- [ ] Cost floor: one lean production until the go decision, staging scaled to zero, ARM64.

## P0 — before real users

- [ ] Rotate the leaked TLS key and decide on history purge (docs/runbook.md §0).
- [ ] Verify the SES domain, leave the SES sandbox, and test the magic-link sign-in on staging
      (an e2e journey reading the link needs a test inbox, e.g. SES receipt rule → S3).
- [ ] Recordings/transcripts are personal data: retention policy, deletion flow (project deletion is
      refused when recorded sessions or an order exist), DPIA/RGPD notes.

## P1 — product path (Memori v3: phone interviews)

- [ ] Elder-centred consent: recorded onboarding call, veto / "hors livre", family roles chosen by
      the elder, death-of-elder flow; CGV with consumer mediator; DPIA (docs/council/privacy.md).
- [ ] Human-placed calls: API-driven SIP carrier + LiveKit Cloud EU, "Call" button for the
      interviewer, dual recording verified, inbound memory line with PIN (docs/council/voice.md).
- [ ] STT bake-off on 3 real elderly calls (Speechmatics, Gladia, Voxtral, Deepgram, Transcribe).
- [ ] Post-call pipeline: stage runs, cited fact ledger, weekly recap + micro-confirmations via
      signed links, eval harness v0 (docs/council/ai.md).
- [ ] Book: photos, story-based plan, editor tool, PDF proof flow, Typst from JSON, extra copies.

## P2 — quality and scale

- [ ] Shared wire types package (`packages/contracts`) consumed by API and web instead of duplicated types.
- [ ] Web: `strict: true`, remove `any` in thunks, typed API client, unify FR/EN copy.
- [ ] Smaller API image (fresh `npm ci --omit=dev` stage; ~880 MB after Prisma 7).
- [ ] Web rollback: keep previous builds in S3 to roll back the SPA together with the API.
- [ ] Coverage thresholds in CI once the legacy web code has tests.
