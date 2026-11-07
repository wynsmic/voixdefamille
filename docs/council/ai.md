# Memori council: applied-AI / LLM pipeline review (2026-11-07)

Reviewer role: applied-AI engineer (long-form generation, extraction/KG, RAG, evals, cost, prompt versioning, human review tools).
Inputs: council brief, `apps/api/src/prisma/schema.prisma`, `docs/adr/0004-mvp-domain-model.md`. Read-only.

---

## 0. TL;DR

1. **The unit of a memoir is the _story_, not the _session_.** Elders jump around and repeat themselves across calls. "One chapter per weekly session" produces a book organised like a call log, with repeated anecdotes and contradictions. Keep a weekly deliverable, but make it a **weekly recap** (short summary, 2–3 verbatim quotes, names to check). Draft the **book chapters from stories** (by life period or theme) at the end, or progressively from session 6 on.
2. **"Life graph in Postgres + pgvector" is the right instinct, the wrong scope.** Build a **fact ledger with provenance**: an entity registry seeded from the glossary, stories (episodes) and claims. Each item points to transcript segments and audio milliseconds. **Drop pgvector for the MVP.** A whole book is 30k–200k tokens of transcript and fits in a 1M context window with prompt caching. Retrieval within one book adds error and saves nothing. Use vectors later, for cross-book search or B2B analytics.
3. **"SMS OK / Correct on a whole chapter" is a weak and gameable signal.** Nobody reads 3,000 words on a phone before tapping OK. The Stage 2 gate (≥70 % approved without correction) will pass while quality is bad. Replace it with **micro-confirmations**: "Tante Mimi = Michèle Le Goff? Oui/Non", "Mariage en 1962 ?". Use **editor minutes per page** and **unsupported-sentence rate** as the real gate metrics.
4. **Anti-hallucination needs a mechanism, not a prompt.** Feed the transcript to Claude as custom-content document blocks, one block per segment, with Citations on. Every sentence then cites segment indices. Verify every quotation in code as a near-exact substring of the transcript. Uncited sentences and proper nouns go to a review queue.
5. **Orchestration: no Temporal or Step Functions yet.** The pipeline is a short DAG (about 6 stages, minutes long) plus long human waits. Model the waits as domain states, not workflow sleeps. Use **SQS (or pg-boss) workers plus a Postgres `stage_run` ledger** keyed by a content hash of (inputs, prompt version, model, params). That gives idempotency, cheap re-runs when a prompt changes, and a full audit trail.
6. **LLM cost is not the problem.** It is about $3–17 per book even with Opus for drafting. **STT costs more than the LLM** if you use Amazon Transcribe (≈$1.44/h, not the ≈0.6 €/h in the brief). The real cost is **editor time**, so the pipeline's job is to cut editor minutes per page. Optimise and measure that.
7. **Vendor: Bedrock EU geo profile (`eu.anthropic.claude-sonnet-5-5`), behind a thin port, using the Anthropic SDK's Bedrock client.** Same Messages API as the direct API, so switching is a client swap. Note that Sonnet 5.5 on Bedrock has **no batch tier**, there is a ~10 % geo premium, and Bedrock batch needs at least 1,000 records per job. Batch is irrelevant at this scale.
8. **Fix the schema now, before the first prod deploy.** Expand/contract migrations get expensive afterwards. Today's schema blocks versioned transcripts, re-runs, multiple recordings per speaker, inbound call-back memories, word timings for QR clips and quote alignment, chapter versions and diffs, and provenance.

---

## 1. Is the life-graph + per-session-chapter design right?

### 1.1 What is wrong with per-session chapters

- **Structure.** A récit de vie reads chronologically or thematically ("L'enfance à Plouha", "La guerre", "Le métier", "Les enfants"). Session 3 may cover the wedding, the farm and a grandson's birth. Book order ≠ call order.
- **Repetition.** Elders retell the same 5–10 core stories across sessions, often with different details. Per-session chapters duplicate them and surface contradictions late, at final edit, which is the most expensive time to find them.
- **Re-drafting churn.** A fact corrected in session 7 ("ce n'était pas 1958, c'était 1961") silently invalidates chapters 2 and 4, which are already "approved".
- **Family engagement.** The weekly artefact drives retention and word of mouth, and it should stay. But it only needs to be a _recap_ plus a few quotes plus an audio snippet. A recap is cheap to produce and cheap to approve.

**Proposal**

