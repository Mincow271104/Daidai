# DaiDai 2.0 — Cloud Audio Hardening, Gemini Terms/Privacy Gate, Real A/B Benchmark & End-to-End Deadline

**Execution mode:** One consolidated engineering task for Antigravity Agent  
**Communication:** Report to the Product Owner in Vietnamese; code, comments where appropriate, and all repository evidence documents in English.  
**Repository:** `Mincow271104/Daidai`  
**Prompt prepared:** 2026-12-13 (Asia/Taipei)  
**Priority:** P0 policy/compliance assessment; P1 privacy/logging, real benchmark, total deadline; P2 telemetry, regressions, documentation and native build verification.

---

## 0. Mission and decision context

Continue from the Cloud-Only Audio implementation. Do **not** redesign DaiDai or add unrelated product features. Perform a focused hardening pass based on the findings below, make evidence-backed changes, and leave the system in a state where the Product Owner can make a responsible release decision.

The Product Owner's requirements remain:

1. All AI inference used by the mobile app must use **Gemini Cloud**. There must be no active local LLM, local Whisper, Local GPU discovery, or local inference fallback.
2. Native audio recording on the phone must remain. “Cloud-only AI” does not mean removing the microphone, recorder, audio permissions, recorder lifecycle, VAD, file cleanup, local database, offline phrasebook, exact cache, or other non-AI local features.
3. Preserve the existing stable two-stage Cloud route as the default until real audio evidence proves that One-Call preserves accuracy.
4. One-Call remains opt-in and OFF by default. Do not enable it globally, change the default feature flag, or silently turn it on through migrations.
5. Preserve Taiwan Traditional Chinese, correct Pinyin, Vietnamese/English glosses, speaker direction, terminology, numbers, dates, prices, negation, and source transcript fidelity. A faster but less accurate model is not an acceptable improvement.
6. No fabricated recordings, transcripts, benchmarks, human scores, device screenshots, or QA results.
7. Keep changes isolated in dedicated branches. Never merge into `main`, `master`, or `develop` without explicit Product Owner permission.
8. Keep the work tightly scoped. Do not create a presentation, PDF, YouTube video, marketing page, or unrelated UI redesign in this task.

### Required outcome

- Verify current repository state and prior Agent claims.
- Investigate the current Gemini API terms and usage model as a **release gate**, not merely as a UI copy task.
- Remove speech/transcript leakage from logs and make runtime diagnostics privacy-safe.
- Complete a real, reproducible A/B benchmark runner using the actual production audio code paths, or explicitly document a technical blocker and implement the closest honest usable alternative.
- Add a true overall end-to-end deadline to the Cloud request pipeline, not just individual HTTP timeouts.
- Strengthen telemetry and tests so “one logical inference stage” is not confused with “one HTTP attempt under all fallback conditions.”
- Update the evidence archive, issue register, and final-submission tracker honestly.
- Verify available CI and native build status without duplicating builds unnecessarily.

---

## 1. Repository baseline — verify before editing

The previous Agent reported these exact refs. Treat them as **expected starting points, not unquestionable truth**. Fetch the latest remote refs and verify current branch heads before making changes.

### Code baseline

- Branch: `feat/cloud-only-audio-one-call`
- Commit: `bed102854868e85db5848960a01b25f7e67d4bc9`
- Parent: `1146cb55385041373277d32823476b795d1b813c`
- Parent branch: `fix/bilingual-core-functionality-audit`

Code commit URL:
`https://github.com/Mincow271104/Daidai/commit/bed102854868e85db5848960a01b25f7e67d4bc9`

### Evidence baseline

- Branch: `docs/cloud-only-audio-optimization`
- Commit: `d07b6c6a3b6350b58b5ede2b552a46494099c933`
- Parent: `7756c8e2d77eae7075f7c07bdb853ec93ecf5b0f`

Evidence commit URL:
`https://github.com/Mincow271104/Daidai/commit/d07b6c6a3b6350b58b5ede2b552a46494099c933`

### Previously reported verification / build state

- Ubuntu CI Run `49096144404` was reported `completed / success`.
- iOS workflow Run `49096326976` was `in_progress` at the last independent check performed during review.
- Android EAS preview build ID: `5384d5f6-1eff-44ce-ac68-5774d748e3af`; last Agent report said `IN_PROGRESS`.
- Device acceptance `QA-CA-01..QA-CA-10` was `NOT RUN`.
- Live Gemini benchmark was `BLOCKED` because `GEMINI_API_KEY` and a consented human audio corpus were absent from the Agent environment.

Re-check all these statuses now. Do not reuse an old `in_progress` or `success` statement as a current fact. If a native build is still running, do not dispatch a duplicate build. If it failed, inspect the actual failure before deciding what to do.

### Existing evidence files to inspect and maintain

Under `docs/project-evidence/cloud-only-audio-optimization/`:

