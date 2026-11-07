# Memori — growth/investor review (Silver Economy, consumer subscriptions)

Date: 2026-11-07. Role: blunt product/growth investor. Read-only review of brief.md.

## TL;DR

- The product idea is fine; the plan is backwards. You are building LiveKit/SIP/CDK infra to test a question that is about **demand, price and completion**, not telephony.
- Riskiest assumption: **a stranger (not your network) pays ≥ 249 € for this as a gift, at a CAC below contribution, and the elder actually completes ≥ 8 of 12 calls.** The second half (completion) is what kills Storyworth-type products quietly (unfinished books, refunds).
- You have a gift: **Christmas is 7 weeks away and the product is a gift card.** Sell a "bon cadeau" now, fulfil from January. Purchase is decoupled from fulfilment, so you can test demand before writing telephony code.
- Launch with **one premium offer (~290–390 € TTC)**, not three tiers. The 129 € Basique is unprofitable after CAC and fights 99 € incumbents head-on.
- No tech moat. Defensibility = French brand/trust + human editorial quality + B2B2C channel contracts + voice archive (memorial value). "High traffic" is the wrong mental model: this is **low-frequency, high-value async work with a scheduled-call concurrency peak and a December purchase spike**. The scale bottleneck is editor hours, print logistics and support, not web requests.

## Evidence (web, 2025–2026)

- Storyworth: $69 Basic / $99 Color / $199 Unlimited per year, one storyteller, ≥1 hardcover; extra copies $39–99. Has "Story Calls" (phone, transcribed verbatim). No evidence found of an acquisition (Bending Spoons claim unverified — treat as false until sourced). Latka shows a tiny revenue figure (≈$1.5M 2024), which is not credible for Storyworth's scale; ignore. Sources: https://welcome.storyworth.com/storyworth-pricing , https://help.storyworth.com/en_US/book-pricing
- Remento: $99/yr incl. 8x10 hardcover with QR codes on every page, Speech-to-Story; extra copies $39–69; Shark Tank Mar 2025, $300k for 10% (Mark Cuban) → implied $3M valuation: this category is not a VC rocket. Sources: https://en.wikipedia.org/wiki/Remento , https://help.remento.co/en/articles/8365892-remento-s-pricing-guide
- Tell Mel: AI phone interviews, real-time follow-ups, weekly chapters by email, supports **French**, $25.99–229. Source: https://www.storii.com/blog/ai-tools-family-stories
- Storii: phone-based, landline OK, positioned as **clinically backed social-isolation intervention** (QMU study), sells into care providers (StoriiCare EHR). This is the B2B template. Sources: https://www.storii.com/llms.txt , https://storii.com/qmustudy
- Mon Livre de Vie (FR): WhatsApp voice notes, hardcover + QR per chapter, **99 € one-shot, no subscription**. Others FR: Storyginal (since 2013), Entoureo (mic kit). Source: https://www.producthunt.com/products/mon-livre-de-vie/makers
- French human biographers: packages 699/999/1 299 €, typical 3 000–5 000 €, ~60 €/h. → Memori's real price anchor upward. Source: https://publiersonlivre.fr/?p=8163
- Meta France Q4 2025: CPM ≈ $9.9 (≈40 % of global), average e-commerce cost per purchase ≈ $48 (for mostly low-ticket goods). For a 250–400 € considered gift aimed at 35–60 y.o. children, expect 80–150 € blended paid CAC at the start. Sources: https://geistm.com/blog/meta-rate-trends-q4-2025/ , https://www.superads.ai/facebook-ads-costs/cost-per-purchase/e-commerce/france
- B2B2C: Agirc-Arrco action sociale lists senior isolation as a priority; inter-régime (Assurance retraite, MSA, CNRACL) calls for projects 2026 on prevention/isolation; mutualité "lien social" AAP. Money exists but flows through **calls for projects and collective actions** (often "min 8 seniors per workshop") — slow cycles (6–12 months), you need an evaluation protocol. Sources: https://www.agirc-arrco.fr/wp-content/uploads/2023/02/Feuille_route_action_sociale_OP_impression_planche-VF.pdf , https://grandest.mutualite.fr/content/uploads/sites/45/2025/01/AAP-LIEN-SOCIAL-2025.pdf , https://fundit.fr/fr/calls/isolement-social-et-precarite-personnes-agees

## 1. Is the MVP appealing / enough to test the business?

Appealing: yes. "On appelle, il raconte, vous recevez le livre" is a clear promise, and "zero tech for the elder + printed book + voice" is the right bundle for France where 80+ y.o. are not on WhatsApp.

Not enough / wrong order:

