# 0004 — MVP domain model: life story projects over the phone

Date: 2026-11-06 · Status: accepted

The prototype modelled browser-to-browser calls between registered users (`Call`, `ProjectMember`
with an `INTERVIEWEE` role, word-level `Items`). The MVP (see `docs/voixdefamille-produit.html`) works
differently: a relative orders a book, Memori calls the storyteller's real phone on a weekly slot,
bridges a relative (later an AI interviewer), records one track per voice, transcribes, drafts a
chapter per session that the family approves by SMS, and finally prints a book.

## Decisions

- **Storyteller** is its own entity (name, phone): the elderly person never logs in, so they are not
  a `User`. Existing `INTERVIEWEE` members are converted by the migration.
- **Project** = one book order: tier (`BASIQUE` | `RACONTE` | `INTROSPECTION`), lifecycle status,
  weekly slot (weekday + local time, Europe/Paris), interview mode (`RELATIVE` | `AI`),
  number of planned sessions. Access rules unchanged (`ProjectAccessPolicy`, non-members → 404).
- **GlossaryTerm**: names and places given at order time; used as transcription vocabulary and to
  highlight proper nouns in chapter drafts.
- **InterviewSession** replaces `Call`: one weekly appointment (sequence, theme, scheduled time,
  status machine, LiveKit room, timings). **Recording** = one audio track per speaker in S3.
- **Transcript** belongs to a session; **TranscriptSegment** (speaker, start, end, text, confidence).
  The prototype's word-level `Items` table is dropped (not needed for the book).
- **Chapter**: draft → awaiting approval → approved / changes requested, one per session at first.
- **Order**: payment record behind a `PaymentGateway` port (Stripe adapter first, Adyen possible).
- **Identity**: internal magic-link service (ADR 0005) — Auth0 is removed.
- Removed: `Ride` (unrelated leftover), WebRTC peer-to-peer signaling gateway (replaced by LiveKit + SIP).

## Consequences

Legacy prototype tables are dropped: the new infrastructure has never been deployed, and the old
prototype database only holds test data (users and projects can be imported with the runbook
procedure). From the first production deploy on, migrations follow expand/contract again.