- `CLOUD_ONLY_AUDIO_ARCHITECTURE_AUDIT.md`
- `GEMINI_MODEL_AND_API_COMPATIBILITY_MATRIX.md`
- `AUDIO_PIPELINE_BENCHMARK_PROTOCOL.md`
- `AUDIO_PIPELINE_BENCHMARK_RESULTS.md`
- `CLOUD_ONLY_AUDIO_IMPLEMENTATION_REPORT.md`
- `PRODUCT_OWNER_DEVICE_QA.md`
- `ISSUE_REGISTER.md`
- `AI_ASSISTANCE_AND_STUDENT_CONTRIBUTION.md`

Also maintain:

- `docs/project-evidence/final-submission/Project_Evidence_Index.md`
- `docs/project-evidence/final-submission/ENGLISH_PRESENTATION_EVIDENCE_PLAN.md`
- `docs/project-evidence/README.md`

The original execution prompt should remain archived at:
`docs/project-evidence/prompts/DaiDai_2.0_Cloud_Only_Audio_Pipeline_Audit_and_One_Call_Optimization_Prompt.md`

Do not overwrite or delete the historical baseline audit. Add a dated follow-up/hardening report and update existing trackers with links.

---

## 2. Branch and Git governance — mandatory

1. Fetch the latest remote branch refs and inspect the exact HEAD of both baseline branches.
2. Create a new code branch from the verified latest code branch, suggested name:
   `fix/cloud-audio-acceptance-hardening`
3. Create a new evidence branch from the verified latest evidence branch, suggested name:
   `docs/cloud-audio-acceptance-hardening`
4. If the expected baseline heads have moved, inspect their intervening commits and rebase the plan on the actual current heads. Do not reset, force-push, overwrite, or discard anyone's work.
5. Do not commit on the old feature branch, old evidence branch, or a protected branch. Do not merge branches and do not open a PR unless explicitly requested.
6. Keep code changes and evidence changes separated. Code branch contains implementation/tests; evidence branch contains reports/trackers. The evidence report must cite the exact final code commit SHA.
7. Preserve `FINAL_PROJECT_PROPOSAL.md` and all unrelated/untracked Product Owner files. Do not add local secrets, `.env`, recordings, manifests containing sensitive data, credentials, IPA/APK files, or generated caches.
8. Before every commit: inspect `git status`, `git diff --check`, staged paths, and ensure no unrelated file is included. After push, print exact branch names and commit SHAs.
9. Never claim a commit, push, CI, build, or test succeeded unless the command/API result proves it.

---

## 3. P0 — Gemini API Terms, age/use restrictions, region and data-handling release gate

This is a mandatory investigation. Do not treat a privacy notice, checkbox, age gate, or “user supplied their own API key” as automatic proof of compliance.

### 3.1 Re-check official current terms

Start with the current official Gemini API Additional Terms:

- `https://ai.google.dev/gemini-api/terms`

At the time this prompt was prepared, the page redirected to `https://aistudio.google.com/docs/terms` and stated that the terms were effective **March 23, 2026**. Re-open the current live page at execution time and record its actual version/effective date. Do not rely on archived 2023 terms, forum speculation, old model documentation, or a summary from a previous conversation.

The currently surfaced official terms contain these material clauses (verify them again verbatim at execution time):

- API users must be 18 or older.
- The Services must not be used as part of an API Client directed toward or likely to be accessed by people under 18.
- Google AI Studio and Gemini API use is described as being for developers building with Google AI models for professional or business purposes, not consumer use.
- Only Paid Services may be used when making API Clients available to users in the EEA, Switzerland, or the UK.
- For Unpaid Services (including unpaid Gemini API quota), Google may use submitted content and generated responses to provide, improve, and develop products/services and ML technologies; human reviewers may read, annotate and process API input/output; terms say not to submit sensitive, confidential, or personal information to Unpaid Services.
- For Paid Gemini API access, prompts/responses are not used to improve products under the stated terms, but prompts/responses may be logged for a limited period for policy enforcement/safety/legal purposes and may be stored/cached in locations where Google or its agents operate.

Official source link for direct inspection:
`https://ai.google.dev/gemini-api/terms`

### 3.2 Apply the terms to DaiDai — do not hand-wave

DaiDai is a Mandarin-learning mobile application with voice-recording and translation features, a consumer-facing learning use case, BYOK API keys, and potentially broad app distribution. This creates material questions under the clauses above.

Produce a written risk assessment that explicitly answers, with evidence and uncertainty labels:

1. Is the current DaiDai product/use case arguably consumer-facing rather than “professional or business purposes”? Explain why this requires clarification and do not declare it compliant just because it is a school project or BYOK app.
2. Is the app directed toward or likely to be accessed by people under 18? Inspect current app metadata, target audience, store age ratings, marketing text, onboarding, course context and any available product specification. Do not invent an intended user age. If source evidence is absent, label `UNKNOWN — PRODUCT OWNER DECISION REQUIRED`.
3. Does BYOK change who uses Gemini API or the application of Gemini API Additional Terms? Do not assume it does. Explain the direct-client architecture and identify the contracting/API user relationship that needs Google clarification.
4. How can the app distinguish unpaid quota from Paid Services? The runtime code currently calls `generativelanguage.googleapis.com` with a user API key. Do not claim `/models` or a successful `generateContent` call proves the project has active billing. Identify a reliable verification method if one exists for this architecture. If it is not available through the API key, document that limitation.
5. What region restrictions apply to users in Taiwan and any other regions where DaiDai may be distributed? Re-check the official available-regions list. Separately identify the EEA, Switzerland and UK rule requiring Paid Services. Do not infer the user's market from their location; inspect project distribution plans.
6. Treat voice recordings as potentially personal information. Explain the difference between Unpaid and Paid Service handling; do not say that user consent overrides Google’s Unpaid Service restriction on submitting personal information.
7. Identify what written confirmation from Google is needed before public distribution if ambiguity remains.