- **v1 = the relative interviews.** That destroys the value prop. The buyer pays to _outsource_ the effort; if the relative must run 12 interviews, Mon Livre de Vie at 99 € or a free phone recorder is "good enough". The relative's time is the scarce resource, not the phone line. v1 should be a **human interviewer (the founder, concierge)**, which also produces the interview-craft corpus that the AI v2 needs.
- Stage 1 gate "10 presales by 15/12" is right in spirit but (a) 10 presales from friends/colleagues proves nothing — count only strangers acquired through a paid or cold channel; (b) it is bundled with building phone capture. Capture is a solved problem (OVH/any conference bridge + recorder, or even Zoom phone dial-in) for 5 pilots.
- Infra burn: Multi-AZ RDS + ALB + Fargate + CloudFront + staging is plausibly 100–200 €/month before the first customer → 6 months = 30–60 % of the 2 000 € test budget. Scale down prod to the minimum (or pause staging) until the demand gate passes. Ease of scale comes from the hexagonal code, not from paying for Multi-AZ now.

### The 30-day test I would run instead (budget ≈ 1 200–1 500 €)

Week 1 (by 15/11):

- Landing page (one offer, one price ~ 290 € TTC "Le Livre Raconté", gift card variant), 2-minute audio sample of a real elder (record your own grandparent/neighbour), sample PDF chapter, FAQ on RGPD. Stripe Payment Link. No portal.
- Printable/PDF + postal gift card ("Mel appellera Mamie en janvier"). Delivered by email instantly, physical card optional +5 €.
  Weeks 2–5 (15/11 → 20/12):
- Paid: Meta + Google search ("idée cadeau grand-mère", "biographie mamie", "livre souvenirs grands-parents") 700–900 €, creatives = audio/video of an elder telling a story. Track CPC, landing CVR, cost per order.
- Organic/cheap: 2–3 local press pieces in Brittany (Ouest-France loves this), Facebook groups, Leboncoin? no — local Christmas markets are cheap and good for qualitative objections.
- B2B in parallel (zero cash): 15 calls/emails to SAAD/SSIAD, 3 CCAS, 1–2 EHPAD, an HAD/palliative network, the regional Agirc-Arrco/CARSAT action-sociale officer and **CSE / funeral-insurance (contrats obsèques) partners**. Goal: one paid pilot of 5 beneficiaries (≈ 1 500 € HT) or a signed LOI.
- Concierge fulfilment of the first 3–5 orders immediately (do not wait for January): founder interviews by phone, records, Claude drafts, hand-built Typst/Canva book via POD. Measure hours per book honestly.

Go/kill on 20/12:

- GO if ≥ 15 orders from strangers at ≥ 249 € TTC with blended CAC ≤ 120 € (or ≥ 10 orders + 1 paid B2B pilot).
- PIVOT to B2B-only if < 5 stranger orders after ~800 € of ads but B2B shows interest.
- KILL consumer if landing CVR < 0.5 % on ≥ 1 500 qualified visits and no B2B pull.

## 2. Unit economics (assume prices TTC, 20 % VAT on a bundled service; Stripe ≈ 1.5 % + 0.25 €)

| Tier                                                                                                                                                                                                       | Price TTC | HT    | Variable cost (brief) | Payment | Contribution    | vs CAC 80–150 €               |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ----- | --------------------- | ------- | --------------- | ----------------------------- |
| Basique                                                                                                                                                                                                    | 129 €     | 107.5 | 55                    | 2       | **≈ 50 €**      | negative / break-even at best |
| Raconté                                                                                                                                                                                                    | 249 €     | 207.5 | 110–120               | 4       | **≈ 85–95 €**   | ≈ break-even on first order   |
| Introspection                                                                                                                                                                                              | 590 €     | 491.7 | 220–245               | 9       | **≈ 240–260 €** | clearly positive              |
| Caveats: the brief's variable costs must include welcome kit postage, book shipping, refund/redo reserve (5–10 %), and editor time at a real wage. If the human editor is the founder, the margin is fake. |

Implications:

- **Payback is single-order**: there is no recurring revenue unless you design it. So CAC must be paid back on order #1 + upsells. Only ≥ 290 € works with paid acquisition.
- **Extra copies are the hidden profit line**: POD hardcover ~15–25 € cost; sell at 39–49 €; families of 3 siblings typically order 2–4 → +50–100 € contribution per project. Offer "copies for the whole family" at checkout and again at PDF validation (peak emotion). Target attach ≥ 40 %.
- **Subscription vs one-shot**: one-shot project. Storyworth's auto-renew is a known complaint source; French buyers dislike it; Mon Livre de Vie markets "no subscription". Recurrence comes later from: voice archive hosting (e.g., 2–3 €/month or 29 €/yr after year 1), "tome 2" (another elder, same family — the real repeat purchase: both grandmothers/grandfathers), and memorial editions.
- **Gift cards**: mandatory; ~50–70 % of volume will be Christmas + Fête des mères (30 May 2027) + Fête des pères (20 June 2027) + birthdays 80/90. Gift cards also give float and smooth fulfilment (call starts in January).
- **Recommended launch offer**: single "Le Livre Raconté" ≈ 290–349 € TTC (8–10 calls, human-edited, 1 hardcover, QR voice), extra copies 39 €, option "Introspection" 590 € as an upsell for families who want depth. Drop Basique (or keep it as a digital-only PDF+audio at 129 € with near-zero variable cost, never a printed book).
- **B2B pricing**: per beneficiary 290–390 € HT for caisses/mutuelles/CSE (they buy a "prevention / lien social" programme with a measured loneliness score, not a book); palliative/EHPAD: package of 10 at ~2 500–3 500 € HT, sponsored by a foundation or the funeral/insurance partner. B2B CAC is a founder's time and a 6–12-month cycle — start now so it matures by Stage 5.

