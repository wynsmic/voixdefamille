# Memori — privacy, security & compliance review (council, 2026-11-07)

Reviewer role: privacy / security / compliance lead. Scope: GDPR + loi Informatique et Libertés (LIL), CNIL guidance, AI Act, French telecom law (Arcep numbering, démarchage, recording), consumer law, health data / HDS, vulnerable people, voice, third parties, death, LLM, subprocessors, retention, and a security review of the repo as it stands (`~/Perso/memori`, read-only).

Not legal advice. Points marked **[verify]** need a lawyer or the regulator to confirm before launch.

---

## 0. Bottom line

Nothing makes Memori illegal. The real risk is in the plan's **framing**: the buying child is treated as "the customer who consents", and the elder as "a phone number". In law the elder is the main **data subject**, the **author** of the content and the only person who can agree to be recorded. Their talk will often include special-category data (health, religion, politics, sex life, other people's secrets). Build the product around that and the rest is routine hygiene a solo founder can handle for under 2 k€. Ignore it, and a single complaint from an aunt or sibling to the CNIL could end the project.

---

## 1. Showstoppers / must-do before first customer / later

### 1.1 Showstoppers (fix in the design before the first real call)

| #   | Issue                                                  | Why it blocks                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Concrete measure                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| --- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1  | **The elder's own consent, not the buyer's**           | GDPR art. 6/9. The buyer cannot consent for an adult parent. Life stories reliably contain art. 9 data (health, religious or political beliefs, sex life), so the legal basis has to be **explicit consent of the elder** (art. 9(2)(a)). A contract with the child (6(1)(b)) does not cover the elder, who is not a party to it.                                                                                                                                                                                                                                                                                                  | Consent flow by phone (section 2.2): recorded, versioned script, separate from the story audio, with a `ConsentRecord` table. No consent means no recording and an automatic refund path.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| S2  | **Capacity / cognitive impairment**                    | Consent from someone who cannot understand is invalid. The family is exactly the party with an interest in saying "she's fine".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | A short teach-back check in the consent call ("Who will read the book?"). If the elder cannot answer: pause the project, a human calls back, and the project goes ahead only with the legal representative (tutelle, curatelle, habilitation familiale) **plus** the elder's assent. Log the outcome.                                                                                                                                                                                                                                                                                                                                                                         |
| S3  | **Recording announcement for every party, every call** | Code pénal art. 226-1: recording private words without consent is a criminal offence. In v1 bridge mode the relative is recorded too.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | A fixed TTS prompt at the start of each leg ("Cet appel est enregistré pour le livre de X, dites stop à tout moment"). The bridge starts only after both legs have heard it. Store the prompt version on `InterviewSession`.                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| S4  | **Outbound caller ID / Arcep automated-call rules**    | Arcep decision 2022-1583 (in force since 1/1/2023): calls placed by an **automated calling system** may not show 06/07 or most 01–05 numbers. They must use NPV numbers (0162, 0163, 0270, 0271, 0377, 0378, 0424, 0425, 0568, 0569, 0948, 0949). A scheduler that dials the elder with no explicit human command per call **is** an automate (progressive/predictive logic). The only carve-out is a call launched individually, on an explicit human command, with no parallel calling. Number authentication (MAN, since Oct 2024) also means a spoofed relative's mobile number would be blocked or shown as "99 99 99 99 99". | **v1 (relative interviews):** the relative presses "Appeler maman maintenant" in the PWA. That is one human command per call, so it falls outside the automate scope **[verify with Arcep/OVH]**. Use a normal OVH geographic number (02 for Brittany) assigned to Memori. **v2 (AI, scheduled):** treat it as an automate and get an NPV number. Problem: NPV prefixes are publicly advertised as "the démarchage numbers", and elders are told not to answer them. So print the exact number on the magnet card ("Mel vous appelle depuis le 02 xx xx xx xx"), keep **inbound-first** as the fallback (the elder calls the free number), and test pick-up rates in Stage 4. |

### 1.2 Must-do before the first paying customer (Stage 1–2)

Legal / paper (about 2–4 days of work, mostly templates):