- Weekly: a **recap** (~300–600 words, third person, "Cette semaine, Jeanne a raconté…"), 2–3 verbatim quotes with a play link, and **3–5 micro-confirmations** (names, dates, places), each one tap.
- Rolling: **stories** accumulate in the ledger. Each story has a title, a fuzzy period, people, places, source spans and sensitivity flags. Merge duplicates across sessions ("même histoire racontée en S2 et S6") and keep both tellings as sources.
- After about session 8, and again at the end: a **book plan** (chapters = ordered groups of stories, proposed by the LLM and adjusted by the editor). Then **chapter drafts** from stories with citations, then a **whole-book consistency pass** (names, dates, contradictions, repetition), then the editor, then a PDF for the family.
- Basique can stay closer to "session ≈ chapter" to save editor time, but should still go through the story layer.

### 1.2 Life graph: keep the ledger, cut the graph ambitions

What the graph is actually needed for:

1. **Follow-up questions**: gaps in the timeline, people mentioned but not developed, stories started but not finished.
2. **Consistency**: canonical names, dates, kinship.
3. **Book apparatus**: index of names, mini family tree, timeline page. This is a nice premium differentiator.

None of this needs a graph database, open-ended triple extraction or embeddings. What does matter:

- **Entity registry** per project: person, place, organisation, pet. Each entity has a canonical name, aliases and spoken variants, its relation to the storyteller, a link to the glossary term, and a status (`proposed | confirmed | rejected`). Seed it from the order form glossary. New names extracted from calls are `proposed` until a family member or the editor confirms them.
- **Stories / episodes** (the core unit, see above).
- **Claims**: subject entity, predicate from a small closed vocabulary (born_in, married_to, lived_in, worked_as, child_of, event_at…), object entity or literal, fuzzy time in **EDTF** (ISO 8601-2: `1962`, `196X`, `1962~` for "vers 1962"), confidence, provenance spans, status (`extracted | confirmed | conflicting | rejected`). Contradicting claims are kept side by side and flagged, not overwritten.
- Stick to a closed predicate list. Open-vocabulary triple extraction yields thousands of low-value triples that nobody reviews.

### 1.3 Pipeline: stages and artefacts

Every stage is a pure function `(input artefact ids, prompt@version, model, params) → output artefact`, recorded in `stage_run`.

| #   | Stage                              | Input → Output                                                                                                               | Engine                                         | Notes                                                                                                                  |
| --- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 0   | Ingest                             | LiveKit egress files → `audio_asset` (sha256, channel, duration, codec)                                                      | code                                           | Several files per speaker are possible (reconnects). Also inbound call-back calls with no session.                     |
| 1   | Audio prep                         | per-track → **one 2-channel file** + loudness norm; denoised derivative kept separately for QR clips                         | ffmpeg / RNNoise or DeepFilterNet              | Transcribe bills total duration once for a 2-channel file. Two mono jobs cost about 2×.                                |
| 2   | STT                                | stereo → `transcript_version` (segments + **word timings**)                                                                  | Transcribe / Voxtral / Speechmatics (bake-off) | Custom vocab / context biasing from glossary + Breton gazetteer. Phone audio is 8 kHz narrowband, the main WER driver. |
| 3   | Echo/crosstalk dedupe + cleanup    | raw segments → cleaned segments (disfluencies tagged, not deleted; proper-noun normalisation against registry)               | code + Haiku 4.5 / Sonnet 5.5 low effort       | Keep raw. Cleaning is a _view_, so quotes can be re-aligned to audio.                                                  |
| 4   | Story segmentation + extraction    | cleaned transcript + registry + prior stories → stories, claims, proposed entities, sensitivity tags                         | Sonnet 5.5, structured outputs (strict schema) | Pass the whole project context (cached prefix). No RAG.                                                                |
| 5   | Follow-up questions                | ledger diff → 8–12 ranked questions + "story to finish" prompts for next call                                                | Sonnet 5.5                                     | Feeds v1 relative (printed/SMS cue sheet) and v2 AI interviewer.                                                       |
| 6   | Weekly recap + micro-confirmations | stories of this session → recap + 2–3 quotes + confirmation items                                                            | Sonnet 5.5 + Citations                         | SMS / PWA links.                                                                                                       |
| 7   | Book plan                          | all stories → chapter outline                                                                                                | Opus 5.5                                       | Editor adjusts in UI.                                                                                                  |
| 8   | Chapter drafting                   | stories' source segments (as cited document) + style guide + registry → `chapter_version` (structured blocks with citations) | Opus 5.5 + Citations                           | Quote verifier + unsupported-sentence check after.                                                                     |
| 9   | Book consistency pass              | all chapter versions → issues list (contradiction, repetition, name drift, chronology)                                       | Opus 5.5                                       | Produces issues for the editor, not silent rewrites.                                                                   |
| 10  | Human edit                         | editor UI → `chapter_version(origin=editor)` + diff metrics                                                                  | human                                          | Transcript and audio side by side, with citation jump.                                                                 |
| 11  | Render                             | final versions → Typst (data via JSON) → PDF/X, QR clip export                                                               | Typst CLI                                      | See §2.6.                                                                                                              |