### 3.3 Release gate decision

Create a clear status in the report and issue register:

- `BLOCKED — GOOGLE TERMS / PRODUCT ELIGIBILITY CLARIFICATION REQUIRED` when the current use case cannot be confidently reconciled with the terms.
- `CONDITIONALLY CLEAR — SUBJECT TO SPECIFIED CONTROLS` only if the primary official terms clearly permit the intended product and the necessary controls can be reliably enforced.
- `NOT APPLICABLE TO THIS LIMITED INTERNAL TEST` only for a clearly bounded personal/internal test, with the limitation documented. This status must not be used to imply public-release eligibility.

Do not “solve” this through an arbitrary birthday checkbox, an adult-only switch, or a generic disclaimer without authoritative support. Do not silently change the app's target market or product positioning. Do not send a question to Google or create an account on behalf of the Product Owner. Draft a concise, precise list of questions the Product Owner can send to Google for written clarification.

### 3.4 Privacy UX and safe default behavior

Independently of the legal conclusion, inspect whether users are clearly told that recording audio may be uploaded to Google Gemini Cloud for transcription/translation.

Implement a localized, plain-language disclosure at an appropriate point before first Cloud audio upload (and retain an accessible version in Settings/Privacy):

- Clearly state that audio is sent to Google Gemini Cloud for the requested processing.
- Explain that data handling differs between Unpaid and Paid Gemini API services using careful, accurate language and link users to Google's current terms/privacy page.
- Tell users not to submit sensitive, confidential, or third-party voice content without appropriate permission/rights.
- Do not claim that all audio is “never stored”, “never reviewed”, or “never used for training”.
- Do not claim the app can verify a user's Google Cloud billing status unless an actual supported and reliable mechanism is implemented and tested.
- Make the disclosure bilingual in `src/i18n/en.ts` and `src/i18n/vi.ts`.
- Preserve accessibility, avoid dark patterns, and make the choice understandable.

**Important:** a disclosure/consent UI is a transparency measure, not a legal cure. If the Gemini terms create an unresolved release blocker, keep that status visible in evidence and do not call the app release-ready.

Do not upload real human voice recordings for benchmark/testing through an Unpaid Service if the terms prohibit submitting personal information. Use an appropriate Paid Service with active billing and suitable rights/consent, or a genuinely non-personal test corpus if verified appropriate. Do not guess whether an audio sample is personal information.

---

## 4. P1 — Remove all user speech/transcript leakage from logs

The review found remaining console output in `src/services/api.ts` that can include speech or cached phrase content. Examples observed on `feat/cloud-only-audio-one-call` include:

- The `targetLang === 'zh'` STT hallucinated-Vietnamese guard logs the raw `text` in a warning.
- Offline Phrasebook and Exact Cache fast-track logs can print matched Chinese/phrase content.
- Additional screen/service logs may include raw messages, translations, prompts, exception payloads, URIs, or API transport details.

### Requirements

1. Search the entire active app source for `console.log`, `console.warn`, `console.error`, `console.debug`, logger wrappers, thrown error serialization and diagnostic construction.
2. Remove speech text, translated text, prompt text, Base64 audio, local file URIs, API keys, Bearer tokens, request headers, raw provider response bodies, and user-identifying content from runtime logs.
3. For expected control flow, log only safe categorical information, such as:
   - task label;
   - model ID (if safe and useful);
   - status/error category;
   - latency and retry counters;
   - non-sensitive guardrail code/count.
4. Avoid serializing full `Error` objects or provider payloads if they can contain request/response information. Add a small safe error sanitizer if needed.
5. Do not weaken or remove Taiwan Guardrails. Preserve error visibility through safe error codes/categories.
6. Ensure the Copy Report output remains an allowlisted, sanitized report. Review every report field, not just the formatter's comments.
7. Add automated tests using sentinel strings such as `PRIVATE_TRANSCRIPT_SENTINEL`, `PRIVATE_TRANSLATION_SENTINEL`, `PRIVATE_AUDIO_URI_SENTINEL`, and `PRIVATE_API_SECRET_SENTINEL`; assert none appear in captured console output or formatted diagnostics.
8. Tests must verify that diagnostics do not persist raw audio, transcript, translation, URI, prompt, API key, bearer token, or HTTP headers.
9. Do not merely replace the word “GPU” or hide logs in production while leaving sensitive content in debug logging.

Update documentation to state the exact telemetry fields collected and the fields explicitly excluded. Do not make a privacy claim stronger than the implementation.

---

## 5. P1 — Complete a REAL executable A/B benchmark (not just preflight)

