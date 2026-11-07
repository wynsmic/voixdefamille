# 0007 — Brand: Voix de Famille

Date: 2026-11-07 · Status: accepted

## Context

The working name "Memori" was reviewed by a naming council (`docs/council/naming-*.md`) for the
French launch. All members rejected it as a consumer brand: it is heard as "de mémoire" on the
phone and cannot be spelled from hearing; siblings searching for it land on InMemori (a French
funeral/post-mortem platform) — a fatal association for a gift to a living parent; it collides
with AI-infrastructure brands (Memori Labs, Memori Srl, memori.ai); and it says nothing about
voice, phone or book in an ad.

## Decision

- Public brand: **Voix de Famille**. Tagline direction: « Le livre de sa vie, raconté de sa voix. »
- "Memori" stays the internal code name (repository, packages, AWS stacks, metrics namespace).
  Every user-facing text (web, emails, SMS, letters, book, phone scripts) says Voix de Famille.
- Phone opening: « Bonjour Madame, c'est Claire, de la part de Sophie, pour votre livre — Voix de
  Famille. » The book cover carries the elder's name ("Le livre de Monique"); the brand stays small
  on the back cover.
- Backup name: **Le Fil des Voix** (all domains free; avoid class 41 conflict with the festival
  "Au Fil des Voix").

## Consequences / to do (founder)

- Buy `voixdefamille.fr` (`voixdefamille.com` was registered by a third party on 2026-11-06) and
  defensively `fildesvoix.fr`/`.com`.
- Manual INPI + TMview search (automated access was blocked), then INPI filing in classes 16, 9,
  41, 42 and 35 (350 € in 2026), ideally before the public presale; EUIPO later, claiming priority
  within 6 months.
- Name test before printing anything: 5-day Meta A/B (~150 €) and a say-then-spell test with 10
  people over 50 and 3 elders on a real phone line.
- Then: `MAIL_FROM=no-reply@voixdefamille.fr`, SES domain verification, custom domain on the single
  CloudFront distribution, `/q/:id` permanent QR redirects (ADR 0006).