1. **DPIA (AIPD).** Required in practice: it meets at least 3 EDPB/CNIL criteria (sensitive data, vulnerable people, innovative tech/AI, large-scale audio). Use the CNIL PIA tool. Write it once and update it at the v2 AI stage.
2. **Record of processing (art. 30).** The <250-employee exemption does not apply because special-category data is processed regularly.
3. **Two-layer privacy notice for the elder:** (a) a plain-French letter in the welcome kit, large type, sent **before** call 1; (b) a 60-second oral version at the start of call 1. Separate notice for buyers and family on the web.
4. **CGV:** covering the gift purchase (buyer = consumer, elder = beneficiary), who owns what (section 2.6), refunds if the elder refuses or dies, AI-assisted drafting disclosed, and family members not distributing content without the elder's agreement.
5. **Withdrawal right (droit de rétractation).** The contract is mostly a **service** (interviews), and a personalised book comes at the end. The L221-28 3° "personalised goods" exception only covers the physical book. For the service, take an express request to start within the 14 days (checkout checkbox, L221-25), then a pro-rata refund if the buyer withdraws. Exceptions are read narrowly.
6. **Consumer mediator (médiateur de la consommation)** designated and shown on the site (L612-1). Required before any B2C sale and often forgotten. Costs about 50–150 €/year.
7. **DPAs with every subprocessor** (section 3.4). The **printer** and any **freelance editor** are the dangerous ones because they see the whole book.
8. **Démarchage (opt-in regime since 11 Aug 2026, law 2025-594 art. 13, new L223-1; Bloctel closed).** Calls that carry out an ongoing contract are excluded. Rule: **never sell anything on a call to the elder** (no upsell of tiers, extra copies or archive). That also avoids abuse of weakness (L121-8 Code conso) and AI Act art. 5(1)(b). Upsell goes to the buyer, by email only.

Product / tech (about 1–2 weeks of Claude Code work): 9. **Custom domain now** (memori.fr or similar, about 10 €/year). It unblocks the HttpOnly refresh cookie, TLS to the ALB and an SES sending domain (section 3). 10. **TLS CloudFront → ALB, and close the CloudFront bypass** (section 3.1, items A1 and A2). 11. **Hardened audio bucket** when telephony lands (section 3.2). 12. **App-level access audit trail** (`AccessEvent`), so you can show the elder or family who listened to or read what. 13. **Private segments:** the elder can say "ça, ne le mettez pas dans le livre" / "ne le dites pas à ma fille". Add a segment or chapter visibility flag (PRIVATE, EDITOR_ONLY, FAMILY, BOOK). Private content is never shown to family, never printed, and deleted at project close. 14. **Retention jobs** that actually delete things (section 2.7), plus a deletion runbook that covers backups. 15. **Breach runbook:** 72 h CNIL notification (art. 33), a breach register, and a template letter to elders (by post, not email). 16. **Inbound caller verification.** Caller ID can be spoofed, so an inbound call "from grandma's number" must never play back past content or summaries. Recaps happen only on outbound calls to the registered number. 17. **Telephony anti-fraud:** at the OVH trunk, block international and premium destinations and set a spending cap. Restrict the LiveKit SIP port to OVH IP ranges and keep SIP signalling off the public internet otherwise (toll fraud is the most common way a hobby PBX gets hit).

### 1.3 Later (Stage 5 / scale / B2B)

- **HDS hosting:** only needed for B2B **médico-social or care** channels (EHPAD, SSIAD/SAAD, palliative care), where stories are collected "à l'occasion d'activités de prévention, diagnostic, soins ou suivi social et médico-social" (CSP L1111-8). Not needed for B2C family biographies, where health mentions are incidental and the purpose is not health **[verify]**. Cheap insurance: AWS holds HDS certification for its French regions, so stay on HDS-scoped AWS services in eu-west-3 and the move is a contract change, not a migration.
- External **pen test** (about 3–5 k€) before the first B2B contract or 1 000 projects. Until then: OWASP ZAP baseline in CI, plus a Claude security review per PR, plus a dependency audit.
- **DPO:** required once special-category data is processed "on a large scale" as a core activity. Not at 10 or 100 projects. Name a privacy contact now (privacy@).
- **Per-project encryption keys (crypto-shredding)** so "delete project" also covers backups, the AI provider's caches and logs.
- SOC 2 / ISO 27001-lite only if B2B buyers (retirement funds) ask for it.
- Post-mortem trusted third party (art. 85 LIL directives) integration, if useful.

---

## 2. Consent & rights design

### 2.1 Roles

