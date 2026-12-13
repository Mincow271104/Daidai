# DaiDai 2.0 — Cloud Audio Benchmark, Privacy, and Evidence Correction Prompt

**Execution mode:** One consolidated engineering/audit task for Antigravity Agent  
**Repository:** `Mincow271104/Daidai`  
**Working language:** English for code, tests, commit messages, and evidence documents; Vietnamese for the final handoff to the Product Owner  
**Reference date:** 2026-12-13 (Asia/Taipei)  
**Priority:** Correctness and evidence integrity before feature expansion  
**Release posture:** Experimental One-Call remains OFF; product eligibility remains BLOCKED pending authoritative clarification

---

## 0. Mission and Expected Outcome

Continue the Cloud-Only Audio hardening work from the already-pushed implementation. This task is **not** a new feature-development cycle and is **not** permission to promote One-Call, distribute the app, change the target audience, enable paid billing, or merge into a protected branch.

Your task is to independently verify and correct the issues found in the handoff review of commit `fc118002a950f1c4a9602b97508eb7c4e6f06a33`:

1. **Privacy/logging:** `sanitizeErrorForLog()` currently preserves arbitrary `Error.message` / string content after only pattern-based redaction. A transcript, translation, prompt fragment, audio path, or other private value embedded in an error message can therefore survive the sanitizer. Replace this with a genuinely safe, allowlisted diagnostic representation and test it with adversarial sentinel values.
2. **Benchmark validity:** The Home benchmark path calls an optional `validateAnalysisResult` that is not exported by `src/services/validators.ts`, then falls back to `res?.items?.length >= 0`. That fallback accepts an empty array and is not a meaningful schema validation. `referenceTw` is currently present in the manifest but is not used to score translation output. High-risk tags are recorded but not evaluated. Correct the measurement contract so it cannot silently report false validation or imply translation quality that was never measured.
3. **A/B experiment integrity:** Clarify and correct the meaning of `executionOrder`; record the actual paired order unambiguously. The runner labels every row `cacheState: 'cold'` while the baseline production flow can still hit `offline_phrases` and other local fast paths. Report real cache/phrasebook outcomes and create separate, clearly labelled production-realistic and controlled Cloud comparison interpretations where appropriate. Prevent one variant from contaminating the other through writes to shared caches.
4. **Disclosure acknowledgement lifecycle:** Replace the unversioned boolean-only acknowledgement with a versioned disclosure acknowledgement where appropriate, and audit pending-promise cleanup on screen unmount / concurrent requests. An acknowledgement is transparency evidence only; it is not proof that the application is eligible under Google’s terms.
5. **Deadline and cancellation confidence:** Re-audit the new overall deadline implementation end-to-end, including audio preparation, model capability discovery, API-key initialization, model/key fallback, retry-without-thinking, Retry-After waits, foreground two-stage calls, screen unmount/session changes, and optional background enrichment. Fix only demonstrated gaps; do not claim more than tests prove.
6. **Course evidence:** Preserve all useful implementation and evaluation evidence for the final course submission. Maintain a precise boundary between source-code facts, mocked tests, live API evidence, human acoustic evaluation, and physical-device QA. Never fabricate recordings, screenshots, live outputs, human ratings, benchmark numbers, or legal/product eligibility conclusions.

**Desired outcome:** A narrow corrective code branch, a separate evidence branch, reproducible automated tests, an accurate benchmark runbook, transparent issue statuses, and a final Vietnamese report that states exactly what is verified and what remains blocked.

---

## 1. Product Owner Decisions — Non-Negotiable

Treat the following as explicit requirements, not suggestions:

- DaiDai uses **Gemini Cloud for all AI inference**. Do not reintroduce local Whisper, local GPU inference, local Qwen, local model discovery, or LAN server fallbacks.
- Local microphone capture, recording lifecycle, audio file handling, playback, VAD/silence detection, permissions, and non-AI local utilities must remain intact.
- Keep `audio_one_call_enabled = '0'` (OFF) as the default. Do not change it to ON, even if mocked tests pass.
- Do not claim One-Call is more accurate or production-ready without a properly designed live human-audio comparison and reviewed quality labels.
- Preserve the two-stage Cloud baseline as the safe default until the documented acceptance gate is genuinely met.
- Do not delete legacy Local GPU URL/token storage or wipe user data. Dormant storage accessors may remain for backward compatibility.
- Do not collect, print, upload, commit, or invent real human recordings. Live audio benchmark execution requires a consented Product Owner-provided corpus and a real authorized API key; neither may be fabricated or assumed available.
- Do not expose API keys in URL query strings, console output, diagnostic reports, benchmark artifacts, Git history, or screenshots.
- Do not log speech transcripts, translations, prompts, raw model responses, audio URIs, or arbitrary provider exception messages.
- Do not merge into `main`, `master`, `develop`, or any other protected/stable branch. Do not create a pull request or deploy unless specifically requested in a later instruction.
- Do not rewrite history, force-push, amend the existing accepted commits, or overwrite prior evidence documents without preserving their historical record.
- No feature expansion unrelated to the identified defects.

If a step requires a decision or asset that only the Product Owner can provide (real audio consent, real API key, Google/legal eligibility response, device access), mark it `BLOCKED — PRODUCT OWNER INPUT REQUIRED` and continue with the safe work that can be completed. Do not ask the Product Owner to provide secrets in chat or commit them to a file.

---

## 2. Repository Baseline and Branch Governance

### 2.1 Known baseline from the previous handoff

The previous Agent report identifies:

- Code branch: `fix/cloud-audio-acceptance-hardening`
- Code commit: `fc118002a950f1c4a9602b97508eb7c4e6f06a33`
- Parent implementation: `feat/cloud-only-audio-one-call` @ `bed102854868e85db5848960a01b25f7e67d4bc9`
- Evidence branch: `docs/cloud-audio-acceptance-hardening`
- Evidence commit: `70f8060b4d5cc19bd307300cea23ec14790f438a`
- Ubuntu CI run: `49103498453` — previously reported and independently confirmed as `completed / success`.

These values are starting evidence, **not a substitute for checking current GitHub state**.

### 2.2 Mandatory first actions

Before editing:

1. Fetch the repository and inspect the current branch, working tree, remotes, tags, and exact HEAD SHAs.
2. Confirm that `fc118002a950f1c4a9602b97508eb7c4e6f06a33` is present and inspect whether `fix/cloud-audio-acceptance-hardening` still points to it or has advanced.
3. Confirm that `70f8060b4d5cc19bd307300cea23ec14790f438a` is present and inspect whether the evidence branch still points to it or has advanced.
4. Read the existing implementation report, privacy review, benchmark runbook/results, issue register, Device QA checklist, AI contribution statement, `Project_Evidence_Index.md`, `ENGLISH_PRESENTATION_EVIDENCE_PLAN.md`, and `docs/project-evidence/README.md` before editing those documents.
5. Record the actual starting SHA and branch in the new evidence report.

### 2.3 New isolated branches

Create a fresh code branch from the verified current `fix/cloud-audio-acceptance-hardening` head:

`fix/cloud-audio-benchmark-and-privacy-corrections`

Create a separate evidence branch from the verified current `docs/cloud-audio-acceptance-hardening` head:

`docs/cloud-audio-benchmark-and-privacy-corrections`

Do not combine code and documentation into one branch. If either proposed branch already exists, inspect it and choose a safe new suffix rather than overwriting it. Never force-push.

### 2.4 Preserve the accepted baseline

- Do not modify the historical commits above.
- Do not reset, rebase, amend, cherry-pick into, or merge into stable branches.
- Do not change `FINAL_PROJECT_PROPOSAL.md` or other unrelated final-project scope documents.
- If the workspace contains unrelated user changes, leave them untouched and report them.
- Commit only task-related files. Use clear, scoped commit messages.

---

## 3. Phase A — Reproduce and Document the Findings Before Fixing

Create a small audit table in your working notes and verify every item against the current source rather than trusting this prompt blindly.

### A1. Sanitizer behavior

Inspect:

- `src/services/diagnostics.ts`
- Every `console.log`, `console.warn`, and `console.error` call under `src/`
- `src/services/api.ts`
- `src/database/repository.ts`
- `src/screens/ConversationScreen.tsx`
- `src/screens/AiChatScreen.tsx`
- `src/components/SpeakPractice.tsx`
- `src/components/NativeFeedbackModal.tsx`
- `src/components/ApiKeySettingsModal.tsx`
- All producers and formatters of `DiagnosticEntry`

Confirm whether arbitrary error messages or untrusted strings can enter console logs, `getDiagnostics()`, diagnostic export, or visible diagnostic rows.

### A2. Benchmark validation and metrics

Inspect:

- `scripts/benchmark-audio-pipeline.ts`
- `tests/cloud_only_audio_optimization_test.mjs`
- `src/services/validators.ts`
- `src/types/index.ts` (and any type definition files defining `AIAnalysisResult`, `AISentenceItem`, `InstantTranslationResult`)
- `src/services/guardrails.ts`
- `src/database/repository.ts` functions for Offline Phrasebook and exact cache
- `eval/local_audio_manifest.template.json`
- `docs/project-evidence/cloud-audio-acceptance-hardening/AUDIO_PIPELINE_AB_BENCHMARK_RUNBOOK.md`
- `docs/project-evidence/cloud-audio-acceptance-hardening/AUDIO_PIPELINE_AB_BENCHMARK_RESULTS.md`

Confirm the `validateAnalysisResult?.(...) ?? (items.length >= 0)` behavior and whether `referenceTw`, `referenceTranscript`, `highRiskTags`, `cacheState`, and `executionOrder` are meaningfully used.

### A3. Disclosure acknowledgement

Inspect:

- `src/hooks/useCloudAudioDisclosure.ts`
- `src/components/CloudAudioDisclosureModal.tsx`
- `src/database/repository.ts` disclosure setting accessors
- Every screen/component that starts a microphone recording or invokes `transcribeSpeech()` using an audio file
- The Settings privacy review path

Confirm that all relevant voice entry points are gated before recording/upload, and check what happens if the gate is opened twice, cancelled, accepted while a screen is unmounting, or the screen unmounts while a promise is pending.

### A4. Deadline/cancellation

Inspect:

- `GEMINI_TASK_PROFILES` and `callGemini()` in `src/services/api.ts`
- `src/services/geminiTransport.ts`
- `src/services/modelCapabilities.ts`
- `HomeScreen.tsx`
- `ConversationScreen.tsx`
- Other voice consumers such as `AiChatScreen.tsx`, `SpeakPractice.tsx`, and `NativeFeedbackModal.tsx`
- Background enrichment / Pass 2 call paths

Confirm exactly which elapsed stages are covered by the turn deadline, which requests receive the external AbortSignal, whether retries/fallbacks consume the same deadline, and which operations are outside it.

### A5. No premature changes

Before implementing fixes, write a short internal finding matrix with:

- Finding ID
- File/line or function
- Reproduction evidence
- Severity
- Intended correction
- Test that will prove the correction

If the source has changed and a reported issue no longer exists, mark it `ALREADY RESOLVED` with the current source evidence; do not make a redundant or risky change.

---

## 4. Phase B — Make Diagnostics Strictly Allowlisted

### B1. Core security requirement

A sanitizer that redacts a few known patterns from arbitrary exception text is **not sufficient** for this application. Unknown exception messages can contain transcript text, translation output, prompts, user data, local paths, or provider payload fragments.

Change the diagnostic/logging boundary to use a **strict allowlist**. Prefer a safe normalized representation such as:

- Known internal error code from a fixed set
- Known error class/name from a fixed set
- Numeric HTTP status
- Known task label
- Known model ID from the configured model catalogue
- Fixed non-sensitive event description
- Numeric latency / counts / byte sizes

For unrecognized exceptions or messages, emit `UNKNOWN_ERROR` or a safe category. Do **not** preserve the arbitrary raw `.message` merely because a regex removed URLs and API-key patterns.

Do not use substring-based attempts to remove transcripts from arbitrary text; it is not reliably possible to recognize every private utterance.

### B2. Keep user-facing errors separate

The application may continue to show a useful localized message to the person using the app, but console logs and diagnostics must not include arbitrary provider exceptions or speech-derived content.

Where an error must be propagated:

- Prefer stable error codes and known localization keys.
- Keep retryability/status metadata as typed fields.
- Do not place raw provider response bodies or prompt-derived content in `Error.message` for later logging.
- Do not break existing error handling, quota notifications, or translated user feedback.

### B3. Audit all diagnostic fields

Review the whole `DiagnosticEntry` object, not only `sanitizeErrorForLog()`.

Allowlist or normalize:

- `task`
- `model`
- `errorCategory`
- `guardrailWarnings`
- `cacheSource`
- `backgroundPass`
- `turnId`
- `status`
- `stages`
- token counts
- audio duration and byte size
- attempt/retry/fallback/discovery counters

Guardrail warnings must be stable, non-content-bearing identifiers or fixed messages. A warning string must not echo model output or source text. Bound values and reject unexpected values rather than trusting arbitrary strings.

### B4. Audit every console call

Search all `console.*` calls under `src/` and the relevant scripts. Remove or replace any call that can log:

- Transcript or translation text
- Prompt/user input
- Raw Gemini output or audit notes
- Full `Error` objects or arbitrary `error.message`
- Audio `file://` / `content://` URI
- API keys, bearer tokens, request URLs containing credentials, or response bodies

Keep useful operational messages, but make them fixed and non-sensitive. Never print the number of secret keys in a way that exposes the secret itself; key index/count is acceptable only if product policy allows and no key material is included.

### B5. Required adversarial sentinel tests

Extend `tests/cloud_only_audio_optimization_test.mjs` or add a focused test file. Include at least the following injected values:

- `PRIVATE_TRANSCRIPT_SENTINEL_...`
- `PRIVATE_TRANSLATION_SENTINEL_...`
- `PRIVATE_PROMPT_SENTINEL_...`
- `PRIVATE_AUDIO_URI_SENTINEL_...`
- `PRIVATE_API_SECRET_SENTINEL_...`
- A fake `AIza...` credential
- A fake Bearer token
- A credential in a query string
- A raw arbitrary string thrown as an error
- A nested object with an arbitrary `message` field

Inject sentinels into:

1. `Error.message`
2. A plain string rejection
3. A nested error-like object
4. A Gemini/provider failure path
5. A background Pass 2 failure path
6. A raw console warning/error path
7. `getDiagnostics()` and `formatDiagnosticsReport()`

Capture all `console.log`, `console.warn`, and `console.error` output. Assert that none of the sentinel values appear in captured logs, diagnostic objects, or exported reports. Restore console functions and test overrides in `finally` blocks.

Tests must verify both:

- Safe structured error code/status information remains available.
- Unknown/private message text is dropped, not merely partially redacted.

### B6. Evidence statement

Only claim `PASS — STATIC + MOCKED SENTINEL TESTS` after those tests pass. Do not call this a live security penetration test. Document the exact coverage and limitations.

---

## 5. Phase C — Correct the Benchmark Contract and Its Measurements

The benchmark is a critical course artifact. A technically executable runner is not useful if it emits invalid schema or misleading comparison results.

### C1. Fix Home result validation

The current Home benchmark code has an invalid optional validator fallback:

```ts
validators.validateAnalysisResult?.(res)?.valid ?? (res?.items?.length >= 0)
```

Verify whether `validateAnalysisResult` exists. In the reported baseline it does not. An empty array satisfies `length >= 0`, so that fallback is not a meaningful validation.

Implement an explicit, type-aligned validation contract for `AIAnalysisResult` and its `items`:

- Confirm the actual interface and production schema before choosing required fields.
- Validate the top-level object shape.
- Validate `transcribed_text` according to whether the manifest sample expects speech or silence.
- Validate that `items` is an array.
- Validate each populated sentence item using the actual type/required fields and existing production validators where appropriate.
- Validate each item’s Traditional Chinese output using the existing Taiwan Traditional Chinese guardrail.
- Reject missing required values, malformed item types, and unexpected nulls.
- Treat a legitimate no-speech negative-control sample differently from a malformed response; encode the expected sample class explicitly in the manifest.

Do not invent a permissive validator simply to make current tests pass. Add negative tests for empty/malformed results and positive tests for valid results.

### C2. Fix Conversation result validation

For `InstantTranslationResult`, inspect its actual type and runtime transformations. Validate separately:

- Spoken transcript presence/absence against sample type
- `translation_tw` non-empty where expected
- `pinyin` type and format/consistency to the level supported by current validators
- required translation gloss based on sender and app language
- optional `chunks` array and its alignment/concatenation rule
- Traditional Chinese purity / Taiwan guardrails
- schema-level required fields

Do not interpret a generic `validateTranslationResponse()` pass as proof that the spoken transcript, pinyin, glosses, or chunks are all correct.

### C3. Use reference fields instead of merely storing them

The current manifest contains `referenceTw`, but the previous runner did not use it. Implement metrics only when the correct reference exists.

Support appropriate reference fields, for example:

- `referenceTranscript` — source-language ground-truth transcript
- `referenceTw` — expected Traditional Chinese target output when applicable
- `referenceVi` — expected Vietnamese gloss when applicable
- `referenceEn` — expected English gloss when applicable
- `expectedSpeech` or an explicit `sampleKind` for speech vs silence/noise controls

Required numeric measures:

- `transcriptCer` for Chinese-character source transcripts where applicable
- `transcriptTokenWer` for Vietnamese/English source transcripts where applicable
- `translationTwCer` against `referenceTw` where applicable (clearly label as character-level text similarity, not semantic correctness)
- `translationViWer` / `translationEnWer` where a meaningful word-token reference is supplied
- `schemaValid`, `taiwanTraditionalValid` / `simplifiedLeak`, and missing-field counts
- high-risk fact outcomes from explicit human labels (see below)

Do not compute a misleading metric when the relevant reference field is absent. Use `null` / `NOT_MEASURED`, not zero.

Do not claim CER/WER or string similarity proves translation semantics. A low textual distance is not equivalent to high translation quality.

### C4. Human translation-quality rubric

A human review rubric is required before deciding whether One-Call is acceptable.

Create a review sheet/template (Markdown or CSV/JSON template) that lets a reviewer score 1–5 for:

1. Meaning and intent preservation
2. Negation / modality preservation
3. Numbers, prices, dates, times, names, and technical entities
4. Natural Taiwanese Traditional Chinese phrasing
5. Pinyin correctness and alignment
6. Vietnamese/English gloss quality and completeness
7. Speaker-direction correctness (`me` vs `partner`)

For high-risk samples, capture explicit pass/fail for each tagged fact. Any wrong negation, amount, date/time, speaker, or named entity must be surfaced as a critical error, not averaged away.

The runner may record fields for human scoring, but it must never fabricate scores or auto-label subjective quality as human-reviewed. An absent review must be clearly `NOT REVIEWED`.

### C5. High-risk tags must be evaluated

At present, `highRiskTags` are recorded but not evaluated. Define a manifest structure with expected critical facts or a human review template. Summarize:

- Total high-risk samples
- Critical failures by category
- Unknown / unreviewed high-risk outcomes

If high-risk outcome labels are missing, the acceptance gate is not met.

### C6. Fix A/B order semantics

Inspect the `executionOrder` field and how the seeded randomized pair order is created. The current runner assigns the same value (`A_first` or `B_first`) to both rows in a pair. This might be a **pair-order label**, rather than each row’s individual execution position.

Do not blindly call it a bug. Resolve the ambiguity by either:

- Rename it to `pairOrder` and keep the same value on both paired rows, while also recording `executionIndex` (`1` or `2`) for each actual run; or
- Record explicit `pairOrder` (`A_then_B` / `B_then_A`) and `executionPosition` (`first` / `second`).

Ensure output rows can be interpreted without guessing. Add deterministic tests for both seeded orders and verify actual call sequence and row metadata.

### C7. Correct cache and Offline Phrasebook accounting

The current runner resets `ai_cache` and invalidates model capability cache, but it does not necessarily reset or control `offline_phrases`. It also marks rows `cacheState: 'cold'` even when the baseline can hit an Offline Phrasebook path and make zero translation model calls.

Do not destroy or rewrite the user’s real phrasebook data. Use an isolated in-memory benchmark database as already intended.

Implement two distinct comparison views/modes:

**Mode 1 — Production-realistic comparison**
- Use the same seeded local phrasebook data and equivalent local state for both variants.
- Preserve real production behavior, including Offline Phrasebook and exact-cache opportunities.
- Ensure A and B do not share cache writes from one run to the next.
- Record cache path for every variant (`offline_phrasebook`, `exact_cache`, `none`, or an accurately named source).
- Do not label a phrasebook hit as a cold Gemini request.

**Mode 2 — Controlled Cloud pipeline comparison**
- Explicitly isolate the Gemini pipeline comparison from phrasebook/exact-cache effects.
- Prefer samples that do not match any offline phrasebook entry, or add an explicit safe benchmark control that bypasses only the relevant local shortcut without changing production behavior.
- Make clear in the report that this mode estimates Cloud model/pipeline behavior, not the full app’s production path.
- Report skipped/excluded samples and why.

Before each paired A/B run, reset the per-run exact cache and capability cache so one variant cannot prime the other. Preserve the same phrasebook baseline where testing the production-realistic mode.

### C8. Correct request/attempt accounting

Clearly distinguish:

- Logical model task calls
- Initiated `generateContent` HTTP attempts
- HTTP responses received from Gemini
- Capability discovery GET requests
- Same-model retries
- Model fallback transitions
- API-key rotation transitions
- Offline Phrasebook hits
- Exact-cache hits
- Optional background Pass 2 requests

Do not call all of these “model calls” interchangeably. Explain which metric is used for request-cost / latency claims.

Check that a pre-connection network failure is not incorrectly described as a successfully completed HTTP response. Ensure every retry-without-thinking and model fallback is counted consistently.

### C9. Manifest validation and privacy

Improve manifest validation:

- Reject malformed sample objects, duplicate IDs, unsupported pipeline names, invalid language values, invalid duration, missing reference data required for the selected metric, and missing audio files.
- Validate audio path resolution and file existence before running. Do not print raw absolute audio paths in the report.
- Keep the manifest local and gitignored.
- Keep `eval/audio_samples/`, `eval/local_audio_manifest.json`, and `eval/benchmark_results/` gitignored.
- Never include raw audio, raw transcript, reference transcript, translation output, API key, raw error message, or local audio path in committed benchmark evidence.
- Benchmark artifacts may contain sample IDs, metric values, non-sensitive categories, model IDs, counts, and timestamps only.

Require a minimum of 30 consented human samples for an **acceptance-quality live result**. Allow smaller mocked/development runs for test coverage, but label them clearly as `DEVELOPMENT_ONLY` or `MOCKED`; never let a one-sample run satisfy the acceptance gate.

### C10. Benchmark output must be honest

Every JSON and Markdown benchmark report must explicitly declare:

- `mode`: `EXECUTABLE_MOCK_HARNESS`, `LIVE_GEMINI_RUN`, or another precise controlled mode
- `sampleCount`
- `pairedSampleCount`
- pipeline mix and language/speaker-direction mix
- variant order seed and pair order semantics
- cache mode and cache hits/exclusions
- number of live provider attempts / discovery calls
- failed sample count
- missing references / metrics not measured
- whether a human reviewer rubric was completed
- acceptance gate status (`NOT_EVALUATED`, `FAIL`, `PASS`, or `BLOCKED`)

A mocked echo transcript with CER/WER = 0 is a test of plumbing only. It must never be presented as evidence that One-Call has 0% recognition error.

---

## 6. Phase D — Strengthen Overall Deadline and Cancellation Without Overengineering

The current `fc11800` implementation introduces `totalBudgetMs`, `deadlineAtMs`, `maxAttempts`, and `AbortSignal` through the Gemini transport and call paths. Preserve the useful work and independently verify its boundaries.

### D1. Define deadline semantics

Document separate, unambiguous clocks:

- **Audio-processing deadline:** from the time the app begins processing the stopped recording until the foreground result is ready or an explicit terminal error is shown.
- **Model-call budget:** the shared budget across STT + translation calls within one two-stage turn, not a fresh budget per stage.
- **Background enrichment budget:** a separate optional task with its own lower-priority budget, explicitly excluded from the foreground result deadline only if the product design says so.

Do not claim microphone recording time is included in a processing budget unless it actually is.

### D2. Verify stages covered by the turn deadline

Check whether the same absolute `deadlineAtMs` is retained through:

- audio file validation / read / Base64 conversion (check the deadline before and after preparation)
- API key initialization
- model capability discovery GET requests
- every model attempt
- retry without `thinkingConfig`
- model fallback
- API-key rotation
- `Retry-After` waits / short cooldown waits
- two-stage STT then text translation
- foreground result mapping and screen state updates

Do not make synchronous file conversion falsely appear cancellable. If a stage cannot be interrupted, document the real limitation and at least enforce deadline checks immediately after it completes so no stale request begins.

### D3. Verify cancellation paths

Confirm that AbortSignal is propagated and respected across the real mobile paths. Include:

- user starts a new recording while a previous request is active
- user leaves Home / Conversation screen
- user changes active conversation session during a request
- screen unmount during audio preparation or Gemini request
- background Pass 2 when a later turn/session supersedes it
- explicit cancellation and network errors