### 5.1 Current problem to fix

The previous `scripts/benchmark-audio-pipeline.ts` currently provides useful metric functions (`computeCer`, `computeTokenWer`, `computePercentile`, `summarizeVariantMetrics`) and a dry-run preflight. However, its `--live` path currently:

1. Checks for `GEMINI_API_KEY`.
2. Checks whether the manifest file exists.
3. Loads the manifest.
4. Prints `LIVE_PREFLIGHT_OK` and a note that execution must occur in a compiled Node/Expo harness.

It does **not** execute a Gemini request, invoke the A/B production pipelines, measure actual latency, collect model/HTTP attempts, compute metrics for generated results, or write a benchmark result file. Do not retain claims that the runner implements A/B execution until it truly does.

### 5.2 Preferred architecture: reuse production code, avoid a fake parallel implementation

Design the benchmark so it measures the same production prompt builders, schemas, validation, guardrails, model routing, fallback logic and transport as the app.

Preferred option:

- Build a debug/QA-only benchmark entry point or developer-only test screen/module inside the app that invokes the actual production functions using local audio fixtures. It must be excluded from normal consumer navigation and release behavior unless intentionally activated in a QA build.
- Or extract a clean, shared, platform-neutral pipeline module that both app and Node runner genuinely use. Do not copy/paste prompts and validators into a second implementation that can drift.

If neither is safe/feasible within scope, explain why and implement a concrete, executable runner for the supported part. A preflight-only script must be named and documented as preflight-only; do not label it a working benchmark runner.

### 5.3 A/B variants and what exactly is being measured

Use these variants, with explicit separation between immediate-result latency and background quota/cost:

**A — Cloud two-stage baseline**

- Home: Gemini Cloud STT -> existing offline phrasebook/exact cache path -> Gemini text analysis/translation when required.
- Conversation: Gemini Cloud STT -> existing first-pass translation/cache/phrasebook path.
- For fair immediate-result latency, background enrichment must be off during the primary A/B measurement. Run a separately labelled secondary measurement with the normal Background Pass 2 policy and report its extra HTTP calls/token usage.

**B — Cloud One-Call candidate**

- Home: actual production `processAudioOneCall()` / `AUDIO_ANALYSIS_SCHEMA` route.
- Conversation: actual production `translateAudioTurnOneCall()` / `CONVERSATION_AUDIO_ONE_CALL_SCHEMA` route.
- No automatic Background Pass 2. Record that it has been intentionally excluded from this path.

**Optional C — dedicated transcription control**

- Only include if an official, supported Gemini Developer API endpoint/model and auth path is confirmed for the same BYOK architecture.
- Do not include Vertex AI examples if the app only supports Developer API keys. Do not silently add a service-account backend or paid infrastructure.
- Treat dedicated transcription plus translation as a two-stage control, not as One-Call.

### 5.4 Logical calls vs actual HTTP attempts — report honestly

A production `callGemini()` logical call can retry multiple candidate models and/or keys after errors. Therefore:

- Distinguish **logical pipeline inference stages**, **successful generation calls**, **actual outbound `generateContent` HTTP attempts**, **model discovery `/models` requests**, and **retries/fallbacks**.
- A normal successful One-Call path can be one multimodal inference stage, but it is not guaranteed to be exactly one HTTP POST when fallback is triggered.
- Do not label `logicalCallCount = 1` as “exactly one HTTP request”.
- Report the first successful model, all attempted model IDs (without keys), request count, retry count, provider status, and whether a fallback was needed.
- Count actual transport attempts from the centralized transport instrumentation, not by estimating from UI calls.
- Ensure preflight model-list calls are distinguished from generation calls.

### 5.5 Corpus and sample design

Minimum evaluation corpus: 30 consented recordings from eligible adult speakers, only where the selected service terms and consent/privacy conditions permit their use.

Suggested balance:

- 15 Vietnamese/English/mixed-language “me” turns.
- 15 Taiwan Mandarin “partner” turns, with the speaker's informed consent.
- Include short utterances, long multi-clause phrases, code-switching, business/technical terms, Taiwan colloquial phrasing, numbers, dates, prices, negation/corrections, names and noisy/quiet audio.
- Include silence/unclear audio only if the sample can be collected and processed in a manner permitted by the relevant terms and consent. Do not fabricate a transcript for silence.

Each manifest entry should contain only necessary metadata:

- stable anonymized sample ID;
- local relative audio path;
- pipeline (`home` or `conversation`);
- speaker direction (`me` or `partner`) where applicable;
- selected field/topic;
- language mode;
- duration;
- exact human-verified reference transcript;
- optional high-risk tags;
- consent/rights status and evaluator notes without real names.

Keep audio and any manifest containing personal data local and gitignored. Never commit audio, reference transcripts, or the populated local manifest. The repository may contain only an empty template/schema and documentation.

Do not invent or synthesize reference transcripts. A reference transcript must be human checked against the actual audio. If the corpus is unavailable, report `BLOCKED — NO APPROVED HUMAN AUDIO CORPUS` and do not produce fabricated metrics.

### 5.6 Benchmark methodology