- **Memori = controller** for everything: elder's audio, transcripts, life graph, chapters; buyer and family accounts; third parties mentioned. The family's "household exemption" does **not** cover Memori.
- **Buyer (child)** = customer, controller of nothing, and data subject for their own account. The buyer **cannot** waive or exercise the elder's rights. That needs an explicit mandate from the elder or a legal protection measure.
- **Elder** = data subject, the person whose consent matters, and **author** of the oral work (CPI L112-2: oral works are protected). Holds ownership and moral rights in their words.
- **Family members** = recipients that the elder has authorised, **chosen by the elder**, not by the buyer.
- **Processors:** AWS (hosting, SES, Transcribe, Bedrock, End User Messaging), OVH (SIP trunk), printer, freelance editors, postal kit mailer. **Stripe** is a processor for payment processing and an independent controller for its own AML/fraud duties.

### 2.2 Elder's consent flow by phone (no web)

1. **Before any call:** the welcome letter (from Memori, not only from the child) explains in plain words what is recorded, who reads it, the use of AI, how to stop, how long things are kept, and the free number. It is the art. 13 notice.
2. **Call 0 / start of call 1, "consent call", recorded on its own track, kept as proof:**
   - Identity: "Vous êtes bien Madame X ?"
   - Purpose, recipients (the named relatives), AI (in v2), retention, rights.
   - Specific "oui" to each of: (a) recording; (b) use of what is said to write a book read by [names]; (c) personal subjects like health or beliefs may come up and may appear in the book only if she agrees; (d) in v2, talking with an AI interviewer.
   - Teach-back: "Qui va lire le livre ?" If the answer fails, see S2.
   - Recorded oral consent is valid if it is provable. EDPB guidelines 05/2020 accept a recorded statement as explicit consent.
3. **Each call:** a short reminder plus "on continue ?"
4. **Chapter approval:** the plan has the **family** approving by SMS. The elder must keep a veto: read the chapter summary back at the start of the next call ("La semaine dernière vous m'avez parlé de... on garde tout ?"). Alternatively, the family approves for wording and the elder for content.
5. **Store:** `ConsentRecord {storytellerId, scopeItems[], scriptVersion, method: PHONE_RECORDED|LETTER|REPRESENTATIVE, recordingKey, capacityCheck: PASSED|FAILED|N/A, representativeId?, givenAt, withdrawnAt}`.

### 2.3 Withdrawal

- Any way the elder says it counts: "stop" on a call, a call to the free number, a letter, or telling the relative, who must pass it on (CGV obligation).
- Effects: future calls cancelled; elder's choice between (a) keep what exists for the book, or (b) delete everything, including the private-segment purge. Withdrawal does not make past processing unlawful. Refund policy for the buyer is in the CGV.
- Granular: "forget what I said about my brother" leads to an editor redacting the segment and the transcript, and `visibility=PRIVATE` until purge.

### 2.4 Access and other rights requests (DSAR)

- Elder by phone: verify by **callback to the registered number** plus 1–2 questions taken from the order data. Deliver by post: printed transcript, or a USB key / private link sent to a person the elder names. One month deadline (art. 12).
- Buyer and family: a self-serve export in the web app (JSON + audio zip), access-logged.
- `DataSubjectRequest` table with deadline tracking.

### 2.5 Family roles (replace OWNER/MEMBER/VIEWER semantics)

- `PAYER` (billing, order management; **no content access by default**)
- `CURATOR` (approves chapters, corrects names)
- `READER` (reads approved chapters, listens to clips)
- The elder sets who is curator or reader during the consent call, and can change it at any time by phone. The payer gets content access only if the elder names them, which will usually happen, but it must be the elder's choice. This protects against the hard cases: estranged siblings, a carer with a conflict of interest, secrets the elder doesn't want shared.

### 2.6 Death of the elder, ownership, inheritance

