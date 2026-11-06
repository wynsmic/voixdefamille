# Backlog

Ordered by priority. Claude: prefer picking from here; add items when you knowingly defer work.

## P0 — before real users

- [ ] Rotate the leaked TLS key and decide on history purge (docs/runbook.md §0).
- [ ] Restore Auth0 (tenant blocked) and verify the real login flow on staging (e2e with a test Auth0 user).
- [ ] Recordings/transcripts are personal data: retention policy, deletion flow (project deletion is
      refused when calls exist), DPIA/RGPD notes.

## P1 — product path (Memori v3: phone interviews)

- [ ] Telephony bridge (SIP trunk + LiveKit) and per-speaker recording to S3 (see research notes).
- [ ] Post-call pipeline: transcription, chapter drafting (Claude via Bedrock EU), SMS validation.
- [ ] `/calls/make-call` and socket events `join-call` / `transcription` are used by the web app but not
      implemented by the API (legacy of the WebRTC prototype): implement or remove from the client.

## P2 — quality and scale

- [ ] Socket.io Redis adapter (ElastiCache) so the API can run more than one task.
- [ ] Shared wire types package (`packages/contracts`) consumed by API and web instead of duplicated types.
- [ ] Web: `strict: true`, remove `any` in thunks, typed API client, unify FR/EN copy.
- [ ] Prisma: remove the unused `Ride` model (expand/contract); add `onDelete` rules; tune the `pg`
      pool size for Fargate + RDS t4g.micro (adapter defaults differ from Prisma 6).
- [ ] `AuthProvider.provider` is hard-coded `'google'` for legacy rows: migrate to the real issuer.
- [ ] Smaller API image (fresh `npm ci --omit=dev` stage; ~880 MB after Prisma 7).
- [ ] Web rollback: keep previous builds in S3 to roll back the SPA together with the API.
- [ ] Custom domain + ACM certificates (currently CloudFront default domains).
- [ ] Coverage thresholds in CI once the legacy web code has tests.