- Run A and B on the exact same sample audio.
- Use paired comparisons. Randomize/balance whether A or B runs first to reduce order/network bias.
- Record cold-start and warm-start separately; do not mix them in one percentile.
- Repeat each variant/sample sufficiently to identify unstable latency and fallback behavior. Document the number of repetitions and avoid overstating small-sample percentiles.
- Keep field, language, speaker direction, model profile, network, device and audio file constant within a matched comparison.
- Run Home and Conversation categories separately; do not combine them into a misleading single accuracy number.
- Report cache/phrasebook hits separately. A cache hit is not a live Gemini quality result.
- Report primary immediate-result latency and secondary full/background completion/quota usage separately.
- Do not compare model call counts from mocks with live accuracy measurements.

### 5.7 Metrics and quality review

At minimum report:

**Performance**

- stop-to-result end-to-end latency P50/P90;
- per-stage latency: audio validation, encoding, capability discovery, Gemini request, retry/fallback, postprocessing, persistence where relevant;
- actual request counts separated into discovery and generation;
- successful model and fallback chain;
- input audio duration/approximate bytes;
- token usage where provider returns it;
- errors/timeouts/empty results.

**Speech/transcription**

- Traditional Chinese CER (clearly document normalization rules);
- Vietnamese/English token WER (clearly document tokenization; preserve diacritics and meaningful code-switch tokens);
- Taiwan terms, proper names, dates, numbers, currency and negation accuracy;
- silence/unclear-speech false-positive/hallucination count.

**Translation/learning fields**

- semantic fidelity and speaker direction (`me` vs `partner`);
- Taiwan Traditional Chinese purity (zero Simplified leakage according to the validated guardrail, while preserving Latin acronyms/code-switch text);
- tone-marked Pinyin presence and alignment;
- Vietnamese and English gloss correctness;
- chunks reconstruct exactly the target sentence when chunks are supplied;
- required schema fields completeness;
- terminology and field/topic relevance.

**Human review**

- Use a blind paired review where practical: reviewer should not know which output is A or B.
- Score each sample on a 1–5 rubric for meaning, Taiwan phrasing, Pinyin, VI/EN glosses and overall usefulness.
- Record reviewer role/qualification without exposing unnecessary personal details.
- Critical errors must be listed individually; an average score cannot hide a mistranslated negation, amount, date or name.

### 5.8 Acceptance gate before enabling One-Call by default

Do not change the default OFF state unless all are measured and pass:

- Zero critical semantic errors for negation, numbers, dates, money/amounts, proper names and speaker-direction errors.
- Chinese CER regression is no worse than +1.0 percentage point vs matched A baseline (clearly state absolute vs relative difference).
- Human translation score is no more than 0.2 points below A on the 5-point scale.
- Taiwan Traditional Chinese, Pinyin and VI/EN gloss completeness are not materially degraded.
- Silence/unclear samples do not trigger fabricated sentences beyond the agreed baseline threshold.
- Stop-to-result P50 and P90 are meaningfully better, not merely one sample faster.
- Normal generation request count and total token/quota impact are reported accurately.
- No release/compliance blocker remains.

If any gate is missing or failed, keep One-Call OFF by default. Product Owner alone decides whether to change that default.

### 5.9 Benchmark outputs

The working tool must produce a machine-readable local result (`.json` and/or `.csv`) and a human-readable Markdown result with:

- run timestamp, commit SHA, device/runtime, OS, network class, service billing/service class confirmation method (do not expose credentials), model/profile versions;
- corpus count and language distribution;
- methodology and exclusions;
- A/B paired results by flow and by language;
- request counts and fallback rates;
- P50/P90 by cold/warm and primary/secondary path;
- CER/WER and human scores;
- error cases and confidence limitations;
- clear `PASS`, `FAIL`, or `BLOCKED` for every acceptance gate.

Never commit raw audio, personal data, API keys, or unredacted diagnostics. A sanitized aggregate result may be committed only after the privacy review confirms it contains no personal information.

---

## 6. P1 — Add an overall end-to-end deadline across fallback and model discovery

### 6.1 Current problem

`GEMINI_TASK_PROFILES` currently contains timeout values such as 11, 12 and 14 seconds. These are per-request settings. `callGemini()` may iterate across models and API keys, and `getAvailableModelsForKey()` performs model capability discovery. Thus the total time for one user action can exceed the nominal profile timeout.

Do not describe `timeoutMs: 12_000` as a 12-second end-to-end guarantee.

### 6.2 Required design

Implement a task-level overall deadline/budget, using the app's supported React Native/Expo runtime primitives and a monotonic elapsed-time source where available.