- GDPR stops applying at death. **LIL art. 85** applies: the person can leave directives (general ones with a CNIL-certified trusted third party, or specific ones with the controller). Without directives, heirs can act only to settle the estate or to close or update accounts.
- **Ownership:** the elder owns the copyright in the story (oral work), and the book text is written from it. AI output alone has no author, and the human editor assigns their rights to Memori, which licenses them on. Memori takes a **non-exclusive licence** limited to producing the book and clips. After death, copyright passes to the **heirs** (as a group: indivision) and moral rights pass on too.
- **Product measure:** in the consent call, ask "Si vous ne pouvez plus continuer, qui décide du livre ?" and record a `postMortemContact`. This is a _specific directive_ under art. 85 and avoids sibling disputes.
- **Death mid-project:** pause on notification (`deathNotifiedAt`). The post-mortem contact (or the heirs, by default) chooses between: produce the book from existing sessions (partial book, price adjusted per CGV), or delete everything. Private segments are deleted regardless. Keep the recordings for 12 months while the decision is made, then apply the choice.
- Audio is the most precious asset after death. Offer an archive download for the post-mortem contact and do not rely on Memori hosting forever.

### 2.7 Retention schedule (implement as scheduled jobs)

| Data                                   | Retention                                                                                                             |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Raw call tracks (both voices)          | Until book delivered + 6 months (corrections window), then deleted                                                    |
| Denoised QR clips (elder's voice only) | As long as promised in the CGV (e.g. 10 years), or archive download handed over at delivery and hosting then optional |
| Transcripts, life graph, embeddings    | Delivered + 12 months, unless an archive option is bought                                                             |
| Private segments                       | Purged at project close (or immediately on request)                                                                   |
| Consent recordings                     | Life of the data + 5 years (civil limitation period, proof)                                                           |
| Invoices / orders                      | 10 years (Code de commerce L123-22)                                                                                   |
| Accounts with no project               | 3 years of inactivity, then deletion after an email notice                                                            |
| App logs (no content)                  | 90 days (prod config already does this)                                                                               |
| RDS backups                            | 14 days, so deletion reaches backups within 14 days; say this in the notice                                           |
| Login tokens / refresh sessions        | Purge 30 days after expiry                                                                                            |

### 2.8 Third parties mentioned in stories

- Memori processes their data as controller. Art. 14 information is "impossible / disproportionate" (14(5)(b)), and that exemption needs documenting in the DPIA plus safeguards:
  - The LLM pipeline **flags sensitive third-party statements** (health, crimes, sexuality, accusations about living people) for the curator and editor: "Do you want to keep this?"
  - Private-circulation book; the CGV forbids public distribution without checking (Code civil art. 9 privacy, defamation).
  - Takedown address for people named.
  - Glossary terms (names) are personal data: delete them with the project.

### 2.9 Health data and voice

- **Health data:** incidental mentions ("my hip operation in 1992") are special-category data under GDPR art. 9 once they reveal health status. The art. 9(2)(a) explicit consent above covers them. **HDS:** not required in B2C (see 1.3).
- **Voice ≠ biometric data by default.** Art. 4(14) requires "specific technical processing allowing unique identification". Recording, transcription and channel-based diarisation (one track per speaker, which Memori already does) are not biometric. Recommendations:
  - **Never** use speaker identification or voiceprints. Use Transcribe channel identification, not speaker enrolment.
  - **Never clone the elder's voice** (for example to "narrate" the book) without a separate explicit consent. It would also be a deepfake under AI Act art. 50(4), and a very bad idea after death without heir consent.
  - No emotion inference from the voice. It would be inferred health or psychological data, and it is creepy.

### 2.10 LLM processing (Bedrock)

- Use the **EU geographic inference profile** (traffic stays in EU regions) or single-region eu-west-3 where the model is available. Document which one in the DPIA.
- Bedrock does not use prompts or outputs to train models or share them with the model provider. Abuse detection is automated without human access. Keep **model-invocation logging off**, or send it to an encrypted bucket with a short lifecycle.
- Send pseudonymised context where cheap (drop phone and address). Names are needed for the book, so full anonymisation is unrealistic.

---

## 3. Security architecture review

### 3.1 What exists — findings

| ID  | Finding (from repo)                                                                                                                                                                                                                                                                                                                   | Severity    | Fix                                                                                                                                                                                                                                                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | `infra/lib/app-stack.ts:207`: CloudFront→ALB origin is `OriginProtocolPolicy.HTTP_ONLY`. Bearer tokens, magic-link POSTs and all personal data cross the public internet in clear between CloudFront and the ALB.                                                                                                                     | **High**    | Custom domain, ACM certificate on the ALB, `HTTPS_ONLY` origin. Better still: **CloudFront VPC origins** (ALB in private subnets, no public ALB at all, no extra cost).                                                                                                                                                 |
| A2  | ALB restricted to the CloudFront managed prefix list only. That list covers **every** CloudFront distribution, so anyone can create their own distribution pointing at your ALB. That bypasses future WAF rules and lets attackers set `X-Forwarded-For`, which **breaks the per-IP magic-link rate limit** (ADR 0005 trusts 2 hops). | **High**    | Secret origin header (CloudFront custom header, checked in an ALB listener rule, value in Secrets Manager and rotated), or VPC origins as above.                                                                                                                                                                        |
| A3  | Refresh token (60 days) in `localStorage`. Any XSS means a 60-day account takeover over very sensitive content. The SPA bucket sends no CSP: `helmet()` only covers the API responses.                                                                                                                                                | Medium-High | Custom domain, then `HttpOnly; Secure; SameSite=Lax` cookie on the same site (already planned in ADR 0005, so do it before launch). Add a CloudFront **response headers policy** on the web distribution: strict CSP (no inline scripts), HSTS, frame-ancestors none, Referrer-Policy. Shorten to 30 days of idle time. |
| A4  | The email inbox is the only factor protecting a lifetime of confidences.                                                                                                                                                                                                                                                              | Medium      | Step-up re-authentication (fresh magic link < 10 min) for export, delete, role changes and new-device first access to audio. Notify the payer and curator by email on new sign-in.                                                                                                                                      |
| A5  | Logging: pino redacts the auth and cookie headers only. `pino-http` logs the full URL, so any PII in the path or query (email, phone, search) lands in CloudWatch. Prisma or validation errors can serialise payloads such as transcript text.                                                                                        | Medium      | Ban PII in URLs (lint rule or review checklist). Add redact paths for `req.query`, `err.meta`, `*.text`, `*.content`, `*.phone`, `*.email`. Workers must never log prompts or completions. Add a test that greps logs during e2e for sentinel PII.                                                                      |
| A6  | `config.ts` prod `multiAz: false`, but the brief says Multi-AZ prod. Backups 14 days, deletion protection on, storage encrypted with the AWS-managed key.                                                                                                                                                                             | Low         | Fine for the MVP. Make the brief match the code. Move to a **customer-managed KMS key** for RDS when you next recreate (it cannot be changed in place; snapshot-restore later is painful, so cheaper to do now while the DB is empty).                                                                                  |
| A7  | Fargate tasks in public subnets with public IPs (no NAT). Inbound is SG-restricted, but outbound egress is unrestricted.                                                                                                                                                                                                              | Low         | Acceptable. Later: VPC endpoints (S3 gateway is free; Secrets Manager, ECR, Bedrock and Transcribe interface endpoints cost money) and private subnets.                                                                                                                                                                 |
| A8  | Magic link design (fragment token, hashed, single-use, 15 min, no enumeration, rotation with reuse detection).                                                                                                                                                                                                                        | Good        | Keep. Add purge jobs for expired tokens and sessions.                                                                                                                                                                                                                                                                   |
| A9  | Authorisation: hexagonal modules, but no visible systematic object-level check. IDOR is the most likely real breach (project B's chapters served to project A's member).                                                                                                                                                              | Medium      | One `ProjectAccessGuard` resolving membership and role for every `:projectId` route, plus an e2e test matrix that tries every endpoint as a non-member and expects 404.                                                                                                                                                 |
| A10 | `ProjectMember.user` relation has no `onDelete`, so deleting a user fails or leaves orphans. No erasure path is modelled at all.                                                                                                                                                                                                      | Low         | Design the erasure cascade explicitly (user deletion vs project deletion vs storyteller deletion).                                                                                                                                                                                                                      |

### 3.2 To add (ranked)

1. **Audio bucket** (when telephony lands): Block Public Access; **SSE-KMS with a dedicated CMK** plus bucket keys; `enforceSSL`; versioning with noncurrent expiry after 30 days; lifecycle rules matching 2.7; key prefix per project (`projects/{id}/sessions/{id}/{speaker}.ogg`); playback via **short-lived presigned URLs** (5 min) after an authorisation check. QR clips: separate bucket or prefix served via CloudFront with **unguessable IDs**, optionally a PIN printed in the book. Never sequential IDs, and never raw tracks behind QR codes. S3 server access logs or CloudTrail S3 data events on this bucket.
2. **`AccessEvent` audit table** (append-only; actor, action READ/LISTEN/EXPORT/APPROVE/ROLE_CHANGE/DELETE, resource, ts, IP hash). Shown to the curator and available to the elder on request. Also the defence in sibling disputes.
3. **AWS account baseline:** root MFA with no keys; IAM Identity Center with MFA; CloudTrail (organisation trail, multi-region, log file validation); GuardDuty (a few € per month); Security Hub foundational controls; AWS Budgets alarm (also catches telephony fraud on the EC2/LiveKit side).
4. **Back-office / editor access:** a dedicated editor UI with role `EDITOR`, scoped to assigned projects, access-logged, no download of raw audio, MFA. Signed NDA plus DPA for freelancers. No production database console access for anyone but the founder (break-glass).
5. **Secrets:** already in Secrets Manager (good). Add rotation for the JWT secret (the key ID in the header allows overlap) and for the RDS credentials.
6. **Backups / restore:** RDS PITR (on). S3 versioning. A quarterly restore test, automated in CI against staging. An optional cross-region copy must stay in the EU (eu-west-1).
7. **Telephony:** LiveKit EC2 with SIP restricted to OVH IPs; SIP TLS/SRTP to OVH if the trunk supports it **[verify]**; LiveKit API keys in Secrets Manager; Egress IAM role allowed to write **only** to the audio prefix. Patch the EC2 host via SSM, with no SSH open.
8. **Incident response:** a one-page runbook (detect, contain, assess risk, CNIL notification within 72 h, notify people by post/phone if high risk, post-mortem). A breach register, even if empty.
9. **Security testing:** ZAP baseline in the staging pipeline; `npm audit`/Dependabot; Claude `/security-review` on PRs touching auth, storage or telephony; external pen test later (1.3).

---

## 4. AI Act & telecom constraints (exact obligations)

### 4.1 AI Act (Reg. 2024/1689)

- **Classification:** the AI interviewer is **not high-risk** (not in Annex III). The Digital Omnibus moved high-risk obligations to Dec 2027, but that doesn't matter here. Memori is the **provider** (it builds and names "Mel" on top of Claude) **and the deployer**.
- **Art. 50(1), applicable since 2 Aug 2026 and not delayed by the Omnibus:** a system meant to interact directly with people must be designed so they are told they are talking to an AI, unless that is obvious. For an elderly person on the phone with a human-sounding voice, it is never obvious, so disclose. **Art. 50(5):** the information must be clear and distinguishable **at the latest at the first interaction** and meet **accessibility** requirements. In practice: say it slowly at the start of every call, not only call 1 ("Bonjour, je suis Mel, une intelligence artificielle, une voix d'ordinateur, qui travaille pour votre famille"). Answer truthfully every time "vous êtes une vraie personne ?" is asked (a system prompt rule plus a test case). Fines up to 15 M€ / 3 %.
- **Art. 50(2):** machine-readable marking of synthetic audio and text is mainly on the **providers of the generating systems** (the TTS vendor, Anthropic via Bedrock). If QR clips ever contain the AI's synthetic voice, label them. Simplest: QR clips contain **only the elder's real voice**.
- **Art. 50(4):** deepfake disclosure is not triggered unless you synthesise someone's voice, so don't clone voices. AI-written text for the public interest does not apply to a private family book. Still disclose AI-assisted drafting in the CGV and the book's colophon; otherwise it is a misleading-practice risk under consumer law.
- **Art. 5(1)(b), prohibited:** exploiting vulnerabilities due to **age** or disability to materially distort behaviour in a way causing significant harm. So: no persuasion, no sales, no emotional pressure to keep talking, a clean "stop" path, and a **distress protocol** (if the elder mentions suicide, abuse or a medical emergency, the AI stops the interview, gives the 3114 / 15 numbers and alerts a human). Write this down in the DPIA as well.
- **Art. 4 AI literacy (since Feb 2025):** the founder and editors understand the system's limits. Keep a short internal note.
- **Not in scope / avoid:** emotion recognition (avoid entirely), biometric identification (avoid).

### 4.2 Telecom

- **Recording consent:** Code pénal 226-1. Announce at the start of each leg; both voices are recorded. Keep the prompt version as evidence.
- **Arcep numbering (decision 2022-1583):** automated calling systems must show NPV numbers (0162/0163, 0270/0271, 0377/0378, 0424/0425, 0568/0569, 0948/0949), and 06/07 and most 01–05 numbers are banned for them. A call launched individually on explicit human command without parallel calling is not an automate. See S4 for the v1/v2 strategy. Since Oct 2024, number authentication (MAN) means **you can only show numbers OVH assigned to you**: no showing the relative's mobile as caller ID in bridge mode. The July 2025 consultation added a separate number category for automated "general interest" calls, but only for bodies designated by ministerial decree, so not Memori.
- **Démarchage:** the opt-in regime has applied since **11 Aug 2026** (law 2025-594 art. 13; consent by a clear positive act, valid 1 year at most; Bloctel closed). Service calls carrying out an ongoing contract are excluded, **as long as nothing is sold on the call**. Buyer-referral or "offer one to your friends" campaigns by phone would need opt-in consent. Use email instead (separate ePrivacy/LCEN rules: soft opt-in for existing customers only).
- **Calling hours:** the legal time windows (weekdays 10–13 h / 14–20 h) bind prospecting only. Still a sensible default for scheduling, plus never on public holidays unless the elder chose it.
- **Free inbound number (0800):** fine. Show the same number family across inbound and outbound so the elder learns one number.

### 4.3 Consumer law (recap)

- Rétractation: 14 days; service started early only on express request, with pro-rata after that; the book itself falls under the L221-28 3° exception **only once production to specification has started** **[verify wording with a lawyer]**.
- Gift: the buyer is the consumer. Gift-card validity and refund rules must be in the CGV. The elder can refuse, in which case the buyer gets a refund minus the kit cost (state it up front).
- Mediator mandatory (L612-1); legal notices (mentions légales); TTC price display.

---

## 5. Ranked changes to MVP / architecture

1. **Elder-centred consent model** (S1–S2): a `ConsentRecord` table, a consent-call script, a capacity check, and roles chosen by the elder (`PAYER/CURATOR/READER` instead of OWNER/MEMBER/VIEWER). Changes the order funnel copy ("Nous demanderons son accord à votre maman au premier appel"). _Schema + scripting; about 2 days._
2. **Custom domain, then HTTPS origin / VPC origins, then HttpOnly cookie, then a CSP response headers policy** (A1–A3). _About 1 day, CDK only; unblocks SES too._
3. **v1 calls triggered by a human in the PWA** ("Appeler maintenant"), shown from an OVH geographic number; v2 scheduled AI calls on an NPV number with the number printed on the magnet card; inbound-first fallback (S4). _A product decision now, so the scheduler is not built twice._
4. **Recording announcement on each leg plus the AI disclosure prompt at every call**, versioned, plus a truthful "are you human?" test and a distress protocol (S3, 4.1). _Part of the telephony build._
5. **Visibility flag on segments and chapters (PRIVATE/EDITOR_ONLY/FAMILY/BOOK)** plus the elder's veto loop (recap at the next call). _Schema now, UI later._
6. **Hardened audio bucket with a CMK, presigned playback, QR clips with unguessable IDs and the elder's voice only** (3.2.1).
7. **`AccessEvent` audit trail + `ProjectAccessGuard` + non-member e2e matrix** (A9, 3.2.2).
8. **Retention fields and jobs** (`deleteAfter` on Recording/Transcript/Project; purge of tokens and sessions) and an erasure cascade design (A10, 2.7).
9. **Death and post-mortem fields** (`Storyteller.deathNotifiedAt`, `postMortemContactUserId`, `legalRepresentative`), with CGV clauses on ownership (the elder owns, Memori licenses).
10. **Paperwork pack:** DPIA, record of processing, two-layer notices, CGV + rétractation + mediator, DPAs (AWS, OVH, Stripe, printer, editors), breach runbook. _About 3 days, templates plus the CNIL PIA tool; a one-off lawyer review of the CGV and consent script (about 500–800 €) is the best use of the compliance budget._
11. **AWS baseline:** CloudTrail, GuardDuty, Budgets, IAM Identity Center, MFA; log redaction extended (A5).
12. **Later:** CMK on RDS (do it at the next recreate, ideally before prod data exists), per-project keys, pen test, HDS-scoped services for B2B médico-social, DPO when at scale.

Schema delta summary (for the architect):

- `Storyteller`: `+ deathNotifiedAt`, `+ postMortemContactUserId`, `+ legalRepresentativeName/Type`, `+ capacityStatus`; make `lastname` optional (data minimisation: the first name is enough to call).
- `+ ConsentRecord`, `+ AccessEvent`, `+ DataSubjectRequest`.
- `ProjectRole`: `PAYER | CURATOR | READER | EDITOR`, plus `grantedBy: STORYTELLER | REPRESENTATIVE`.
- `TranscriptSegment` / `Chapter`: `+ visibility`.
- `InterviewSession`: `+ disclosurePromptVersion`, `+ recordingNoticeVersion`, `+ triggeredByUserId` (human command evidence for Arcep).
- `Recording` / `Transcript`: `+ deleteAfter`, `+ purgedAt`.

---

## Sources

- Arcep, numbering / automated calls: https://www.arcep.fr/la-regulation/grands-dossiers-thematiques-transverses/la-numerotation.html ; decision 22-1583: https://www.arcep.fr/uploads/tx_gsavis/22-1583.pdf ; July 2025 consultation: https://www.arcep.fr/actualites/actualites-et-communiques/detail/n/plan-de-numerotation-230725.html ; automate definition (preview/progressive/predictive, human-command carve-out): https://selectra.info/telecom/actualites/marche/numeros-demarchage-0162-0948-automates
- Démarchage opt-in since 11 Aug 2026 (law 2025-594 art. 13): https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/demarchage-telephonique-professionnels-mettez-vous-en-conformite-avec-la-reglementation ; https://www.actu-juridique.fr/affaires/droit-economique/reforme-du-demarchage-telephonique-mise-en-pratique-depuis-le-11-aout-2026/ ; https://cms.law/en/fra/news-information/interdiction-prochaine-du-demarchage-telephonique-sans-consentement-prealable-du-consommateur
- AI Act art. 50 in force 2 Aug 2026, not delayed by the Omnibus: https://www.goodwinlaw.com/en/insights/publications/2026/08/alerts-technology-dpc-eu-ai-act-transparency-obligations-now-in-force ; https://www.ropesgray.com/en/insights/viewpoints/102nfqm/you-talkin-to-me-operationalising-the-eu-ai-acts-transparency-obligations ; https://www.dpo-consulting.com/blog/ai-act-what-the-digital-omnibus-really-changes-for-companies
- HDS scope (CSP L1111-8): https://esante.gouv.fr/faq/quel-est-le-champ-dapplication-de-la-legislation-relative-lhebergement-de-donnees-de-sante-caractere-personnel ; ANS health-data fact sheet: https://industriels.esante.gouv.fr/sites/default/files/media/document/innovation/20221025_ANS-DEII_Innovation_PSC_Fiche-Synthetique_Donnees-de-sante_V1.2.pdf
- Voice / biometrics, CNIL voice-assistant white paper: https://www.cnil.fr/sites/cnil/files/atoms/files/cnil_livre-blanc-assistants-vocaux.pdf ; EDPB VVA guidelines 02/2021: https://edpb.europa.eu/system/files/2022-02/edpb_guidelines_202102_on_vva_v2.0_adopted_fr.pdf
- Post-mortem (LIL art. 85): https://cnil.fr/fr/mort-numerique-effacement-informations-personne-decedee ; https://larevue.squirepattonboggs.com/droit-d-acces-aux-donnees-d-une-personne-decedee_a3152.html
- Rétractation exceptions (L221-28, L221-25): https://www.legalplace.fr/guides/renoncement-express-droit-retractation/ ; https://www.soulier-avocats.com/remboursement-du-consommateur-apres-exercice-de-son-droit-de-retractation-et-notion-de-bien-personnalise/?pdf=33802
- Bedrock EU cross-region inference / data use: https://docs.aws.eu/bedrock/latest/userguide/cross-region-inference.html ; https://aws.amazon.com/blogs/machine-learning/securing-amazon-bedrock-cross-region-inference-geographic-and-global/ ; https://www.repost.aws/knowledge-center/amazon-bedrock-model-data-use
- From general knowledge, not re-fetched this session **[verify]**: EDPB guidelines 05/2020 on consent (recorded oral explicit consent); CNIL DPIA list and EDPB 9 criteria; Code pénal 226-1; L612-1 Code conso (mediator); L121-8 (abus de faiblesse); CPI L112-2 (oral works); AWS HDS certification for French regions; calling-hours decree 2022-1313.