No aborted task may append stale results to the wrong conversation session or update a screen after the user has moved on.

### D4. Transport and timer cleanup

Review:

- external abort listener removal
- per-request timeout cleanup
- 429 wait timer cleanup
- abort listeners attached to wait timers
- model-capability discovery controller cleanup
- timer/listener cleanup on all success/error/abort branches

Prevent leaked listeners and timers. If a fake fetch ignores `AbortSignal`, tests should demonstrate how the caller handles it; do not promise hard cancellation that the transport cannot enforce.

### D5. Test the shared deadline across a complete two-stage turn

Existing tests cover several fake-clock/fake-fetch conditions. Add or adjust tests to prove:

- Stage 1 consumes budget and Stage 2 receives only the remaining budget.
- Expiry before Stage 2 prevents the second request.
- A 429 wait cannot sleep past the remaining budget.
- Model fallback stops after the total deadline.
- Key rotation does not reset the deadline.
- External abort prevents fallback.
- Unmount/session change prevents stale UI persistence.
- Background Pass 2 follows its explicitly documented independent or shared budget policy.

Use injected clocks/fetch only for deterministic automated tests. Do not claim those tests measure real network latency.

### D6. Keep budgets realistic

Do not arbitrarily reduce budgets just to make a test pass. Inspect current profiles (`AUDIO_STT`, `AUDIO_TO_TRANSLATION`, `TEXT_TRANSLATION`, `BACKGROUND_ENRICHMENT`, and `AI_CHAT`) and preserve adequate latency headroom. Document the selected values and whether they apply per logical call or per full turn.

---

## 7. Phase E — Version the Cloud Audio Disclosure Acknowledgement

### E1. Versioned acknowledgement

Replace or migrate the boolean-only `cloud_audio_disclosure_accepted` representation to a versioned value, for example:

- `cloud_audio_disclosure_version`
- `cloud_audio_disclosure_accepted_at` (optional timestamp if the project stores timestamps elsewhere and this is justified)

Use a stable, explicit disclosure version constant. A changed version should cause a new acknowledgement before the next cloud audio recording/upload.

Backward compatibility:

- Existing boolean `true` may be migrated to the current version only if the disclosure text is substantively identical to the version previously accepted.
- If the wording adds material terms or risks, do not silently treat the old boolean as acceptance of the new version; prompt again.
- Do not erase user settings.

### E2. Promise lifecycle

Audit `useCloudAudioDisclosure()`:

- concurrent calls while the modal is pending
- cancel resolves the pending caller as false
- accept persists the version and resolves the pending caller as true
- storage read failure fails closed and still displays the disclosure
- storage write failure behavior is documented; if current-session consent is allowed, the next launch must prompt again
- screen unmount resolves or safely cancels any pending promise and clears its resolver
- opening the disclosure from Settings for review must not leave a pending start-recording promise

Do not create a deadlock where a caller awaits a modal that has been unmounted.

### E3. Coverage of all recording surfaces

Verify and test the gate for every current Cloud voice path:

- Home voice analysis
- Conversation voice turn
- AI Chat voice input
- SpeakPractice pronunciation recording
- Native feedback / native sample recording
- Any new or hidden microphone entry point found by repository search

The consent must appear before recording or before any audio upload, not after data has been sent. Cancel must abort the flow cleanly.

### E4. Do not overstate legal effect

The modal is a transparency/acknowledgement feature. It does not:

- verify the API key’s billing status
- prove the user is eligible under Gemini terms
- establish that the app is not directed toward minors
- satisfy a legal/commercial-use requirement by itself
- guarantee no transient logging or data retention

Use factual copy only. Preserve the current Unpaid/Paid distinction only after checking it against the current official wording. Keep English and Vietnamese copy semantically equivalent.

---

## 8. Phase F — Gemini API Terms and Product Eligibility: Research, Do Not Guess

This is a release gate and must remain separate from engineering test status.

### F1. Re-check authoritative Google sources on the execution date

Use official Google sources only for primary findings:

1. Gemini API Additional Terms: <https://ai.google.dev/gemini-api/terms>
2. Available Regions: <https://ai.google.dev/gemini-api/docs/available-regions>
3. Google APIs Terms: <https://developers.google.com/terms>
4. Google Generative AI Prohibited Use Policy: <https://policies.google.com/terms/generative-ai/use-policy>
5. Gemini API data-use / billing sections linked from the current terms.

Record page title, URL, effective date (if shown), date accessed, and relevant section/heading. Do not rely on search snippets or developer forum comments as authoritative legal text. Forums may be listed only as non-authoritative context.

### F2. Specific questions the report must answer from official text

Verify the exact current status of:

- Minimum user age and whether API Clients may be directed toward or likely accessed by under-18 users.
- The “professional or business purposes, not for consumer use” clause.
- Regional availability (including Taiwan and Vietnam) and any Paid Services-only requirement for EEA, Switzerland, or UK users.
- What qualifies Gemini API usage as Paid Services (e.g. Cloud Project associated with active Cloud Billing account) versus Unpaid Services.
- How Google uses submitted prompts, audio/files, and outputs on Unpaid vs Paid Services, including human review language and the prohibition on submitting sensitive/confidential/personal information to Unpaid Services.
- Whether a BYOK consumer-facing mobile learning app is compatible with the current terms, based on the actual wording and whether Google provides an official interpretation.
- Whether an academic capstone demo restricted to a small, invited cohort changes the analysis. Do not assume it does.
- Whether using a backend proxy, paid project, or age gate solves any of the relevant issues. Do not assume that it does without authoritative confirmation.

### F3. Product facts to compare against the terms

Inspect actual DaiDai project facts, including:

- Mobile learning app purpose and intended user population
- Whether target audience is expressly limited to adults (do not infer this from the developer’s own age)
- Existing App Store / Play Store distribution posture
- BYOK: API keys entered by users in the app
- Current `generativelanguage.googleapis.com` client-side call architecture
- Whether the app can reliably distinguish a user’s Unpaid vs Paid API key/project (likely not, but verify technically)
- Whether user location/region is known or can be enforced (do not introduce geolocation without authorization)
- Voice data and potential personal/third-party speech in recordings

### F4. Strict legal/product eligibility rules