- Each task profile should define or resolve an overall budget appropriate for its user-facing purpose, distinct from the per-attempt cap.
- Before model discovery, every key rotation, each model attempt, every retry/backoff, response parsing/repair and optional secondary operation, calculate the remaining budget.
- Do not start a new attempt when no meaningful budget remains.
- Bound each HTTP attempt by `min(perAttemptTimeout, remainingBudget)`.
- Propagate cancellation/abort safely where supported; ensure timer/listener cleanup on success, failure and cancellation.
- Keep one consistent total deadline across model and key fallbacks. Do not restart the timer for each model/key.
- Capability discovery must consume the same task budget or use a warm cached result. Do not let a cold `/models` request silently exceed the caller's end-to-end deadline.
- Avoid indefinite or excessive key/model rotation. Use a maximum attempt policy in addition to the total deadline.
- Return a stable, localized, typed timeout/deadline error category. Ensure UI `isProcessing` resets, recorder state recovers, temporary recording files are cleaned up, and no late response updates a disposed screen or stale session.
- Do not start hidden automatic background requests after the user-facing deadline or after a task has been cancelled.
- Do not turn an overall deadline into an excessively short timeout that harms audio quality or causes unnecessary fallbacks. Derive budgets from actual user experience and later live telemetry; document chosen defaults and rationale.

### 6.3 Tests required

Add deterministic fake-clock/fake-fetch tests that cover:

1. Primary model succeeds before deadline.
2. Primary model times out and fallback succeeds with remaining budget.
3. Multiple fallbacks would exceed budget; no new request begins after expiry.
4. Model capability discovery consumes budget and does not exceed the caller's deadline.
5. API key rotation cannot reset the budget.
6. 429 retry-after longer than remaining budget stops promptly and returns a typed deadline error.
7. Abort/error cleanup runs in `finally` and does not leave timers/listeners active.
8. User cancellation / screen unmount / session switch prevents stale UI writes where applicable.
9. One-Call success and failure paths obey the same total deadline.
10. Diagnostics accurately record total latency, attempts and deadline category without storing sensitive content.

Report actual total deadline configuration and worst-case bound. If a hard bound cannot be guaranteed due platform/network stack behavior, explain precisely what is and is not bounded.

---

## 7. P2 — Telemetry correctness and call accounting

Review `src/services/diagnostics.ts`, `src/services/geminiTransport.ts`, `src/services/api.ts`, `HomeScreen.tsx` and `ConversationScreen.tsx`.

### Required distinctions

- user action / audio turn;
- logical inference stage;
- actual outbound `generateContent` HTTP attempt;
- `/models` capability-discovery request;
- successful provider response;
- retry/fallback;
- cache/phrasebook short-circuit;
- optional Background Pass 2.

### Required end-to-end spans

Add an explicit turn/request ID (opaque random ID, no content-derived ID) to connect spans belonging to the same recording, where safe and maintainable. Measure from the user's recording-stop callback to the point that the user-visible result is ready. Keep persistence/optional background enrichment separate so the UI latency is not inflated or ambiguously reported.

For Conversation, separately measure:

- stop-to-first-result displayed;
- database/session persistence if not part of first result;
- optional Background Pass 2 completion and its requests/tokens.

For Home, measure:

- stop-to-transcript/result displayed;
- validation/encoding/model discovery/requests/postprocess as separate spans;
- database/vocabulary persistence if applicable.

Ensure all span values are monotonic/non-negative, bounded, sanitized, and associated with the correct turn. Do not infer stage durations from `latencyMs` if the timer wasn't measuring that stage.

### Copy Report

- Continue to provide the Copy Report action in Settings.
- Include the distinctions above with stable field names.
- Report actual request count and fallback attempts, not only `logicalCallCount`.
- Keep the report useful but privacy-minimal; no transcript, translation, prompt, audio, URI, key, bearer token or raw headers.
- Include app version/build, OS/device only if safely available and useful; disclose what is exported.
- Add tests for formatting and privacy exclusions.

---

## 8. P2 — Re-audit One-Call quality and schema contracts

Review the two One-Call flows and schemas:

- `processAudioOneCall()` with `AUDIO_ANALYSIS_SCHEMA`.
- `translateAudioTurnOneCall()` with `CONVERSATION_AUDIO_ONE_CALL_SCHEMA`.

Check the full real product contract, not just whether mocked responses parse.

### Required verification

1. `transcribed_text` / `spoken_text` must represent the actual source speech, not a translation or model explanation.
2. `translation_tw` must be natural Taiwan Traditional Chinese appropriate to the speaker direction and context.
3. Pinyin must align with the Chinese output and use tone marks; handle Latin acronyms and English code-switching without inventing Pinyin for Latin text.
4. Vietnamese and English glosses must be present where the selected flow requires them and must preserve meaning.
5. Speaker direction (`me` vs `partner`) must remain correct.
6. Preserve user-selected field/topic and allowed conversation context; do not leak previous unrelated session content.
7. Chunks must be validated; when concatenated after normalization, they must reconstruct the target Chinese sentence if that is the schema contract.
8. Validate terminology arrays, duplicate elimination and field relevance.
9. Preserve Taiwan Traditional Chinese guardrails, but do not damage Latin terms, numbers, symbols, product names or legitimate mixed-language utterances.
10. For silent/near-silent/noisy audio, return a typed no-speech/unclear result rather than hallucinating a likely phrase.
11. Invalid/partial output must fail safely; do not silently show blank translations as success.
12. Ensure no additional `analyzeBackgroundSecondPass()` is triggered in One-Call mode.

### Regression suite

Add/extend tests for:

- Vietnamese -> Taiwan Chinese, short and long;
- Taiwan Mandarin -> Vietnamese and English;
- Traditional Chinese with common Simplified variants;
- terms such as `LINE Pay`, `API`, `deploy`, `server`, `Slack`, and domain vocabulary;
- names, numeric dates, times, currencies, quantities, negation and corrections;
- short one-word conversation replies;
- code-switching and punctuation;
- empty audio, clipped audio, silence and malformed model JSON;
- schema completeness and Pinyin/chunk relationship;
- one-call default OFF, explicit ON and persisted setting behavior;
- no Background Pass 2 in One-Call mode;
- two-stage fallback and cache/phrasebook behavior remains unchanged;
- no unintended local AI requests from all voice features.

Mocks can verify contracts and request accounting. Clearly label them as mocked; they do not establish live recognition accuracy.

---

## 9. P2 — Model routing and API compatibility checks

Review current `GEMINI_TASK_PROFILES`, model capability cache and `resolveSupportedThinkingLevel()`.

1. Re-open current official Google model/API documentation for each configured model and relevant capability:
   - exact model ID and lifecycle;
   - Developer API vs Vertex AI endpoint;
   - audio input support on the exact `generateContent` surface;
   - structured JSON output / `responseSchema` support;
   - Thinking levels supported;
   - sampling parameter deprecations;
   - region/availability requirements;
   - billing/free-tier status.
2. Do not conflate `gemini-transcribe-1` or any Vertex AI transcription feature with the app's current BYOK Developer API architecture. Only include it if the exact endpoint and auth model is officially supported for this app without adding unapproved infrastructure.
3. Model discovery via `/models` currently filters by `supportedGenerationMethods` including `generateContent`. That does not by itself prove audio modality, structured output compatibility, free-tier availability, acceptable language quality or low latency. Do not call this a comprehensive capability proof.
4. Prefer a short, explicitly curated fallback chain with official source evidence and an actual smoke test where permitted. Do not add models merely because their names appear in `/models`.
5. `EXPO_PUBLIC_GEMINI_MODEL` must not allow a model that is unknown, ineligible, deprecated, or incompatible to silently become the preferred audio model. Validate against the authoritative catalogue and task-specific requirements.
6. Keep task routing separate from AI Chat reasoning profiles. Do not reduce AI Chat reasoning quality accidentally while optimizing audio.
7. Keep `temperature`/Thinking parameters correct for each exact model. Do not rely on a broad string prefix when official model-specific capability is available.
8. Document last verified date and exact source URL for each material claim. No “latest” claims without rechecking.

If any model is only conditionally verified, mark it `UNVERIFIED` or `REQUIRES LIVE SMOKE TEST`, not `COMPATIBLE`.

---

## 10. Build and release validation

After code changes:

1. Run `git diff --check`.
2. Run `npx tsc --noEmit`.
3. Run the full `npm test` suite.
4. Run applicable Python server tests (`tests/test_gpu_auth.py`, `tests/test_gpu_server_concurrency.py`) if their archived server tests remain in CI.
5. Run `npx expo-doctor`.
6. Run `npx expo install --check`.
7. Run `npx expo config --type public`.
8. Run secret/privacy scanning on the diff and staged files. Search for audio/transcript sentinel values and likely secret patterns.
9. Verify `npm test` counts and suite names from actual terminal output. Fix any discrepancy between report and actual count.
10. Push code branch and inspect CI run triggered for that exact HEAD SHA. Record job status and conclusion.
11. Check existing Android EAS and iOS Actions builds. Trigger new ones only if needed and only once the final code commit exists. Do not report `built` when a workflow merely started.
12. Record APK/IPA status and artifact link only after confirmed `success`/`FINISHED`. A successful unsigned IPA workflow is not equivalent to a signed, installable App Store build. State signing/installability honestly.
13. Physical-device QA remains `NOT RUN` until the Product Owner actually installs and tests it. CI success does not equal device acceptance.

---

## 11. Required evidence deliverables (English)

Create a dated follow-up folder:

`docs/project-evidence/cloud-audio-acceptance-hardening/`

Create these documents:

1. `CLOUD_AUDIO_HARDENING_IMPLEMENTATION_REPORT.md`
   - summary, verified baseline, exact code changes, test evidence, remaining risks, known limitations.
2. `GEMINI_API_TERMS_AND_PRODUCT_ELIGIBILITY_ASSESSMENT.md`
   - current official terms/effective date, direct quotes limited to necessary short excerpts, product facts inspected, BYOK implications, unpaid/paid data handling, age/consumer-use/region analysis, unknowns, release gate status, questions requiring written Google clarification.
3. `PRIVACY_AND_DIAGNOSTICS_REVIEW.md`
   - every class of runtime data, what can be logged/exported, what is excluded, consent/disclosure UX, tests proving exclusions, residual risk.
4. `AUDIO_PIPELINE_AB_BENCHMARK_RUNBOOK.md`
   - exact executable command/QA steps, required manifest schema, consent/terms preconditions, sample requirements, variants, methodology, metrics and acceptance gate.