### 1.4 Data model changes (vs current `schema.prisma`)

Current blockers:

- `Transcript.sessionId @unique` and `Chapter.sessionId @unique`: no versions, so you can't re-run STT with another engine or vocab, and you can't keep a chapter's history.
- `Recording @@unique([sessionId, speaker])`: breaks on reconnect or split egress, and there is no place for **inbound "call back when a memory comes"** calls (no session). The welcome kit promises this.
- `TranscriptSegment` has no word-level timings (ADR 0004 dropped them). They are needed for quote → audio alignment, precise QR clip boundaries and transcript highlighting in the editor. Store them as JSONB per segment rather than a row-per-word table.
- `Chapter.content String` + `feedback String`: no structure, no provenance, no diff, no per-span feedback.

Proposed (names are indicative):

```
Call                (id, projectId, sessionId?, direction: OUTBOUND_SCHEDULED|INBOUND_CALLBACK|UPLOAD, startedAt, endedAt, consentAnnouncedAt)
AudioAsset          (id, callId, speaker, kind: RAW|STEREO_MIX|DENOISED, storageKey, sha256, codec, sampleRate, durationMs, derivedFromId?)
Transcript          (id, callId)                                  -- logical
TranscriptVersion   (id, transcriptId, engine, engineVersion, paramsHash (vocab etc.), stageRunId, isCurrent, status, werEstimate?)
TranscriptSegment   (id, versionId, speaker, startMs, endMs, text, cleanText?, words JSONB [{w,s,e,conf}], confidence, flags)
Entity              (id, projectId, kind, canonicalName, aliases text[], relationToStoryteller?, glossaryTermId?, status, confirmedBy?, confirmedAt?)
Story               (id, projectId, title, periodEdtf?, summary, sensitivity text[], status, mergedIntoId?)
SourceSpan          (id, ownerType: STORY|CLAIM|BLOCK, ownerId, transcriptVersionId, startSegmentId, endSegmentId, startMs, endMs)
Claim               (id, projectId, subjectEntityId, predicate (enum), objectEntityId?, objectLiteral?, timeEdtf?, confidence, status, stageRunId)
StoryEntity         (storyId, entityId, role)
FollowUpQuestion    (id, projectId, forSessionId?, text, rationale, sourceStoryId?, status: PROPOSED|ASKED|SKIPPED, stageRunId)
Confirmation        (id, projectId, kind: NAME|DATE|PLACE|KINSHIP, payload JSONB, channel, sentAt, answer, answeredBy, answeredAt)
BookPlan / BookPlanVersion (ordered chapters → story ids)
Chapter             (id, projectId, position, title, currentVersionId)
ChapterVersion      (id, chapterId, n, origin: LLM|EDITOR|FAMILY, parentVersionId?, doc JSONB (block tree w/ citations, quotes, entity marks), stageRunId?, authorUserId?, createdAt)
ChapterDiff         (fromVersionId, toVersionId, patch JSONB, charEditDistance, wordsAdded, wordsRemoved, editorSeconds)
Feedback            (id, chapterVersionId?, storyId?, spanRef JSONB?, text, authorUserId|phone, channel, status)
AudioClip           (id, projectId, audioAssetId, startMs, endMs, denoisedKey, slug (permanent short URL), consent, position in book)
PromptVersion       (id, name, version, sha256, path)             -- mirrors files in repo
StageRun            (id, stage, cacheKey UNIQUE, inputRefs JSONB, promptVersionId, provider, model, params JSONB,
                     status, attempt, outputRef, tokensIn, tokensOut, tokensCached, costUsd, latencyMs, stopReason, error, requestArchiveKey, createdAt)
EvalRun / EvalResult (stageRunId, metric, value, judgeModel?, rubricVersion)
```

Principles:

- **Immutability.** Versions are append-only. "Current" is a pointer. Never update a draft in place.
- **Provenance everywhere.** Every story, claim and chapter block can be traced to segment ids and audio ms. This powers the editor UI, citations, QR clip selection and GDPR erasure ("remove what grandpa said about X").
- **Structured doc, not a markdown string.** Use a ProseMirror/TipTap-compatible JSON or your own block schema with marks: `quote{sourceSpanId}`, `cite{segmentIds}`, `entity{entityId}`, `flag{kind}`. Render to Typst from it, and diff it.
- **Archive the full LLM request and response** (S3, SSE-KMS, lifecycle policy) under `requestArchiveKey`, for replay and debugging.

### 1.5 Orchestration

