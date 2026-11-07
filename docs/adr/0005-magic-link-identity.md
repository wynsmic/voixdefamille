# 0005 — Identity: internal magic-link sign-in, Auth0 removed

Date: 2026-11-07 · Status: accepted

Families sign in rarely (order, follow sessions, approve chapters), often from a phone, and many
are not comfortable with passwords. The Auth0 tenant used by the prototype is blocked, and an
external IdP adds cost, a second console and a redirect dance for a single sign-in method.

## Decisions

- **Magic link by email.** `POST /auth/magic-link {email, firstname?, lastname?, redirectPath?}`
  always answers `202` (no account enumeration). The link points to
  `${WEB_APP_URL}/auth/callback#token=…`: the token sits in the URL fragment, so it never reaches
  server logs, CloudFront logs or `Referer` headers, and link scanners that `GET` the URL do not
  consume it (the web app `POST`s it).
- **Login token**: 32 random bytes, stored as a SHA-256 hash, single use (atomic conditional
  update), valid 15 minutes. First sign-in creates the user from the email (and the names given
  with the request); emails are normalised to lower case.
- **Rate limits** (database-backed, no extra infrastructure): 5 links per email per 15 minutes,
  20 per client IP per hour → `429`. The client IP comes from `X-Forwarded-For` (two trusted hops:
  CloudFront, ALB), so the ALB only accepts traffic from CloudFront's origin-facing prefix list.
- **Sessions**: short access token (HS256 JWT, 1 h, `iss`/`aud` checked, `sub` = user id) plus an
  opaque refresh token (60 days, hashed at rest) rotated on every use. Reusing a rotated refresh
  token revokes the whole session family (theft detection), except within 30 s of its rotation
  (lost response, two tabs refreshing at once). The web app serialises refreshes across tabs with
  the Web Locks API. Logout revokes the family.
- **Refresh token storage**: an `HttpOnly; Secure; SameSite=Strict` cookie scoped to
  `/api/v1/auth` (updated 2026-11-08: web and API now share one CloudFront origin, ADR 0006).
  Refresh and logout also require a custom header (`X-Vdf-Csrf: 1`). The access token stays in
  memory; a non-sensitive flag remembers that the browser signed in.
- **Email** goes through a `Mailer` port: `ses` adapter (Amazon SES, eu-west-3) in deployed
  environments, `log` adapter (in-memory outbox + log line with the link) for local dev and tests
  only, `disabled` for a deployed environment without a verified sender (staging before SES is
  set up). Deployed environments refuse `log`; production requires `ses`.
- **Test issuer kept** (RS256, non-production only) for local dev, CI and staging e2e; its
  subjects are linked through `AuthProvider(provider = 'test')`. Former Auth0 links are deleted, not
  converted, so test-key holders cannot impersonate those users.

## Consequences

- No more `AUTH0_*` configuration; new `AUTH_JWT_SECRET` (Secrets Manager), `WEB_APP_URL`,
  `MAIL_TRANSPORT`, `MAIL_FROM`.
- Operators must verify the sending domain in SES and request production access (runbook).
- Phone (SMS) sign-in can be added later behind the same token tables.