## 3. Moat and positioning vs Storyworth / Tell Mel / Remento in France

- Tech is not a moat: phone capture, Transcribe, Claude drafting and POD are commodities. Tell Mel already calls in French; Storyworth has Story Calls; both price ≈ $99. Fighting at 129 € in their arena is a losing position.
- Position against the **human biographer (700–3 000 €)**, not against apps: "un biographe au téléphone, à un tiers du prix". Human editor + French editorial quality + a beautiful book is the premium wedge that US AI-first players won't localise well.
- What can become defensible:
  1. **Channel**: contracts with a caisse de retraite, a mutuelle, SAAD networks (ADMR, UNA), CSEs, funeral insurers. Slow to win, very sticky, and a US entrant won't do French tenders.
  2. **Trust/brand**: RGPD + implicit health data handling, French hosting, human in the loop, clear AI disclosure; press in regional media. Elders and caisses buy trust.
  3. **Voice archive**: the denoised voice of a deceased parent is priceless — the archive (and memorial re-editions, funeral readings, family tree links) is the long-term lock-in and recurrence.
  4. **Family graph / virality**: each book is read by 10–20 relatives and creates "tome 2" demand (the other grandparents). Measure referrals per delivered book; this is the only growth engine that beats paid CAC.
  5. **Interview-craft data**: French elder conversations + editor corrections → better AI interviewer over time (only a moat at thousands of books).

## 4. Path to "major app at high traffic"

- Usage pattern per customer: ~1 purchase session, a few portal visits, 12 calls, 12 SMS approvals, 1 PDF review. Even 100 000 projects/year is trivial HTTP load.
- What actually peaks:
  - **Purchase spike**: 40–60 % of orders between 20 Nov and 24 Dec, then Mother's/Father's Day. Need a robust checkout + gift card, not microservices.
  - **Call concurrency**: elders prefer 10–12 h and 14–17 h on weekdays. 10 000 active projects × 1 call/week ≈ 2 000 calls/day concentrated in ~25 slots → 100–300 simultaneous calls at peak: SIP channels, LiveKit nodes, AI-agent cost. That is the real "scale" engineering problem — and a January surge right after the Christmas gift spike.
  - **Async pipeline**: transcription, chapter drafting, SMS — SQS workers, trivially elastic.
  - **Human ops**: editor hours (30 min–4 h per book), support calls from confused elders, print QC/shipping. 5 000 books × 2 h = 10 000 editor hours concentrated in Feb–Apr. This is the true bottleneck and the margin killer.
- Priorities implied: scheduler + concurrency-aware call capacity, an editor back-office with throughput metrics, POD integration with tracking, support tooling — **not** web scale. Postpone Multi-AZ/infra polish; the hexagonal monolith + SQS is already enough for "major".

## 5. Ranked changes (with metrics / kill criteria)

1. **Sell before you build (now → 20/12)**: landing + gift card + Stripe link + ads 800 € + concierge fulfilment. Kill/pivot criteria above (≥ 15 stranger orders at ≥ 249 €, CAC ≤ 120 €).
2. **Replace "relative interviews" v1 with human/concierge interviewer**; the relative only books and approves. Metric: hours of founder time per book; target ≤ 3 h at 290 €.
3. **One premium offer + extra copies + gift card**; drop printed Basique. Metrics: AOV ≥ 330 € incl. copies; copies attach ≥ 40 %.
4. **Completion is the core product metric**: welcome kit, SMS reminders to the relative before each call, reschedule-by-voice, inbound callback number. Metric: ≥ 75 % of elders complete ≥ 8 calls; ≥ 70 % chapters approved without correction; kill AI v2 if completion < 60 % (brief's gate OK).
5. **Start B2B in parallel now** (pilot of 5 with a SAAD/CCAS/caisse, add a loneliness scale before/after, e.g., UCLA-3). Metric: 1 paid pilot or LOI by end of Feb; 1 programme contract by end of 2027 or drop B2B.
6. **Cut infra burn** until GO: single-AZ, smallest instances, pause staging when idle; target < 40 €/month.
7. **Build referral/"tome 2" loop** at book delivery (QR in the book → "offrir le livre de l'autre grand-mère", 20 € off). Metric: ≥ 0.3 new orders per delivered book within 90 days.
8. **AI interviewer only after ≥ 30 human-led books**, as a cost lever for the cheap tier and for B2B volume, never as the hero claim. Gate: AI completion ≥ human completion − 10 pts and editor time not higher.
9. **Voice archive subscription** (year 2): 29 €/yr after year 1; metric: ≥ 30 % opt-in.
   Global kill: if after Christmas 2026 + Fête des mères 2027 the consumer channel cannot reach CAC ≤ contribution on order #1 and no B2B contract is in sight, stop or keep it as a niche lifestyle business (Remento's $3M valuation is the ceiling signal for consumer-only).