| Option                                                                                                  | Pros                                                                                                                        | Cons for Memori now                                                                                                                            |
| ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **SQS + NestJS workers + Postgres `stage_run` ledger** (or **pg-boss**/graphile-worker on the same RDS) | Already planned, no new infra; testable in CI on real Postgres; idempotency = UNIQUE(cacheKey); human waits = domain states | You write a small DAG runner and a reconciler (cron that re-enqueues stuck runs)                                                               |
| AWS Step Functions (Standard)                                                                           | Visual, built-in retries, task tokens for long human waits, AWS-native                                                      | Logic split into ASL/CDK; awkward local tests; 256 KB payload (pass refs); human waits are better as domain states anyway                      |
| Temporal                                                                                                | Best-in-class durable code-first workflows                                                                                  | Heavy to self-host (several services + DB) or paid cloud; overkill for a 6-stage DAG                                                           |
| Inngest                                                                                                 | Great TS DX, step functions in code                                                                                         | Cloud SaaS persists step outputs. Those are transcripts of elders (implicit health data), so you'd self-host or keep step outputs as refs only |
| Restate                                                                                                 | Single binary, TS SDK, durable execution, easy self-host on Fargate                                                         | Young ecosystem. Still one more stateful thing to operate                                                                                      |

**Recommendation:** SQS (or pg-boss) plus the ledger.

- `cacheKey = sha256(stage, sorted input artefact ids+hashes, promptVersion.sha, model, params)`.
- A worker first checks for a `SUCCEEDED` row with that key and reuses it. That makes it idempotent and free on re-delivery.
- Downstream invalidation: a new upstream artefact gives a new key downstream. "Re-run everything for project X with prompt v7" is then a query plus an enqueue, and old outputs stay for A/B comparison.
- Use a transactional **outbox** for enqueue, so DB writes and messages don't diverge.
- Concurrency per project = 1 for ledger-mutating stages (stages 4 and 9). Use FIFO message groups on projectId, or a Postgres advisory lock.
- Reassess Step Functions or Restate only if pipelines become long-running multi-day sagas with many external callbacks. Ports make that a swap.

### 1.6 Re-runs when prompts or models change

- Prompts live in the repo (`apps/api/src/pipeline/prompts/<stage>/<name>.v<N>.md` + JSON schema). Their hash is registered in `PromptVersion` on deploy. Models are pinned by exact id in config, never "latest".
- **Never auto-overwrite human-touched artefacts.** If a chapter has an EDITOR version, a re-run creates a new LLM version as a _suggestion_ (3-way diff in the UI). It never replaces the editor's text.
- Shadow mode: run the new prompt/model in parallel on the next N sessions, store both, compare with evals, then switch the pointer.
- Bedrock model lifecycle: Sonnet 5.5 "EOL no sooner than Sept 28, 2027" ([AWS model card](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-anthropic-claude-sonnet-5-5.html)). Books in production at that point need the eval suite to re-qualify a successor. Another reason to build the evals early.

---

## 2. Quality

### 2.1 Keeping the elder's voice

- **Pick a narrative mode per project at order time, and show a sample.** Options: first person "je", lightly edited (the récit de vie convention, most moving); third person with inset quotes (safer for low-quality audio); or mixed. Default to first person for Raconté and Introspection.
- **"Réécriture légère" rules in the style guide.** Remove disfluencies, false starts and repetitions. Keep the elder's lexicon, regionalisms and Breton/Gallo words (gloss them in a footnote or glossary), sentence rhythm and characteristic expressions. Never add emotions, morals or judgements the speaker didn't express.
- **Quote budget.** At least N verbatim passages per chapter (e.g. 3–6). Each is a `quote` mark bound to a `SourceSpan`, and each can become a QR clip candidate.
- **Voice fingerprint.** Each week the extraction stage also collects 10–20 characteristic expressions ("on n'avait pas les sous, mais on avait le temps"). Feed them into drafting as reusable voice anchors. They are not to be paraphrased away.
- **Model choice matters here.** Use Opus 5.5 for drafting. The price gap is cents per chapter, and voice quality is the product.

### 2.2 Avoiding hallucinated facts

1. **Citations by construction.** Pass each story's segments as a `document` with `source: {type: "content", content: [ {type:"text", text: "<seg 812 | JEANNE | 00:14:03> …"} … ]}` and `citations: {enabled: true}`. Responses then carry `content_block_location` → segment index. Citations are available on Bedrock, but are **incompatible with structured outputs** (400), so use them for prose stages and structured outputs for extraction stages.
2. **Quote verifier (code).** Normalise both sides (case, punctuation, apostrophes, disfluency tags), then fuzzy-match each quote against its cited span (token-level ratio ≥ 0.92). On failure: auto-repair by replacing the quote with the actual span text, or flag it.
3. **Unsupported-sentence check.** For each sentence with a factual claim (dates, names, places, numbers, causal statements), a judge (Opus or Sonnet, a different prompt) labels it `supported / partially / unsupported / contradicted` against its cited segments. Unsupported → yellow highlight in the editor. Target: < 2 % unsupported after the pipeline, 0 after the editor.
4. **Closed-world names.** The drafting prompt may only use proper nouns from the entity registry. Any capitalised token not in the registry → flag. This is cheap and catches most STT-induced name corruption.
5. **No gap filling.** Don't let the model invent "context" (historical facts about the era). If the product wants period context ("en 1962, la Bretagne…"), make it a separate, labelled sidebar block type that the editor approves.