- Do not make a legal conclusion beyond what the official terms clearly say.
- Do not mark the app compliant because a disclosure modal or 18+ checkbox exists.
- Do not add a birth-date collection flow, age-verification system, geographic block, paid-only enforcement, backend proxy, or account system without a separately approved design.
- Do not change the app’s product positioning to “professional/business use only” to work around the clause.
- Do not imply the Product Owner has received legal advice or Google approval.
- Maintain `RELEASE GATE: BLOCKED — AUTHORITATIVE GOOGLE / LEGAL PRODUCT-ELIGIBILITY CLARIFICATION REQUIRED` until a real authoritative answer or approved architecture is documented.

### F5. Prepare useful clarification questions

Maintain a concise question list suitable for Google support / legal counsel, including:

1. Whether DaiDai’s specific end-user mobile language-learning/API Client model is eligible under “professional or business purposes, not for consumer use.”
2. Whether a limited university capstone demo with invited adult testers differs materially from public consumer distribution.
3. Whether BYOK client-side keys are acceptable for this model and how Paid/Unpaid billing status should be determined.
4. What constraints apply if a future public app could be accessed by users under 18.
5. What additional consent, retention, regional, or data-processing requirements apply to voice recordings.

Do not send these questions or contact Google on behalf of the user. Prepare the draft/questions only.

---

## 9. Phase G — Regression Tests and Quality Gates

### G1. Required test groups

At minimum, add or update automated tests for:

**Diagnostics privacy**
- Arbitrary `Error.message` does not survive into logs/diagnostics.
- Plain string errors do not survive.
- Nested objects do not survive.
- Transcript/translation/prompt/audio path/API key sentinels do not leak.
- Known stable error code and numeric status are preserved.
- No full provider response body appears.

**Benchmark correctness**
- Missing validator cannot fall back to `items.length >= 0`.
- Empty/malformed Home result is invalid for a speech-expected sample.
- Silence/no-speech sample is handled only when explicitly declared.
- Conversation result validates transcript and target fields.
- `referenceTw` and other supplied references are used for their appropriate metric.
- Missing reference returns `NOT_MEASURED` / null, never a fabricated zero.
- `highRiskTags` cannot be reported as passed without a reviewer/expected-fact outcome.
- Both randomized pair orders have accurate metadata.
- Cache source is reported correctly.
- Variant A writes cannot contaminate variant B.
- Production-realistic and controlled Cloud modes are not mixed in one unlabeled metric.
- Mock runner outputs have `EXECUTABLE_MOCK_HARNESS` mode and never satisfy live acceptance.
- Reports contain no raw audio path, transcript, target answer, API key, or raw error string.
- A small corpus cannot pass the 30-sample acceptance gate.

**Disclosure**
- New install displays disclosure before recording/upload.
- Cancel prevents recording/upload.
- Accept stores versioned acknowledgement.
- Existing old acknowledgement migrates only under the documented equivalence rule.
- New version triggers a new acknowledgement.
- Unmount does not leave a hanging promise.
- Settings review works without starting a recorder.
- All voice surfaces remain gated.

**Deadline/cancellation**
- Shared deadline across two-stage calls.
- Model capability discovery consumes the same budget.
- Fallback/key rotation do not reset the deadline.
- Retry-without-thinking consumes attempt budget and remaining time.
- 429 wait respects remaining time and removes listeners.
- Abort prevents additional requests and stale writes.
- Screen/session change cancels relevant foreground/background tasks.

### G2. Full automated verification

Run and record actual command outputs for:

```bash
git diff --check
npx tsc --noEmit
npm test
python tests/test_gpu_auth.py
python tests/test_gpu_server_concurrency.py
npx expo-doctor
npx expo install --check
npx expo config --type public
```

If any command does not exist in the current package scripts or environment, do not silently skip it. Report the exact blocker and the equivalent test used, if any.

Also run a repository-wide search for remaining `console.*` calls that use raw error objects, arbitrary `.message`, transcript/translation variables, URI values, prompts, or provider bodies. Preserve the search output or a concise audit record.

### G3. No fake live benchmark

Do not run `--live` without both:

- A real `GEMINI_API_KEY` provided through a secure local environment (never commit it, never print it), and
- At least 30 consented Product Owner human-audio samples with valid human reference transcripts and relevant translation references.

If either is missing, run dry-run / mocked contract tests only and label live benchmark `BLOCKED`.

### G4. Native builds

The earlier iOS/Android builds were on parent commit `bed1028`, not the new hardening commit. Do not claim they verify `fc11800` or any new commit.

After code corrections, attempt the repository’s established internal/preview build process only if the required credentials and build resources are already available and no user approval is required. Do not publish to stores or deploy.

If native builds cannot run, mark `NOT RUN` with the exact reason. The Product Owner must test the resulting build on real devices.

---

## 10. Phase H — Preserve and Improve Course Submission Evidence

This section is critical. Do not treat documentation as optional cleanup.

### H1. Evidence directory

Create a new evidence directory on the documentation branch:

`docs/project-evidence/cloud-audio-benchmark-and-privacy-corrections/`

Create/update the following English Markdown documents, using accurate statuses and links:

1. `CLOUD_AUDIO_CORRECTIONS_IMPLEMENTATION_REPORT.md`
   - Scope, baseline commit, code commit, branch, files changed, design decisions, test results, limitations.
2. `SANITIZED_DIAGNOSTICS_SECURITY_REVIEW.md`
   - Threat model, allowlist design, console audit scope, sentinel coverage, limitations, what was not tested.
3. `AUDIO_BENCHMARK_VALIDATION_AND_METRICS.md`
   - Exact schema contract, reference fields, metrics, human review rubric, high-risk fact assessment, missing-measurement handling.
4. `AUDIO_BENCHMARK_PROTOCOL_AND_RUNBOOK.md`
   - Manifest format, commands, minimum corpus, cache modes, randomized pairing, privacy, output interpretation.
5. `END_TO_END_DEADLINE_AND_CANCELLATION_REVIEW.md`
   - Budget semantics, call graph, covered stages, abort semantics, fake-clock tests, remaining limitations.
6. `CLOUD_AUDIO_DISCLOSURE_VERSIONING_REVIEW.md`
   - Versioned acknowledgement, migration behavior, entry-point coverage, pending-promise lifecycle, limitations.
7. `GEMINI_API_TERMS_AND_PRODUCT_ELIGIBILITY_ASSESSMENT.md`
   - Update from prior evidence without deleting history. Cite official page URLs, effective date, access date, exact clauses, project facts, unresolved questions, release-gate decision.
8. `PRODUCT_OWNER_DEVICE_QA.md`
   - Update checklist for the latest code commit. Keep all Product Owner device-test items `NOT RUN` until the Product Owner actually runs them.
