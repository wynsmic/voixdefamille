# Backlog

Ordered by priority. Claude: prefer picking from here; add items when you knowingly defer work.

## P0 — before real users

- [ ] Rotate the leaked TLS key and decide on history purge (docs/runbook.md §0).
- [ ] Verify the SES domain, leave the SES sandbox, and test the magic-link sign-in on staging
      (an e2e journey reading the link needs a test inbox, e.g. SES receipt rule → S3).
- [ ] Move the refresh token to an `HttpOnly` cookie once web and API share a domain (ADR 0005).
- [ ] Recordings/transcripts are personal data: retention policy, deletion flow (project deletion is
      refused when recorded sessions or an order exist), DPIA/RGPD notes.

## P1 — product path (Memori v3: phone interviews)

- [ ] Telephony bridge (SIP trunk + LiveKit) and per-speaker recording to S3 (see research notes).
- [ ] Post-call pipeline: transcription, chapter drafting (Claude via Bedrock EU), SMS validation.

## P2 — quality and scale

- [ ] Shared wire types package (`packages/contracts`) consumed by API and web instead of duplicated types.
- [ ] Web: `strict: true`, remove `any` in thunks, typed API client, unify FR/EN copy.
- [ ] Prisma: remove the unused `Ride` model (expand/contract); add `onDelete` rules; tune the `pg`
      pool size for Fargate + RDS t4g.micro (adapter defaults differ from Prisma 6).
- [ ] `AuthProvider.provider` is hard-coded `'google'` for legacy rows: migrate to the real issuer.
- [ ] Smaller API image (fresh `npm ci --omit=dev` stage; ~880 MB after Prisma 7).
- [ ] Web rollback: keep previous builds in S3 to roll back the SPA together with the API.
- [ ] Custom domain + ACM certificates (currently CloudFront default domains).
- [ ] Coverage thresholds in CI once the legacy web code has tests.