### 2.3 Names (the #1 visible error in this product)

- Glossary at order time: 10–20 terms, ideally with optional _phonetic hints_ ("Kerhervé — se prononce Ker-hèr-vé") and relations.
- STT biasing:
  - Amazon Transcribe custom vocabulary for fr-FR, with channel identification and diarisation available in batch.
  - Voxtral Mini Transcribe V2 context biasing takes up to 100 terms, but is "optimised for English; other languages experimental" ([Mistral](https://mistral.ai/news/voxtral-transcribe-2)).
  - Add a **Brittany gazetteer**: INSEE commune names + lieux-dits of the storyteller's département.
- Post-STT name normalisation: candidate spans (capitalised or unknown tokens) → phonetic match (French phonetic algorithm such as Phonex/Soundex-FR plus edit distance) against registry and gazetteer → LLM disambiguation in context → `proposed` entity if no match.
- Family confirmation via micro-confirmations. The editor sees the remaining unconfirmed names as a checklist before the PDF.
- In the book: an index of names (an optional Typst index), checked against the registry.

### 2.4 Sensitive content

Categories to tag at segment and story level (stage 4):

- health (GDPR art. 9);
- third parties named negatively (privacy and defamation risk in a printed book);
- family secrets (illegitimacy, adoption, affairs);
- violence or abuse;
- war or political (Occupation, collaboration, Algeria);
- explicit "off the record" ("ça, ne le mettez pas", "entre nous");
- the order's topics to avoid.

Rules:

- Off-the-record and topics-to-avoid are excluded from drafts by default, and visible to the editor only.
- Others are included but flagged. The editor decides with the project owner.
- Never silently delete. Log the decision.

Model safety classifiers: Sonnet 5.5 has refusal categories including `general_harms`. Memoir content about war atrocities or abuse may sometimes trigger refusals. Handle `stop_reason: "refusal"` in the stage runner: retry with a fallback model (Bedrock exposes fallback credit for Sonnet 5.5 → Sonnet 5, per the model card), log it, and add it to evals. Store detected categories and minimise retention: raw request archives get a lifecycle policy, and a GDPR erasure path uses SourceSpan.

### 2.5 French style

- A style guide prompt plus a **banned-phrase list** of LLM tics in French: "Dans un monde où", "un témoignage poignant", "véritable", "il est important de noter", "Au fil des années", "un voyage", "résilience", stacked tricolons, rhetorical questions, moralising closers.
- Deterministic **typography post-processor**: espaces fines insécables before `; : ! ?` and inside « », apostrophe ’, ellipsis …, numbers ("1962", "les années 60" → "les années soixante" by style choice), capitalisation of titles. Do it in code, not by asking the LLM.
- Tense consistency (passé composé vs passé simple: choose per project; passé composé is closer to oral voice).
- Readability bounds for elderly readers: sentence length, no jargon.

### 2.6 Typst and QR (quality-adjacent, but important)

- **Never interpolate transcript text into Typst source.** Typst markup is code (`#`, `$`, `@`, `<`, `*`, `_` all mean something). Pass content as JSON (`json("book.json")` or `sys.inputs`) and render from data in the template. Otherwise a story containing "#" or "@" breaks or injects into the build.
- QR targets must be **permanent URLs on a domain you own** (`memori.fr/a/xyz` → redirect), never S3 presigned URLs, which expire. Books live 50 years. Plan an export or escrow: a downloadable audio pack for the family, and a commitment to what happens if the company stops.
- QR generation in Typst: packages like `tiaoma` (Zint) are fine. Add a fallback printed short code next to each QR.

### 2.7 Evaluation harness from day one

**North-star metric: editor minutes per final page.** Secondary: proper-noun error rate after pipeline, unsupported-sentence rate, family corrections per chapter, recap engagement.

Golden set (build in December alongside Stage 1):

- **STT set.**
  - 5 × 10 min of real calls: founder's relatives first; consented recordings from presale customers next.
  - Each is hand-corrected (≈1 h of work per 10 min).
  - Metrics: WER, **glossary-term recall** (the metric that matters), proper-noun CER, and timestamp drift.
  - For extra elderly French speech, consider public oral corpora (e.g. ESLO on ORTOLANG, or CFPP2000). Check the licence: many are CC BY-NC-SA, fine for internal evals. They are not phone-band, so downsample to 8 kHz μ-law to simulate the line.
- **Extraction set.** For 5 sessions, annotate stories, entities and the 20 key claims by hand. Metrics: entity P/R, claim P/R, story boundary agreement, duplicate-story merge accuracy.
- **Drafting set.** 5 stories → reference chapters written or edited by the founder. Metrics:
  - Programmatic (every run, free): quote exactness, citation coverage (% of factual sentences cited), closed-world name violations, banned phrases, typography, length vs target.
  - LLM-as-judge (Opus, rubric-versioned): faithfulness per sentence; voice preservation vs source (pairwise, A/B against previous prompt version, position-swapped); French fluency. **Calibrate** judges against founder ratings on 30–50 items (target Cohen's κ ≥ 0.6) before trusting them. Re-calibrate when the judge model changes.
  - Human: for style and voice, the founder or editor does a weekly blind pairwise review of 10 items. That is the final arbiter.
- **Production telemetry as eval data.** Editor diffs (ChapterDiff) are the best training and eval signal you'll ever have. Log editor seconds, edit distance, and categories of edits (name fix, fact fix, style, cut).
- **Tooling:** a TypeScript eval runner in the monorepo (`npm run eval -- --stage draft --prompt v7`). Results go to Postgres/CSV with an HTML report, run in CI on any change under `prompts/` or `pipeline/`. promptfoo is an acceptable shortcut. Avoid platforms that need transcripts uploaded to a third-party SaaS. Cost per full eval run: a few dollars.

---

## 3. Model and vendor strategy

### 3.1 Facts (Nov 2026)

- **Anthropic API list prices.** Opus 5.5 $4/$20 per MTok, Sonnet 5.5 $2/$10, Haiku 4.5 $1/$5. Cache reads $0.20 on Opus/Sonnet 5.5. Batch is −50% on the direct API. Source: Anthropic model table (claude-api reference, cached 2026-09-25), consistent with [finout](https://finout.io/blog/anthropic-api-pricing) for older models.
- **Bedrock EU (verified for Sonnet 5.5).**
  - Geo profile `eu.anthropic.claude-sonnet-5-5`, with eu-west-3 Paris as source and destination. Routes across Frankfurt, Stockholm, Milan, Spain, Ireland and Paris.
  - **No in-region (Paris-only) endpoint, no Batch, no Flex.**
  - Structured outputs and explicit prompt caching (5 min / 1 h) are supported.
  - Source: [AWS model card Sonnet 5.5](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-anthropic-claude-sonnet-5-5.html).
  - Opus 5 has `eu.anthropic.claude-opus-5` with Batch supported ([model card](https://docs.aws.eu/bedrock/latest/userguide/model-card-anthropic-claude-opus-5.html)).
  - **Verify the Opus 5.5 and Haiku 4.5 EU profiles on their model cards before committing.**
- **Geo profiles carry a ~10 % premium over global routing** (secondary sources, e.g. [spheron](https://www.spheron.network/blog/aws-bedrock-pricing-2026-managed-api-cost/); confirm on the [Bedrock pricing page](https://aws.amazon.com/bedrock/pricing/)).
- **Bedrock batch inference.** 50 % off, but min **1,000 records** per job (per AWS docs as cited by [oneuptime](https://oneuptime.com/blog/post/2026-02-12-amazon-bedrock-batch-inference/markdown)). Irrelevant at MVP scale.
- **Claude Platform on AWS** (Anthropic-operated, same-day features). It has EU endpoints, but data is processed outside the AWS boundary and it is not positioned for strict residency ([AWS what's new](https://aws.amazon.com/about-aws/whats-new/2026/05/claude-platform-aws/), [Anthropic regional compliance](https://claude.com/regional-compliance)).
- **STT.**
  - Amazon Transcribe: fr-FR batch with channel identification and custom vocabulary. **A 2-channel file is billed once on total duration** ([pricing](https://aws.amazon.com/transcribe/pricing/)). The list price has historically been ≈ $0.024/min at tier 1 ≈ **$1.44/h**; confirm for eu-west-3.
  - Voxtral Mini Transcribe V2: **$0.003/min ($0.18/h)**, diarisation, word timestamps, context biasing (experimental for FR), EU vendor ([Mistral](https://mistral.ai/news/voxtral-transcribe-2)).
  - Speechmatics: from ~$0.30/h on PAYG per [costbench](https://costbench.com/software/ai-transcription-apis/speechmatics/); verify, and check its French accuracy.
  - Gladia: EU vendor ([comparison](https://eupicks.pages.dev/blog/eu-ai-transcription-comparison)).
  - No public benchmark covers _elderly French on 8 kHz phone lines_. You must run your own bake-off.

### 3.2 Bedrock vs direct API

- **Bedrock EU geo (recommended now).**
  - Data stays in the EU, under the existing AWS DPA, IAM, one bill and one sub-processor. That matters for implicit health data and for B2B buyers (retirement funds, care providers).
  - If palliative care or health-insurance partners require HDS: AWS Paris is HDS-certified, but check whether Bedrock is in HDS scope before promising it.
- **Direct API.** Batch −50 %, newest features first (cache diagnostics, etc.), slightly cheaper than geo routing. But it adds a US-headquartered sub-processor, and its `inference_geo` residency control should be verified for EU before relying on it.
- **Abstraction.** One port, `LlmGateway.run<TOut>(stage: StageSpec, input): Promise<StageResult<TOut>>`, implemented with the **Anthropic TypeScript SDK's Bedrock client** (same Messages API). Switching to the direct API or Claude Platform on AWS is then a config change.
  - Don't adopt LangChain.
  - Don't use Bedrock-only features (Prompt Management, Flows, Agents, Knowledge Bases). They lock in and duplicate what the ledger does.
  - Keep stages **single-shot and stateless** (no multi-turn). That sidesteps preserved-thinking and history-binding constraints on the newest models, and makes caching and replay trivial.
  - A second provider (e.g. Mistral) is only worth wiring when the evals show it wins a stage.

### 3.3 Model per stage

| Stage                                         | Model                                     | Effort | Mode                                  |
| --------------------------------------------- | ----------------------------------------- | ------ | ------------------------------------- |
| Transcript cleanup / name normalisation       | Haiku 4.5 (or Sonnet 5.5 low)             | low    | realtime, structured                  |
| Story segmentation + extraction               | Sonnet 5.5                                | medium | realtime, structured outputs (strict) |
| Follow-up questions                           | Sonnet 5.5                                | medium | realtime                              |
| Weekly recap                                  | Sonnet 5.5                                | medium | realtime + Citations                  |
| Book plan, chapter drafting, consistency pass | Opus 5.5                                  | high   | realtime (stream) + Citations         |
| Judges                                        | Opus 5.5 (different prompt) or Sonnet 5.5 | medium | async, after each stage               |
| (v2) live AI interviewer                      | Haiku 4.5 / Sonnet 5.5 low                | low    | streaming; separate latency budget    |

Prompt caching: put the stable prefix first (system style guide + entity registry + project context) and run a project's stages back to back with the 5-min TTL, or 1 h for drafting sessions. Cache reads cost 10 % of input.

### 3.4 Cost per book (estimate, list prices, EU geo +10 %)

Assumptions: ≈10k transcript tokens per interview hour (elderly French ~110–130 wpm). Thinking tokens ≈ +50 % on outputs. Each chapter is redrafted 1.5× after feedback. Book length ≈ 250 words/page.

|                                                                          | Basique (3 h, 50 p) | Raconté (8 h, 100 p) | Introspection (16 h, 180 p) |
| ------------------------------------------------------------------------ | ------------------- | -------------------- | --------------------------- |
| Per-hour stages (cleanup, extraction, questions, recap, judges) ≈ $0.5/h | $1.5                | $4                   | $8                          |
| Book plan + drafting + consistency (Opus 5.5) ×1.5                       | ~$2                 | ~$4                  | ~$9                         |
| **LLM total**                                                            | **≈ $3.5**          | **≈ $8**             | **≈ $17**                   |
| STT, Transcribe stereo (≈$1.44/h)                                        | $4.3                | $11.5                | $23                         |
| STT, Transcribe 2× mono (avoid)                                          | $8.6                | $23                  | $46                         |
| STT, Voxtral ($0.18/h)                                                   | $0.5                | $1.4                 | $2.9                        |
| Editor (30 min / 2 h / 4 h at ~30 €/h loaded)                            | 15 €                | 60 €                 | 120 €                       |

Takeaways:

- LLM spend is < 5 % of variable cost. **Don't downgrade models to save cents. Spend tokens to save editor minutes**, e.g. a consistency pass or a judge pass that pre-flags issues.
- The brief's "transcription ≈ 0.6 €/h" holds only with Voxtral-class pricing. With Transcribe it is ≈ 1.3 €/h, and double that if the per-track mono files are transcribed separately.
- Batch is not worth the complexity: unavailable for Sonnet 5.5 on Bedrock, a 1,000-record minimum, and savings of cents.

### 3.5 Data residency summary

- Audio, transcripts and the ledger stay in RDS/S3 eu-west-3.
- LLM: Bedrock EU geo (EU regions only).
- STT: Transcribe eu-west-3 or an EU vendor (Mistral FR, Gladia FR, Speechmatics UK/EU; check the DPA and hosting region). Each extra vendor is a sub-processor to list in the privacy policy.
- No third-party eval or observability SaaS receiving transcripts. Self-host, or send only metrics.

---

## 4. Build now vs later

### Now (before or with Stage 2, ranked)

1. **(M) Schema reset before first prod deploy.** Call/AudioAsset (multiple files, inbound call-backs), TranscriptVersion + words JSONB, StageRun ledger + PromptVersion, ChapterVersion with structured doc, ChapterDiff, Feedback, Confirmation. Leave SourceSpan/Story/Entity/Claim tables in place even if v1 only partly uses them. Adding them later is a cheap expand, but changing the cardinality of Transcript/Chapter/Recording is not.
2. **(S) STT bake-off harness on real 8 kHz elder calls.** Transcribe vs Voxtral vs one of Speechmatics/Gladia, scored on WER and glossary recall. Mix tracks to stereo. Decide by data in December, with the 3 real calls from the Stage 1 gate.
3. **(M) Stage runner.** SQS (or pg-boss) workers, content-hash cacheKey, outbox, refusal and fallback handling, request archive, per-project serialisation, prompts as versioned files. No Step Functions or Temporal.
4. **(S) Eval harness v0.** Golden set of 5 sessions; programmatic checks (quote exactness, citation coverage, name violations, banned phrases, typography); one calibrated faithfulness judge; run in CI on prompt changes; log editor diffs from day one.
5. **(M) Story-centric extraction.** Entity registry seeded from the glossary, stories, closed-vocab claims with provenance, follow-up questions. **No pgvector.**
6. **(M) Change the weekly deliverable.** Recap + quotes + micro-confirmations by SMS/PWA, replacing "OK/Correct on a chapter". Redefine the Stage 2 gate as: ≤ X editor minutes/page, < 2 % unsupported sentences, 0 unconfirmed names at PDF time, and recap engagement.
7. **(M) Drafting with Citations + quote verifier + consistency pass** (Opus 5.5) from stories → book plan → chapters.
8. **(M) Editor tool v1.** Structured editor (TipTap) with a transcript and audio side panel, citation jump, flag queue (unsupported, names, sensitive) and timed sessions (editor seconds).
9. **(S) Typst render from JSON data (no string interpolation)**, French typography post-processor, permanent QR short links on your own domain, AudioClip table.
10. **(S) Sensitivity tagging + off-the-record detection** routed to the editor; topics-to-avoid enforced.

### Later

- **(M)** Shadow/A-B prompt rollout tooling and judge re-calibration workflow (when more than one editor exists).
- **(L)** pgvector or an external vector store: only for cross-project search, B2B analytics or "ask the book" features.
- **(L)** Workflow engine (Step Functions or Restate): when multi-day sagas with many external callbacks appear.
- **(M)** Index of names, family tree and timeline pages generated from the ledger (premium differentiator for Introspection).
- **(M)** Fine-tuned STT or self-hosted Voxtral (open weights) if volume and accuracy justify it.
- **(L)** Live AI interviewer reading the question queue and ledger (Stage 4). Its latency budget and model choice are separate.
- **(S)** Batch inference: only if volume reaches thousands of jobs per day and the batch tier exists for the chosen model.
- **(M)** Second LLM provider behind the port, only if evals show a win.

---

## Sources

- [AWS Bedrock model card: Claude Sonnet 5.5](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-anthropic-claude-sonnet-5-5.html) (EU geo profile, no in-region/batch, prompt caching, structured outputs, lifecycle)
- [AWS Bedrock model card: Claude Opus 5](https://docs.aws.eu/bedrock/latest/userguide/model-card-anthropic-claude-opus-5.html)
- [Bedrock cross-region inference support](https://docs.aws.eu/bedrock/latest/userguide/cross-region-inference-support.html)
- [Bedrock pricing](https://aws.amazon.com/bedrock/pricing/) · [Spheron Bedrock pricing 2026 (geo premium)](https://www.spheron.network/blog/aws-bedrock-pricing-2026-managed-api-cost/)
- [Bedrock batch inference how-to (1,000 record minimum)](https://oneuptime.com/blog/post/2026-02-12-amazon-bedrock-batch-inference/markdown) · [Bedrock batch data format](https://docs.aws.amazon.com/bedrock/latest/userguide/batch-inference-data.html)
- [Claude Platform on AWS GA](https://aws.amazon.com/about-aws/whats-new/2026/05/claude-platform-aws/) · [Anthropic regional compliance](https://claude.com/regional-compliance)
- [Anthropic API pricing overview (finout)](https://finout.io/blog/anthropic-api-pricing)
- [Amazon Transcribe pricing](https://aws.amazon.com/transcribe/pricing/) · [Transcribe supported languages](https://docs.aws.amazon.com/transcribe/latest/dg/supported-languages.html)
- [Mistral Voxtral Transcribe 2](https://mistral.ai/news/voxtral-transcribe-2) · [EU transcription comparison](https://eupicks.pages.dev/blog/eu-ai-transcription-comparison)
- [Speechmatics pricing (costbench)](https://costbench.com/software/ai-transcription-apis/speechmatics/)