9. `ISSUE_REGISTER.md`
   - IDs, severity, resolution, evidence, status (`OPEN`, `FIXED—AUTOMATED`, `BLOCKED`, `NOT RUN`).
10. `AI_ASSISTANCE_AND_STUDENT_CONTRIBUTION.md`
    - Accurate separation of Product Owner/student decisions and AI coding-assistant work.
11. `COURSE_EVIDENCE_CHANGELOG.md`
    - Chronological history of this correction cycle, parent baselines, code/evidence commits, CI runs, and known blockers.

### H2. Update existing project evidence navigation

Update, without deleting previous history:

- `docs/project-evidence/README.md`
- `docs/project-evidence/final-submission/Project_Evidence_Index.md`
- `docs/project-evidence/final-submission/ENGLISH_PRESENTATION_EVIDENCE_PLAN.md`

Add the new code branch/commit, evidence branch/commit, CI run, test status, and new reports. Preserve the references to earlier Cloud-only milestones and the previous hardening cycle.

### H3. Course deliverable constraints to preserve

The eventual English Project Presentation PDF must still account for the already-known submission instructions:

- A project introduction YouTube video link of **3 minutes or less** must appear on the first page.
- Include the implementation/demo link with appropriate accessible permission.
- Explain the project objective and model(s) used.
- Include genuine screenshots of process, prompts, and final application output.
- Include a transparent AI-assistance disclosure that distinguishes the student/Product Owner’s decisions and understanding from AI coding assistance.
- Do not invent a Colab link: DaiDai is a React Native/Expo app; include Colab only if an actual Colab workflow exists and is used.
- Preserve the rubric context previously recorded: completeness, creativity/practicality, and reflection/demo. Do not claim rubric scores unless awarded by the instructor.

Do not create the presentation PDF, video, or screenshots during this engineering task. Only improve the evidence archive and evidence plan.

### H4. Student contribution statement

Preserve a truthful division:

**Product Owner / Student decisions** (only where evidenced by conversation and decisions):
- Set Cloud-only direction and rejected local inference.
- Required accuracy-first One-Call promotion gate.
- Required privacy protection and no fabricated human audio.
- Decided to keep One-Call OFF until real evidence exists.
- Retained responsibility for real-device QA, consented corpus, final demo, and course presentation.

**AI coding assistant contribution:**
- Source-code audit, implementation, tests, benchmark harness, technical documentation, and evidence organization.

Do not state that the student personally implemented code written by the AI assistant. The student may describe and explain decisions they genuinely made and can defend.

### H5. Evidence hierarchy

Use precise labels throughout:

- `SOURCE VERIFIED` — confirmed by reading the exact source at the recorded commit.
- `AUTOMATED TEST PASS` — actual command or CI result.
- `MOCKED CONTRACT PASS` — deterministic mock behavior only.
- `LIVE API PASS` — actual Gemini endpoint called successfully with a real key (never claim without evidence).
- `HUMAN AUDIO EVALUATION PASS` — requires human audio samples, ground truth, and review.
- `DEVICE QA PASS` — requires a real physical device and recorded test evidence.
- `BLOCKED` — dependency/eligibility/input missing.
- `NOT RUN` — no evidence of execution.

Never promote a lower evidence tier to a higher one. Keep command logs, CI URLs, commit SHAs, timestamps, and the exact test counts.

---

## 11. Acceptance Criteria — What Counts as Done

### 11.1 Engineering correction completion

The task may be marked `ENGINEERING CORRECTIONS COMPLETE` only when:

- Sanitizer and diagnostics use strict safe fields; adversarial sentinel tests pass.
- All relevant console paths have been audited and content-bearing logs removed.
- Benchmark schema validation is explicit and negative cases are tested.
- Reference-based translation metrics and human scoring template exist, with absent values correctly marked unmeasured.
- A/B order semantics are unambiguous and tested.
- Cache/Offline Phrasebook handling is explicit, fair, and correctly reported.
- Request/attempt accounting is defined and verified.
- Disclosure acknowledgement is versioned and pending-promise lifecycle is safe.
- Deadline/cancellation changes (if any) pass deterministic tests, and actual remaining limits are documented.
- One-Call remains OFF by default.
- All relevant automated suites and CI are completed or exact blockers are disclosed.
- Code and evidence branches are separately committed and pushed without merging.

### 11.2 One-Call promotion gate remains separate

Even if Engineering Corrections Complete is reached, **do not promote One-Call to default**.

One-Call may only be reconsidered after a future Product Owner-run evaluation with:

- At least 30 consented, genuine recordings.
- Matched human ground-truth transcripts.
- Properly paired baseline and One-Call runs.
- Balanced coverage of Vietnamese, English/code-switching, and Taiwan Mandarin speech as appropriate to the app flows.
- Numbers, dates, times, prices, names, negation, technical vocabulary, colloquial Taiwanese particles, and noisy/unclear/silent controls.
- Actual P50/P90 stop-to-result latency.
- Actual request/attempt/token counts.
- Transcript CER/WER where applicable.
- Traditional Chinese output validation.
- Translation human rubric results.
- Explicit zero-critical-error review for high-risk facts.

Preserve the previously documented accuracy gate unless the Product Owner explicitly changes it:

- Zero critical semantic errors for high-risk items.
- Chinese CER within `+1.0` percentage point of baseline where the comparison is applicable.
- Human translation rubric within `0.2` points on the 5-point scale.
- Measurably better P50 and P90 user-perceived latency.
- Reduced normal-generation request count, reported separately from cache hits, retries, discovery requests, and background Pass 2.
- No unacceptable loss of Pinyin, Taiwanese Traditional Chinese, or VI/EN gloss completeness.

If any criterion is unmeasured or fails, One-Call stays OFF.

### 11.3 Release eligibility is not engineering completion

The Google Terms/product-eligibility gate is independent of automated tests. Keep public release/distribution marked `BLOCKED` until authoritative clarification and an approved product approach are documented. A working Android APK or iOS IPA does not clear this gate.

---

## 12. Suggested Implementation Order

Execute in this order to reduce regression risk:

1. Baseline Git verification and reproduction of findings.
2. Strict diagnostics/logging allowlist + adversarial sentinel tests.
3. Benchmark schema validators and reference metrics.
4. Cache mode isolation, paired-order correctness, request accounting, manifest validation.
5. Versioned disclosure state and promise lifecycle.
6. Deadline/cancellation gap fixes only where reproduced.
7. Full local verification and repository console audit.
8. Code commit and push; wait for the actual CI result.
9. Build/native verification if available; otherwise state `NOT RUN`.
10. Update and commit the separate evidence branch after actual final SHAs and CI URLs are known.
11. Final report to the Product Owner in Vietnamese.

Do not start a live acoustic benchmark in this task. Do not ask the Product Owner for API keys or recordings.

---

## 13. Required Final Handoff to the Product Owner (Vietnamese)

Return a concise but complete report using this structure:

### A. Git status
- Code branch + full commit SHA
- Parent SHA
- Evidence branch + full commit SHA
- Confirm no merge to protected branches

### B. Findings and corrections
For each issue, mark `FIXED`, `ALREADY RESOLVED`, `OPEN`, `BLOCKED`, or `NOT RUN`, with file/function and test evidence.

### C. Verification
- Local command results and counts
- GitHub Actions URL, status, exact jobs/steps
- Android/iOS build status for the **new commit only**
- Clearly distinguish mocked tests from live tests

### D. Benchmark status
- Runner capabilities and schema validity
- Which metrics are measured vs not measured
- Mocked results, if any, labelled as mock only
- Live human corpus status and why blocked
- Confirmation `audio_one_call_enabled = '0'`

### E. Privacy and Google terms
- Sanitizer test result
- Disclosure versioning result
- Official terms source URLs and access date
- Product eligibility release gate status — expected to remain BLOCKED absent authoritative answer

### F. Course evidence saved
List exact new evidence documents and links to the evidence branch. Confirm updates to the project evidence index and presentation evidence plan.

### G. Product Owner actions still required
List only the actual blockers: consented audio corpus, live API key in secure local environment, Google/legal clarification, and real-device tests/build installation if those remain outstanding.

Do not end with a generic “everything is done” statement. State what is and is not proven.

---

## 14. Stop Conditions and Safety Rails

Stop and report a blocker rather than silently doing any of the following:

- Using fabricated audio or synthetic transcripts as live evidence.
- Committing real audio, local manifests, API keys, device identifiers, or user transcripts.
- Enabling One-Call by default.
- Removing user data or destructive database migrations.
- Adding age verification, geolocation, backend proxy, or a new billing system without approval.
- Claiming Google has approved DaiDai or that DaiDai complies with the consumer-use restriction.
- Merging branches, publishing to stores, or deploying.
- Replacing failed tests with weaker assertions or changing test expectations solely to obtain green status.
- Writing benchmark outputs that contain raw utterances, reference text, local file paths, raw exceptions, or credentials.
- Marking Device QA as passed without the Product Owner actually running it on a device.

If a test fails, diagnose the root cause. Do not delete the test, weaken assertions, or suppress the failure merely to obtain a green CI badge.

---

## 15. Reference Sources and Baseline Evidence

### Repository and prior commits

- Repository: <https://github.com/Mincow271104/Daidai>
- Cloud-only One-Call implementation: <https://github.com/Mincow271104/Daidai/commit/bed102854868e85db5848960a01b25f7e67d4bc9>
- Cloud audio hardening implementation: <https://github.com/Mincow271104/Daidai/commit/fc118002a950f1c4a9602b97508eb7c4e6f06a33>
- Previous hardening CI: <https://github.com/Mincow271104/Daidai/actions/runs/49103498453>
- Prior evidence branch: <https://github.com/Mincow271104/Daidai/tree/docs/cloud-audio-acceptance-hardening>

### Existing evidence files to preserve and cross-link

- `docs/project-evidence/cloud-audio-acceptance-hardening/CLOUD_AUDIO_HARDENING_IMPLEMENTATION_REPORT.md`
- `docs/project-evidence/cloud-audio-acceptance-hardening/GEMINI_API_TERMS_AND_PRODUCT_ELIGIBILITY_ASSESSMENT.md`
- `docs/project-evidence/cloud-audio-acceptance-hardening/PRIVACY_AND_DIAGNOSTICS_REVIEW.md`
- `docs/project-evidence/cloud-audio-acceptance-hardening/AUDIO_PIPELINE_AB_BENCHMARK_RUNBOOK.md`
- `docs/project-evidence/cloud-audio-acceptance-hardening/AUDIO_PIPELINE_AB_BENCHMARK_RESULTS.md`
- `docs/project-evidence/cloud-audio-acceptance-hardening/END_TO_END_DEADLINE_DESIGN_AND_TEST_REPORT.md`
- `docs/project-evidence/cloud-audio-acceptance-hardening/PRODUCT_OWNER_DEVICE_QA.md`
- `docs/project-evidence/cloud-audio-acceptance-hardening/ISSUE_REGISTER.md`
- `docs/project-evidence/cloud-audio-acceptance-hardening/AI_ASSISTANCE_AND_STUDENT_CONTRIBUTION.md`
- `docs/project-evidence/final-submission/Project_Evidence_Index.md`
- `docs/project-evidence/final-submission/ENGLISH_PRESENTATION_EVIDENCE_PLAN.md`
- `docs/project-evidence/README.md`

### Official Google sources (verify again at execution time)

- Gemini API Additional Terms: <https://ai.google.dev/gemini-api/terms>
- Available regions: <https://ai.google.dev/gemini-api/docs/available-regions>
- Google APIs Terms: <https://developers.google.com/terms>
- Generative AI Prohibited Use Policy: <https://policies.google.com/terms/generative-ai/use-policy>

The current official Gemini API Additional Terms page was accessed on 2026-12-13 and displayed an effective date of March 23, 2026. It included age requirements, a professional/business-not-consumer-use restriction, Paid Services-only requirements for API Clients made available to users in the EEA/Switzerland/UK, and different Unpaid/Paid data-use descriptions. Verify all of this again when executing; do not rely on this prompt as a substitute for current official terms.

---

## 16. Final Directive

Proceed autonomously through the engineering and documentation work that is safe and can be completed with repository access. Do not ask the Product Owner to repeat information already provided here. Do not wait for future work or promise a later result. Finish the available work in this execution, push the isolated code and evidence branches, and report exact outcomes.

**The standard for this task is not “the CI is green.” The standard is that privacy diagnostics do not leak user content, benchmark outputs are methodologically honest, deadlines/cancellation are correctly scoped, disclosure state is safe, One-Call remains experimental until genuine accuracy evidence exists, and the project’s course evidence archive accurately preserves what was built and what remains unproven.**
