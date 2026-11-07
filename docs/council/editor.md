# Memori — council notes: biographer/editor + publishing & logistics operator

Perspective: 15 years writing family biographies in France, plus running print-on-demand fulfilment (hardcover, FR/EU shipping, returns, QC). Blunt by design.

## 0. Market anchors (evidence)

- French biographers: 69.5 % of 220 surveyed charge 1 500–2 500 € per biography; 8–20 h of interviews typical; hourly rates 60–170 €; ~2 400 € for 200 p. (10 h interviews + ~40 h writing). Source: [publiersonlivre.fr — comparatif tarifs biographe](https://publiersonlivre.fr/diagnostic-accompagnement-litteraire/comparatif-tarifs-biographe/), citing a Narrovita study; also [search summary of Narrovita offers](https://www.rfgenealogie.com/node/5086).
- Narrovita "packaged" offers: 699 € (4 h, 60 p., 20 photos), 999 € (6 h, 100 p., 35 photos), 1 299 € (8 h, unlimited) — **4 printed copies and digitised photos included**. That is the real French reference price for "human-written, short". (Same sources; I could not open Narrovita's own page, treat as reported.)
- Mon Livre de Vie: 99 € one-off, WhatsApp voice, FR ([Product Hunt](https://www.producthunt.com/products/mon-livre-de-vie/makers)).
- Storyworth: 99 $ incl. one 6×9 hardcover up to 300 p., unlimited photos; extra copies 39 $ B&W / 79 $ colour ([Storyworth pricing](https://help.storyworth.com/en_US/book-pricing), [FAQ](https://Storyworth.com/faq)).
- POD hardcover: Blurb trade hardcover 81–120 p. ≈ 26.95 € ([search summary, Blurb FR](https://www.blurb.fr/b/5563162-unbinding-the-book)); Lulu B&W hardcover ≈ 14 $ for 200 p., full-colour premium 100 p. hardcover ≈ 32.50 $ ([podvector — Lulu pricing](https://podvector.ai/articles/print-on-demand/costs-and-suppliers/lulu-print-on-demand-pricing)); Lulu production 3–5 business days (hardcover nearer 5), print+ship 5–7 business days, has a print site in France ([Lulu international shipping](https://blog.lulu.com/international-book-shipping/)). French unit printers (Bookelis, Coollibri, BoD) quote online ([publiersonlivre — imprimer à l'unité](https://publiersonlivre.fr/imprimer-livre/imprimer-livre-a-lunite-ligne/)). **Get real quotes in your exact spec before pricing; these are snapshots.**

Implication: Memori sits in the gap between 99 € DIY (Storyworth/MLDV) and 700–2 500 € human biographer. 129 € must beat MLDV clearly; 590 € must be credibly "nearly a biographer" — that is the hardest tier to justify.

## 1. Can this process produce a book worth 129 / 249 / 590 €?

**129 € — yes, if expectations are "a beautiful keepsake of his voice", not "a biography".** 2–4 h of talk ≈ 25–45k spoken words → 40–60 printed pages after cleanup. LLM drafting is genuinely good at turning spoken French into readable first-person prose. Risk is low because the bar is MLDV at 99 €.

**249 € — yes, conditional on photos and a real editor pass.** 6–10 h gives enough material for a real chronology. Without photos it reads like a transcript; families will compare it to a Storyworth with 40 photos.

**590 € — not as designed.** At that price buyers have seen 699 € human offers with 4 copies and photos. 12–20 h of interviews led by a _relative_ produce a lot of repetition, not depth. Depth comes from the interviewer: follow-ups ("what did the kitchen smell like?"), returning to a thread three weeks later, cross-checking with a sibling. Neither an untrained relative nor v1 AI does that reliably. Either make it genuinely premium (professional interviewer on 3–4 of the calls + 3–4 h real editing + photos + 3 copies) or drop it from launch.

**The relative-as-interviewer problem (most underestimated).** In my experience children are bad interviewers of their parents: they already "know" the stories, they interrupt, they correct ("non papa, c'était en 63"), the elder self-censors (the affair, the war, money, the dead sibling, the divorce). Many good chapters come precisely because the interviewer is a stranger. Mitigation: give the relative a per-call question script + 3 follow-up techniques; better, let the elder record alone on some calls (inbound "memory line" is good); plan the AI/stranger as the default, not v2.

**What makes a life-story book good** (my checklist):

1. **Structure**: chronological spine (enfance / jeunesse / travail / couple / enfants / tournants / regard sur la vie) with thematic chapters allowed inside. Weekly chapters = call order, _not_ book order. The book must be re-assembled at the end; that is real editorial work, not a concatenation.
2. **Voice preservation**: first person, keep expressions, regionalisms, Breton/patois words, recurring sayings, humour. Over-polished LLM French ("une époque où les valeurs…") is the #1 complaint risk — families say "ce n'est pas lui". Style rule: cut fillers, keep syntax quirks; ban LLM clichés with a list; quote verbatim passages in italics.
3. **No invention**: zero hallucinated detail. LLMs love to add "the scent of fresh bread". Every factual sentence must be traceable to a transcript segment (store segment ids per paragraph — your Transcript/Segment model allows it).
4. **Verification of names, dates, places**: spelled names (Kerlouan vs Kerlouen), dates that contradict across calls, ages vs years. Output a "points à vérifier" list rather than silently choosing.
5. **Photos**: the single biggest perceived-value driver. Families judge the book in the first 10 seconds by the cover photo and the photo pages. 15–40 photos with captions (who, where, when) is the norm. Requires an upload flow, scanning advice (phone scanner app is fine at 300 dpi equivalent), postal scanning option for premium, and colour or at least a colour photo insert.
6. **Sensitive content**: third parties named negatively, family secrets, health, illegitimate children, war/collaboration, suicide. Rules: elder has veto, relative ≠ final arbiter of the elder's words, a "do not print" flag per passage, and an explicit policy on living third parties (right to privacy, defamation risk for a printed object distributed within the family is low but real for conflict).
7. **Paratext**: title chosen by the family, dedication, preface by a grandchild, family tree (simple 3-generation chart from the glossary), timeline page, map of places, index of names (cheap to generate, much loved).
8. **Multiple copies**: a family book is bought for siblings. Expect 2–5 copies per order. This is your best margin line — price extra copies at 29–39 €.
9. **Audio QR codes**: lovely, but only if hosting is guaranteed for decades. Promise a downloadable archive (MP3 + PDF) too; a dead QR in 5 years is a broken promise in a heirloom.

**Missing in the MVP**: photos (critical), extra copies, dedication/title/cover choice, family tree/timeline, a digital PDF/ebook + audio archive, gift packaging/"remise" moment (many are 80/90th birthday gifts — a hard delivery date matters).

## 2. Editing time and real variable cost

### Editing time (realistic, for a competent editor using LLM drafts)

Per 10 printed pages: read against transcript + fix voice + flag facts ≈ 30–45 min. Plus fixed overhead per book: assembly/reordering, photo placement & captions, title/cover, PDF proof review, applying family corrections (always 2 rounds).

| Tier                     | Brief    | Realistic first 20 books | Realistic at maturity (tools tuned) |
| ------------------------ | -------- | ------------------------ | ----------------------------------- |
| Basique 40–60 p.         | 30 min   | 4–6 h                    | 2–3 h                               |
| Raconté 70–130 p.        | ~1.5–2 h | 8–12 h                   | 4–6 h                               |
| Introspection 120–230 p. | 4 h      | 15–25 h                  | 8–12 h                              |

30 min for a 50-page book is not editing, it is a skim — and the family will find the errors. Even at maturity, plan ≥ 2 h on Basique. At 25–30 €/h freelance editor (cheap, France, micro-entrepreneur), maturity editing = 60–90 € / 120–180 € / 240–360 € — **this alone exceeds the brief's whole variable-cost budget on every tier**. Either the founder edits for free during the test (fine, but say so) or prices go up.

### Variable cost per book (estimate, FR delivery, 1 copy unless noted)

| Item                                                                                              | Basique              | Raconté              | Introspection        |
| ------------------------------------------------------------------------------------------------- | -------------------- | -------------------- | -------------------- |
| Tech (telephony/STT/LLM, 2–4 €/h)                                                                 | 8–16                 | 20–40                | 40–80                |
| Welcome kit (letter, magnet, postage)                                                             | 4–6                  | 4–6                  | 4–6                  |
| Hardcover print A5, B&W + photo pages (est. Lulu/FR POD; colour interior ~2–3×)                   | 12–18 (colour 25–35) | 15–25 (colour 35–55) | 20–30 (colour 50–80) |
| Tracked shipping FR (Colissimo-like, hardcover)                                                   | 7–10                 | 7–10                 | 8–12                 |
| Proof copy (strongly advised for first books)                                                     | 0–25                 | 0–30                 | 0–40                 |
| Reprint reserve (defects/damage 3–5 % + family typos found after print ~5–10 % of orders at cost) | 2–4                  | 3–5                  | 4–8                  |
| Customer service (calls rescheduling, elder confusion, family disputes: 1–3 h × 25 €)             | 25–50                | 40–75                | 50–100               |
| Payment fees (Stripe ~1.5 % + 0.25)                                                               | 2                    | 4                    | 9                    |
| Editing (maturity, see above)                                                                     | 60–90                | 120–180              | 240–360              |
| **Total (B&W, no proof)**                                                                         | **≈120–195 €**       | **≈215–345 €**       | **≈375–610 €**       |

Versus brief's 55 / 110–120 / 220–245 €. The gap is editing and customer service, both of which the brief treats as nearly free. Customer service for an 85-year-old audience is not small: missed calls, hospitalisation mid-project, death mid-project (needs a policy: you will face it within the first 50 orders), siblings disagreeing on content.

Extra copies: print + ship ≈ 20–30 € (B&W) → sell at 35–39 €; shipping several to one address saves a lot. Offer "envoyer aux 4 enfants" multi-address.

## 3. Weekly chapter approved by SMS "OK / Correct"

**Not workable as the main review step.**

- An SMS cannot carry a 3 000-word chapter; the reader must open a link. Elders mostly won't; the relative will tap OK without reading ("approval fatigue" by week 4). Your Stage 2 metric "≥70 % approved without correction" will be gamed by this — OK ≠ read.
- "Correct" → then what? Free-text SMS corrections ("c'est Yvonne pas Yvette et elle est morte en 72 pas 74") need a human to apply; ambiguity loops.
- Wrong reviewer: the relative approves the elder's words. The elder must validate what touches their own life, and siblings often want a say.
- Weekly chapters are drafts in call order; final structure changes them anyway, so weekly polishing is partly wasted.

**Better flow:**

1. Weekly: send a **short summary + "proper-noun/date check" list** (5–10 items: "Kerlouan ou Kerlouen ?", "mariage en 1958 ?") — answerable on a phone in 2 min, the thing that actually matters early. Plus a 1-minute audio highlight ("le meilleur moment de la semaine") — that is engagement, the real goal of weekly touchpoints.
2. Optional: full draft readable on the web with inline comments for those who want it.
3. Mid-project (after ~6 calls): **printed paper draft mailed to the elder** (A4 large type) or read back on a call — elders correct on paper, not on screens. Ask "ce qui manque" → feed into remaining calls (gap-filling questions).
4. End: full PDF proof to designated family reviewers (max 3, one "final validator"), annotation tool, 2 rounds included, 3rd paid. Explicit "bon à tirer" checkbox with acknowledgement that printed errors after BAT are reprinted at cost.
5. Sensitive-passage list surfaced explicitly at BAT ("ces 4 passages mentionnent des tiers / des sujets délicats — garder ?").

## 4. Top 5 operational risks + concierge design for first 20 books

**Risks**

1. **Factual/voice errors in a permanent object** (hallucinated detail, wrong names, "ce n'est pas lui") → refunds, terrible word of mouth in a gift market. Mitigation: traceability to segments, no-invention prompts, verification list, human editor, BAT.
2. **Projects stall or never finish** (elder ill/dies, relative busy, missed slots; 12 consecutive weeks is long for 85+). Expect 15–30 % slippage. Mitigation: flexible calendar, "minimum viable book" after 6 calls, death-mid-project policy (book from what exists, audio archive given free), a hard deadline for gift dates.
3. **Family conflict over content** (siblings, ex-spouses, secrets) → blocks BAT, chargebacks. Mitigation: elder veto, single final validator named at order, sensitive-passage review, contract terms.
4. **Print/logistics failures in December** (POD peak delays, damaged hardcovers, wrong address, missed birthday). Lulu-type production 3–5 days in normal times; double it in Nov–Dec. Mitigation: cut-off date for Christmas, proof copy, packaging spec, local backup printer, track every shipment, 3–5 % reprint reserve.
5. **Editing cost/time blow-up** (above) + founder bandwidth (salaried job): 20 books × 8–12 h = 160–240 h of editing alone. Mitigation: cap first cohort, mainly Raconté-equivalent, measure hours precisely, recruit 1–2 freelance biographers/correcteurs early (Malt; plenty of biographers would welcome paid editing at 30–40 €/h).

Also: audio quality of elders on phone lines (STT errors on names/regional words → glossary helps, human listen on flagged segments), consent/GDPR (health data, recording consent of the elder, not just the buyer).

**Concierge design, first 20 books**

- Founder (or hired biographer) personally: onboarding call with the buyer (15 min) to collect glossary, photos, sensitive topics, gift date; 10-min intro call with the elder (no recording) — builds trust, doubles completion.
- Coach the relative before call 1 (one-page guide + 10-min call); listen to call 1 and give feedback.
- After each call: human reads the AI draft against audio for 15 min, builds the verification list, suggests next week's questions (this is where depth comes from; log what the human adds → spec for the AI interviewer).
- Mid-project paper draft to the elder.
- Human does final assembly, photo layout, captions, title/dedication with the family; **order a proof copy for every one of the first 20** and photograph it (QC + marketing).
- Log hours per step, every correction (type: name/date/voice/hallucination/omission/sensitive), every support contact. That data is the real output of the concierge phase.
- Deliver with a follow-up call 2 weeks later: NPS, "did you order copies?", "what's missing?", permission for testimonial.

## 5. Ranked MVP changes

**Change / add (in priority)**

1. **Add photos** (upload 15–40, captions, colour insert or colour interior on ≥ Raconté). Non-negotiable for perceived value.
2. **Replace SMS OK/Correct by verification-list + final BAT flow** (section 3), with elder-side paper review mid-project.
3. **Re-price / re-scope tiers on true cost**: Basique 149–179 € (1 copy), Raconté 290–349 € (2 copies, photos), drop or rebuild Introspection as 690–890 € with professional interviewer + 3 copies. Or keep prices and cut editing promises — but don't promise 590 € quality on 4 h of editing.
4. **Extra copies + multi-address shipping** at checkout and again at BAT (highest-margin line, most-requested).
5. **Gift-date logic**: ask the target date at order, compute latest start, refuse/warn if infeasible (Christmas cut-off ~mid-Oct start for 12 weekly calls + 3 weeks edit/print).
6. **Interviewer guide + question bank per life stage** for relatives; question suggestions generated from gaps in the life graph.
7. **Digital archive deliverable** (PDF + full audio download) in addition to QR codes; promise QR hosting duration in writing.
8. **Paratext generators**: title, dedication, timeline, simple family tree, index of names.
9. Policies: death/illness mid-project, sensitive content, BAT and reprint terms, refund.

**Keep**: phone-only for the elder (the real differentiator vs WhatsApp/email), welcome postal kit + magnet (excellent — physical cue for elders), inbound "memory line", per-speaker tracks, glossary at order, hardcover, audio QR.

**Remove / defer**: 12 strict weekly slots (make it 8–12 flexible); weekly polished chapters (do summaries, polish at the end); Introspection at launch; the 30-min editing promise.

**Quality metrics to track**

- Completion: % projects reaching BAT; median weeks order→delivery; % calls held as scheduled; minutes of usable story per call.
- Accuracy: corrections per 10 pages at BAT, by type (name/date, voice, hallucination, omission); # hallucinations caught by editor (target 0 reaching print); post-print error reports.
- Effort: editor hours per book and per 10 pages; support minutes per order; # review rounds.
- Voice: family rating "ça sonne comme lui/elle" (1–5) — the key qualitative metric.
- Value: NPS at delivery and +2 weeks; extra copies per order; photos per book; referral orders within 3 months; refund/chargeback rate.
- Logistics: print defect rate, delivery on/before gift date, damage rate.

Sources:

- https://publiersonlivre.fr/diagnostic-accompagnement-litteraire/comparatif-tarifs-biographe/
- https://www.rfgenealogie.com/node/5086
- https://www.producthunt.com/products/mon-livre-de-vie/makers
- https://help.storyworth.com/en_US/book-pricing
- https://Storyworth.com/faq
- https://www.blurb.fr/b/5563162-unbinding-the-book
- https://podvector.ai/articles/print-on-demand/costs-and-suppliers/lulu-print-on-demand-pricing
- https://blog.lulu.com/international-book-shipping/
- https://publiersonlivre.fr/imprimer-livre/imprimer-livre-a-lunite-ligne/