5. `AUDIO_PIPELINE_AB_BENCHMARK_RESULTS.md`
   - actual results only. If no permitted real corpus or paid/eligible API environment is available, use `BLOCKED / NOT RUN` and provide no fake numbers.
6. `END_TO_END_DEADLINE_DESIGN_AND_TEST_REPORT.md`
   - budget values/rationale, deadline propagation, fallback/abort behavior, tests and measured upper-bound caveats.
7. `PRODUCT_OWNER_DEVICE_QA.md`
   - update the existing Cloud-only QA checklist or create a linked follow-up checklist. Preserve `NOT RUN` until real device evidence exists.
8. `ISSUE_REGISTER.md`
   - update statuses and owners; do not close P0 compliance or live benchmark issues without proof.
9. `AI_ASSISTANCE_AND_STUDENT_CONTRIBUTION.md`
   - update the existing disclosure or create a dated addendum, distinguishing Product Owner decisions from AI-generated implementation and actual validation.

Update `Project_Evidence_Index.md`, `ENGLISH_PRESENTATION_EVIDENCE_PLAN.md`, and `docs/project-evidence/README.md` with the follow-up folder, exact code commit SHA, exact CI run, and accurate pending statuses.

Evidence documents must not contain secrets, raw speech, full prompts with user content, private audio, or unredacted user diagnostics.

---

## 12. Definition of Done and stop conditions

### Implementation Done — all must be supported by evidence

- [ ] Branches created from verified current refs; protected branches untouched.
- [ ] Current official Gemini API terms inspected and product eligibility assessment written.
- [ ] Release gate status explicitly set; unresolved age/consumer-use/billing questions are not silently waived.
- [ ] User speech/transcript/prompt/secret leakage removed from runtime logs and covered by automated sentinel tests.
- [ ] Cloud audio disclosure/Privacy UX added accurately in Vietnamese and English, without overstating compliance.
- [ ] A/B benchmark executes actual production pipelines, or the remaining technical blocker is documented with the tool correctly labelled as preflight-only.
- [ ] Logical stages, actual HTTP attempts, discovery calls and fallbacks are accounted for separately.
- [ ] An overall deadline is propagated across model discovery, retries, model/key fallback and cancellation.
- [ ] One-Call stays OFF by default.
- [ ] Mocked regression tests cover new deadline/privacy/call-accounting and existing bilingual invariants.
- [ ] TypeScript, npm test, Python, Expo and CI outcomes recorded from actual results.
- [ ] Native builds are accurately marked pending/success/failed; no duplicate build unnecessarily started.
- [ ] Evidence docs updated and linked from the central index.
- [ ] No raw audio, user transcript, key, generated artifact or unrelated user data committed.

### Stop conditions

Stop and report without pretending completion if:

- The latest branch state is inconsistent or contains unknown user changes.
- An official API requirement cannot be reconciled with the product's intended audience/use. Mark the public release `BLOCKED` and draft questions for Google.
- No approved human audio corpus or permitted service class is available. Keep live benchmark `BLOCKED`.
- The benchmark cannot safely reuse production code. Do not fabricate a second implementation and call it equivalent.
- A total deadline cannot be made reliable under React Native networking constraints. Document exact limits rather than claiming a hard guarantee.
- A code change breaks an existing recorder, cache, offline, bilingual, database or save/restore invariant.

Even if one stop condition occurs, finish safe independent tasks, collect evidence, and report remaining blockers clearly. Do not ask the Product Owner to repeat information already in this prompt.

---

## 13. Final handoff format (Vietnamese)

At completion, provide a Vietnamese handoff with these sections:

1. **Kết luận:** what is complete, what is not, and whether public release remains blocked.
2. **Terms/Privacy gate:** exact current Google terms conclusion, source links, uncertainties, and whether written clarification is needed.
3. **Code changes:** concise file-level summary and behavior changes.
4. **Benchmark:** whether it truly executes; exact command; live or mocked; actual results or why blocked.
5. **Deadline:** total budgets, fallback limits, and failure behavior.
6. **Verification:** exact test outputs, CI link/run ID, native build IDs/statuses.
7. **Git:** code branch + SHA, evidence branch + SHA, confirm no protected branch merge.
8. **Remaining Product Owner actions:** only concrete actions that genuinely require the Product Owner (for example terms clarification, permitted BYOK environment, consented recordings, phone QA).
9. **Academic evidence:** list the new files and central index links.

Use these labels consistently:

- `PASS` — directly executed and passed.
- `IMPLEMENTED — NOT LIVE VERIFIED` — code exists but no live evidence.
- `MOCKED CONTRACT PASS` — mocks only.
- `BLOCKED` — required dependency unavailable or unresolved.
- `NOT RUN` — not executed.
- `FAIL` — executed and failed.

Never convert `BLOCKED`, `NOT RUN`, or `MOCKED CONTRACT PASS` into `PASS` through wording.

**Final engineering principle:** Cloud-only is the required architecture; One-Call is an optimization experiment, not a correctness requirement. Privacy, eligibility, accurate Taiwan Mandarin learning output, predictable failure behavior, and truthful evidence take precedence over reducing API calls.
