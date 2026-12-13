# DaiDai 2.0 — Cloud-Only Audio Pipeline Audit, One-Call Feasibility Study, and Evidence-Ready Optimization

**Execution mode:** One consolidated Agent task, executed in controlled phases.  
**Communication:** Report to the Product Owner in Vietnamese. Keep code, technical reports, test names, and documentation in English.  
**Repository:** `Mincow271104/Daidai`  
**Current known code baseline:** commit `1146cb55385041373277d32823476b795d1b813c` on `fix/bilingual-core-functionality-audit`.  
**Parent accepted baseline:** `d27d47ad9cecb9d8209dff7cab937058d4866849`.  
**Existing evidence branch:** `docs/bilingual-readiness-audit` (verify its current HEAD before using it).  
**Course submission deadline context:** 2026-12-21, 23:59 Asia/Taipei. Do not create the presentation/PDF in this task.

---

## 0. Product Owner intent — authoritative requirements

The Product Owner has confirmed:

1. DaiDai must use **Gemini Cloud for all AI inference**. The Product Owner no longer operates or wants to use a local AI server, Local Whisper server, local GPU transcription service, or local Qwen inference.
2. Native microphone capture on the phone remains local and is still required. “Cloud-only AI” does **not** mean removing Expo Audio, microphone permissions, local recording, VAD, recorder lifecycle management, or local file handling. The phone may record audio locally and upload it securely to Gemini Cloud for inference.
3. The current post-recording experience is too slow (roughly 10+ seconds in observed use). The Product Owner wants the Agent to inspect the actual end-to-end pipeline before changing it.
4. The two main user-facing voice workflows are:
   - **Learning / Home voice analysis:** record speech, transcribe it, then analyze/translate it into Taiwan Traditional Chinese, Pinyin, Vietnamese/English glosses, chunks, topics, and domain terms.
   - **Conversation / two-way communication:** record either the user's or the Taiwan partner's speech, understand/transcribe it, then produce the conversational translation and required language fields.
5. The Product Owner suspects the two sequential Gemini calls may currently use the same shared model pool. Verify this from the actual code and runtime configuration. If a single Gemini Cloud call can return both a faithful transcript and the required translation/learning output without unacceptable accuracy loss, **prefer one call per voice interaction**.
6. Accuracy is more important than forcing one call. Do not merge steps just to reduce API calls if that causes missed words, altered intent, mistranslated Taiwan Mandarin, wrong Pinyin, or missing learning fields. If the single-call candidate does not meet the evidence-based quality gate, keep the safest two-stage Cloud pipeline and explain why.
7. The Agent must first audit and benchmark, then make the implementation decision. Do not assume the answer before inspecting the repository, current Google API support, and actual results.
8. Save useful, truthful, reproducible project evidence for the course submission. Do not create a presentation or PDF unless separately asked.

**The Agent is authorized to implement the best evidence-supported solution within the scope below.** The Agent is not authorized to merge any code or documentation branch into `main`, `master`, or `develop`.

---

## 1. Mandatory safety, scope, and governance rules

### 1.1 Branch and change governance

- Start by checking repository status, current branch, HEAD, remotes, uncommitted changes, and the latest commit on the known code branch.
- Verify that `1146cb55385041373277d32823476b795d1b813c` is still the intended code baseline. If the branch has advanced, inspect and record the newer commits; do not reset or overwrite work.
- Create a **new dedicated code branch** from the verified current code branch, for example:
  `feat/cloud-only-audio-one-call`
- Keep code and submission evidence in separate branches, consistent with the existing project governance. Create/use a separate documentation/evidence branch only after verifying the current evidence branch and its parent.
- Never commit directly to `main`, `master`, or `develop`.
- Do not merge branches, open/merge a PR, or alter protected branches. Stop after commits and provide exact branch/commit references for Product Owner review.
- Do not force-push, rebase shared branches, delete prior branches, or discard user work.
- Before each commit, inspect the complete diff and run the relevant tests.

### 1.2 Preserve these existing capabilities

Do not regress or casually remove:

- Expo Audio/native microphone recording and permissions.
- `recorderController`, `useRecorder`, recording cancellation, silence detection, minimum-duration checks, cleanup, and safe error reporting.
- The B3/B4/B5 bilingual hardening behavior already present in the current baseline.
- Taiwan Traditional Chinese normalization/guardrails; never introduce Simplified Chinese output.
- Pinyin tone marks and alignment with the actual Taiwan Traditional Chinese output.
- Vietnamese and English gloss fields and the current app-language display rules.
- Offline phrasebook/cache for **non-AI lookup** where it is still useful. The Product Owner is removing local AI inference, not local SQLite, cache, or deterministic lookup.
- Session isolation, turn ordering, sender identity (`me` vs `partner`), polite/casual register, context handling, saved conversations, vocabulary, FSRS, and persistence.
- Existing Gemini API key handling through SecureStore. Never print, commit, upload, or expose API keys, bearer tokens, or secrets.

### 1.3 No fabricated evidence

- Do not claim live Gemini tests passed unless a real API call was executed successfully with an authorized key and its result was captured.
- Do not claim device QA passed without testing a physical device.
- Do not claim one-call accuracy parity based only on mocked unit tests, prompt inspection, model marketing, or a few hand-picked examples.
- Do not invent latency measurements, model IDs, usage/cost, audio recordings, screenshots, ground-truth transcripts, or course evidence.
- Separate each result as **verified by automated test**, **verified by live API**, **verified on physical device**, **inferred from code**, or **not verified / blocked**.
- Never put user audio, transcript, API key, token, or personal content in logs or Git without explicit approval. Prefer ephemeral/local-only audio benchmark assets and anonymized metadata.

---

## 2. Phase A — Establish the actual current architecture before changing code

Produce a source-backed inventory. Do not begin implementation until this inventory is complete.

### 2.1 Trace every audio/voice entry point across the entire app

Search the whole repository, not just the two screens, for all references and call paths involving (names may have changed):

- `transcribeLocal`, `transcribeSpeech`, `processAudio`, `translateConversationTurn`, `translateInstantFirstPass`, `analyzeText`, `analyzeBackgroundSecondPass`.
- `AUDIO_ANALYSIS_SCHEMA`, `SPEECH_TRANSCRIBE_SCHEMA`, `CONVERSATION_TURN_SCHEMA`, `INSTANT_TRANSLATION_SCHEMA`.
- `getLocalGpuCandidates`, `probeLocalGpuCandidates`, `checkLocalGpuConnection`, `LOCAL_AI_URL`, `EXPO_PUBLIC_LOCAL_AI_URL`, `cachedLocalGpuUrl`, `lastWorkingGpuUrl`, `localGpuToken`, `getLocalGpuUrlSetting`, `setLocalGpuUrlSetting`.
- `refineTextWithLocalQwen`, Qwen, Whisper, GPU, local transcription, and any local AI service or environment variable.
- `useRecorder` consumers and `VoiceButton` callbacks.

Classify each consumer and document:

1. Screen/component and user action.
2. Audio file creation and stop/auto-stop behavior.
3. Whether it invokes local inference, Gemini Cloud, or both.
4. Number and order of model/API calls.
5. Model-selection function and configured model pool used for each call.
6. Whether model calls are sequential, parallel, conditional, cache-hit, fallback, or background-only.
7. Which work blocks the UI and which work happens after the first result.
8. Fields returned and consumed by the UI/database.
9. Retry/fallback behavior, timeouts, model discovery, and any quota waits.

At minimum, inspect the current active implementations in:

- `src/screens/HomeScreen.tsx`
- `src/screens/ConversationScreen.tsx`
- `src/components/SpeakPractice.tsx`
- `src/components/VoiceButton.tsx`
- `src/screens/AiChatScreen.tsx`
- `src/screens/FieldScreen.tsx` if voice behavior is present
- `src/hooks/useRecorder.ts`
- `src/utils/recorderController.ts`
- `src/services/api.ts`
- `src/services/aiPrompts.ts`
- `src/services/modelCapabilities.ts`
- `src/services/gpuDiscovery.ts`
- `src/services/geminiTransport.ts`
- `src/services/diagnostics.ts`
- `src/components/ApiKeySettingsModal.tsx`
- related database settings/repositories, tests, CI workflows, and Expo/EAS configuration.

### 2.2 Explicitly resolve a possible architecture trap

The current baseline contains an `AUDIO_ANALYSIS_SCHEMA` that returns both `transcribed_text` and `items`, but the known `processAudio()` implementation was observed to do:

`transcribeSpeech(audio) -> analyzeText(transcribed_text)`

Inspect all references to `AUDIO_ANALYSIS_SCHEMA` and determine whether it is unused, legacy, partially implemented, or already intended for a one-call audio-analysis flow. Do not assume that merely having this schema proves the one-call path works.

The current ConversationScreen path was observed to do:

`transcribeSpeech(audio) -> translateInstantFirstPass(transcript)`

and may trigger `analyzeBackgroundSecondPass()` later for eligible complex-domain turns. There is also a separate `translateConversationTurn()` implementation with its own local STT -> cloud STT fallback -> text translation flow. Determine which implementations are actually called by current screens and which are dead/legacy code. Avoid optimizing dead code while leaving the active path unchanged.

### 2.3 Verify the exact current model behavior

Inspect `callGemini()` and every call site. Confirm with file/line references:

- The default `MODEL_POOL` order and whether `EXPO_PUBLIC_GEMINI_MODEL` can override it.
- The `AI_CHAT_MODELS` pool and whether it is separate from the audio paths.
- Whether the two active audio-stage calls pass `overrideModels` or use the same default pool.
- Whether they pass `thinkingLevel`; do not confuse AI Chat `Flash`/`Reasoning` with audio task configuration.
- Whether the model that actually succeeds can be identified in diagnostics.
- How `getAvailableModelsForKey()` filters models, how long the capability cache lasts, and what occurs if the `/models` request fails or times out.
- Whether a stale or unavailable model causes sequential fallback attempts and how much time each attempt can add.
- How 404/400/429/500/502/503/504/network failures, cooldowns, and multiple API keys are handled.
- Whether an operation can wait for quota retry/retry-after or model fallback.
- The difference between a configured preferred model and the model that actually returned the result.

**Important preliminary code observations to verify, not blindly assume:**

- In the known baseline, the general-purpose `MODEL_POOL` starts with `gemini-3.5-flash-lite` unless a valid `EXPO_PUBLIC_GEMINI_MODEL` override is placed first. Other configured candidates include `gemini-3.6-flash`, `gemini-4-hydrogen`, `gemini-3.5-flash`, `gemini-3.8-flash`, and others.
- Both `transcribeSpeech()` and `translateInstantFirstPass()` appear to call the same `callGemini()` without a task-specific model override. `analyzeText()` also uses the shared pool.
- The current audio `callGemini()` call sites do not explicitly pass `thinkingLevel`; therefore the code does not force High thinking for these two steps. Runtime model defaults still need checking.
- `getAvailableModelsForKey()` has a 10-minute model capability cache and a per-page request timeout; the actual cold-start cost must be measured.
- The model capability filter checks `generateContent` support, which by itself does not prove a model supports the audio input, response schema, locale, and output requirements needed by DaiDai.

### 2.4 Trace all UI waiting behavior

Find where `isProcessing`, `isTranscribing`, `disabled`, loading labels, and microphone controls are set/reset.

Verify whether users can record another turn while a preceding turn is being processed. Do not enable concurrent recordings casually. If proposed, design a strict queue that preserves:

- original start/stop order;
- `sender` association;
- session ID association;
- output ordering;
- no duplicate processing;
- safe cancellation and cleanup;
- limits on queued audio memory/storage.

This is secondary to the main one-call/Cloud-only objective and must not distract from it.

---

## 3. Phase B — Remove Local AI inference as an active runtime path

The Product Owner explicitly wants Cloud-only AI. Implement this comprehensively across the app, not only in the two main screens.

### 3.1 Required end state

- Every speech-to-text, audio understanding, translation, domain analysis, and generative task uses a supported Gemini Cloud API path.
- No audio flow attempts an old local GPU/Whisper endpoint before Gemini.
- No runtime network request is sent to a Local GPU URL.
- No AI inference is delegated to local Qwen or another local model.
- Keep native audio capture and local deterministic utilities as described in §1.2.

### 3.2 Local GPU settings and stored values

- Inspect the Local GPU settings card in `ApiKeySettingsModal` and all settings/database dependencies.
- Remove or clearly retire obsolete Local GPU controls from the active UI once no runtime path uses them.
- Keep database migrations/backward compatibility safe. Do not wipe, overwrite, or print previously saved GPU URL/token without need. If old values remain in storage, document that they are legacy and ignored; do not send them anywhere.
- Remove unused Local GPU discovery/network code only after proving there are no remaining callers. Do not break native recording, microphone state, or other settings.
- Remove Local AI environment variables from example/config documentation if obsolete, but do not modify user secrets or deployment settings without evidence.
- `refineTextWithLocalQwen()` is currently understood to be a no-op; verify every caller. Remove or rename dead abstractions if safe and useful.

### 3.3 Tests for the Cloud-only invariant

Add regression tests proving:

- `transcribeSpeech()` no longer tries `transcribeLocal()`.
- The active Home/Learning voice path does not probe `/health`, `/transcribe`, or any Local GPU URL.
- The active Conversation path does not probe or upload to a Local GPU endpoint.
- Other active voice consumers (SpeakPractice, AI Chat voice input, etc.) also use Cloud-only STT.
- Legacy saved local URL/token values do not cause requests or errors.
- No local model dependency remains in the active audio inference call graph.

Do not break local cache/phrasebook lookups that do not invoke a model.

---

## 4. Phase C — Current Google model/API research and feasibility matrix

Use current official Google documentation and exact API references. Record access date, model ID, endpoint, required authentication/project/location, supported input/output modalities, supported structured output, system instruction support, thinking support, region, lifecycle stage, and whether it is actually compatible with the app's current user-provided API key model.

### 4.1 Candidate categories to compare

**Candidate group 1 — Single-call general multimodal Gemini**

A general-purpose Gemini model with verified audio input and JSON/structured output could receive the audio once and return both:

- a faithful source transcript;
- Taiwan Traditional Chinese translation/normalization as appropriate;
- tone-marked Pinyin;
- Vietnamese and English glosses needed by the current UI;
- any mandatory study fields required by the Home flow.

Check the latest supported general model candidates, including current stable public models in the current model catalog (for example `gemini-4-hydrogen`, `gemini-3.8-flash`, or other current supported IDs). These are candidates for verification, not hard-coded conclusions. Test the exact REST API method and request body used by the app.

**Candidate group 2 — Dedicated transcription model + text translation**

Google's current documentation describes dedicated transcription models, including:

- `gemini-transcribe-1` / `gemini-transcribe-live-1`;
- `gemini-3.5-transcribe` / `gemini-3.5-transcribe-live`.

The official docs currently describe synchronous transcription via `GenerateContent` for the dedicated prerecorded-audio models. However, the dedicated transcription model cards indicate audio-to-text specialization and limitations such as no system instructions / structured output for the transcription-specific model. These are ASR candidates, not automatic one-call translation solutions.

**Do not assume these specialized model IDs work with the app's existing `generativelanguage.googleapis.com` Gemini API key and request format.** Verify the exact API surface, authentication mode, project/location requirements, public availability, and billing implications. Some Google Cloud Gemini Platform examples use `enterprise=True`, Google Cloud project/location, and `aiplatform.googleapis.com`; distinguish that from the app's current Gemini Developer API REST endpoint and user BYOK key.

If a dedicated Transcribe model requires a different Google Cloud product, credentials, paid setup, or new user configuration, do not silently introduce that dependency. Report it as a separate optional architecture path.

**Candidate group 3 — Current two-stage general multimodal STT + text translation**

Keep a baseline implementation for comparison. If it is accurate and one-call is not, optimize the two-stage path's model choices, Local AI removal, capability discovery, timeouts/fallbacks, and UI behavior rather than degrading accuracy.

**Candidate group 4 — Gemini Live / streaming**

Mention as a possible later architecture for true conversation-grade streaming only. Do not start a WebSocket/Live API rewrite in this task unless it is necessary and clearly proven to be the smallest safe way to meet the immediate scope. Treat it as a separate future work package.

### 4.2 Required current official sources to inspect

Begin with, but do not limit yourself to:

- Gemini Transcribe 1: https://docs.cloud.google.com/gemini/platform/models/gemini/transcribe-1
- Gemini 3.5 Transcribe: https://docs.cloud.google.com/gemini/platform/models/gemini/3-5-transcribe
- Choose a Gemini model: https://docs.cloud.google.com/gemini/platform/models/gemini/choosing-a-model
- Gemini Transcribe 1 model card: https://deepmind.google/models/model-cards/gemini-transcribe-1/
- Gemini API audio understanding and GenerateContent documentation: https://ai.google.dev/gemini-api/docs/audio
- Gemini API model list / model lifecycle / deprecations: https://ai.google.dev/gemini-api/docs/models and https://ai.google.dev/gemini-api/docs/deprecations

When official docs differ by product surface, record the difference precisely. Do not apply Vertex/Google Cloud Gemini Platform features to the Gemini Developer API just because the model name contains “Gemini”.

### 4.3 Runtime availability check

If an authorized runtime API key is available to the Agent through the existing secure environment, use it only for safe model capability/smoke testing. Never print or save it.

- Check actual model availability and `supportedGenerationMethods`.
- Test one minimal audio request only against candidate models that the official docs say support the required input modality.
- Test whether `responseSchema` / `responseMimeType` and any thinking configuration are accepted for the exact model and endpoint.
- Record the exact successful model ID and REST endpoint.
- If no API key is available (as was previously the case in Agent runs), mark runtime compatibility as **not verified**. Do not infer success from the ListModels endpoint alone.

Produce a **model decision matrix** with separate rows for STT, single-call audio-to-translation, and text-only translation. Include cost/latency/quality/access caveats only where supported by data.

---

## 5. Phase D — Measure the current baseline and evaluate one-call quality

### 5.1 Baseline timing instrumentation

The existing diagnostics ring buffer has model, HTTP status, elapsed time, attempt count, retry count, source and related fields, but lacks an explicit task label and per-stage total duration. Improve instrumentation without logging prompts, transcripts, audio, credentials, raw URIs, or personal information.

Add safe structured spans/events for:

- `audio_file_validation_ms`
- `audio_encoding_or_upload_preparation_ms`
- `local_ai_probe_ms` only during the transition audit; after Cloud-only cutover it should be absent/zero and have no request events
- `model_capability_discovery_ms`
- `gemini_request_ms`
- `gemini_fallback_or_retry_ms`
- `database_persist_ms`
- `ui_result_visible_ms` (measure where technically possible; if a React render timestamp is approximate, label it accordingly)
- `end_to_end_stop_to_result_ms`

Each Gemini event must identify a safe task label, e.g. `audio_study_single_call`, `audio_conversation_single_call`, `audio_stt_baseline`, `audio_translation_baseline`, `background_enrichment`, `ai_chat_voice_stt`, and the actual selected model ID. Also record input audio duration and approximate encoded byte size, not file path or transcript.

Ensure the settings diagnostics UI can reveal enough information to distinguish STT and translation calls, and can export/copy a sanitized diagnostic report if a safe, existing app pattern supports it. Do not add broad telemetry or send user behavior to an external analytics service.

### 5.2 A/B comparison design

Compare at least:

- **A — Existing two-call baseline:** Cloud STT followed by Cloud text translation/analysis, with Local AI bypassed for the comparison.
- **B — One-call candidate:** one Cloud multimodal request that receives audio and returns the transcript plus all immediate user-visible translation fields.
- **C — Dedicated STT + translation candidate:** only if the dedicated transcription model is compatible with the Product Owner's existing cloud credentials and has a genuine quality/latency advantage. This is expected to remain two cloud calls and is a benchmark/control, not the desired default if B meets quality.

Use exactly the same audio samples, user/partner direction, domain/context and language expectations across variants. Avoid model-specific prompt unfairness; keep instructions compact, equivalent, and documented.

### 5.3 Required audio test coverage

Use a balanced, privacy-safe benchmark. Prefer at least 30 real human-recorded short utterances (15 user/Vietnamese-or-mixed turns and 15 Taiwan partner/Mandarin turns) if the Product Owner's permitted samples are available. Include:

- common daily conversation;
- a short utterance (one to three words);
- a longer sentence;
- Taiwanese Mandarin colloquial particles and natural phrasing;
- Taiwan Traditional Chinese / Taiwan vocabulary;
- Vietnamese speech;
- natural English code-switching;
- domain/technical vocabulary;
- names, numbers, times, addresses, quantities, negation, and corrections;
- realistic mobile microphone noise / quiet speech where available.

Do not create fake audio or ground truth. Do not scrape copyrighted/private conversations. If no genuine audio samples or authorized API key are available, create the benchmark harness and test protocol, run only mocked/contract tests, and mark acoustic/live API evaluation **blocked / pending Product Owner samples and authorized credentials**. Do not call mocked results “accuracy evidence”.

Audio assets supplied by the Product Owner must remain local-only and gitignored unless the Product Owner explicitly approves committing anonymized, consented fixtures. Prefer storing only sample IDs and manually verified reference transcripts in a protected local benchmark directory; never commit personal conversations or private voice recordings.

### 5.4 Quality metrics and acceptance gate

Measure separately:

**Speech recognition:**
- Character Error Rate (CER) for Traditional Chinese.
- Word Error Rate (WER) or a suitable normalized token error metric for Vietnamese/English.
- Exact preservation of numbers, negation, names, technical terms, and speaker intent.

**Translation / learning output:**
- Human-reviewed semantic fidelity, using a consistent 1–5 rubric.
- Taiwan Traditional Chinese authenticity and correct script (no Simplified leakage).
- Pinyin correctness and tone marks, aligned to the returned Taiwan Traditional Chinese.
- Required Vietnamese/English gloss correctness.
- No missing required fields or schema drift.
- No hallucinated content absent from the source audio.

**Performance / efficiency:**
- Stop-to-first-visible-result P50/P90.
- Per-stage latency and actual API request count.
- Actual model ID, HTTP status, retries/fallbacks, and usage metadata when available.
- API calls and approximate cost/quota impact per completed user turn when the provider exposes reliable usage data.

**Proposed one-call acceptance gate (treat as a product decision threshold, not an already-proven benchmark):**

- No critical semantic error on any high-risk sample (negation, number, named entity, amount, time, or speaker attribution).
- One-call Chinese CER should not regress by more than 1 absolute percentage point against the two-call baseline on the same set; investigate every regression.
- Human-reviewed translation/intent score should remain within 0.2 points on a 5-point scale of the baseline, and no high-risk sample may receive a materially worse score.
- Taiwan Traditional Chinese, Pinyin and required output fields must meet the same validators and acceptance checks as the baseline.
- No hidden automatic second model call may be counted as a “single-call” result.
- The one-call path must be measurably faster in stop-to-visible-result latency and reduce normal-case model request count from two to one.

If the benchmark is too small or not independently reviewed, label results exploratory. If the live accuracy gate cannot be tested, do not assert that the one-call solution preserves accuracy; either keep the stable two-stage route as default or ship the candidate behind a non-default feature flag pending Product Owner device/API acceptance.

---

## 6. Phase E — Design and implement the best supported pipeline

Only after Phases A–D, choose and document one implementation path.

### 6.1 Preferred outcome, if evidence supports it

For both Home/Learning and Conversation, use one Cloud multimodal GenerateContent request per recorded utterance. The same request should return both:

1. a faithful source-language transcript (`transcribed_text` / `spoken_text`);
2. the required translation and language-learning content.

The implementation must use a model proven to accept audio input and the required JSON/structured response on the exact Gemini API product/endpoint and credentials actually used by DaiDai.

**Do not assume that the first model from the configured pool is suitable merely because it supports `generateContent`.** Audio modality, structured response schema, locale performance, model access, and actual latency must all be verified.

### 6.2 Home / Learning one-call output contract

Preserve existing `AIAnalysisResult` and `AISentenceItem` consumers. The candidate output should include at least:

- source transcript;
- sentence list, preserving sentence boundaries where appropriate;
- Taiwan Traditional Chinese sentence;
- tone-marked Pinyin;
- Vietnamese gloss;
- English gloss where currently required;
- topic/category;
- validated chunks;
- domain terms with original term, Taiwan Traditional Chinese equivalent, Pinyin and Vietnamese meaning as currently required.

The model must not silently rewrite what was spoken in the source transcript to make it grammatically nicer. If the user asks for learning analysis, translation may be natural, but the transcript remains faithful and separately visible.

Use a compact, explicit schema. Reuse or refactor `AUDIO_ANALYSIS_SCHEMA` if appropriate, but confirm the actual endpoint/model supports the schema. Ensure the returned result still feeds `ConfirmCard`, saving, vocabulary, and other existing UI correctly.

Do not return an oversized tutorial/essay on a short utterance. Keep immediate response fields compact. If extended pedagogical explanations are needed, make them optional/on-demand or non-blocking without causing a second automatic call on every normal interaction.

### 6.3 Conversation one-call output contract

Preserve the ConversationScreen behavior and the `ConversationMessage` contract, including:

- original spoken text;
- sender (`me` or `partner`);
- Taiwan Traditional Chinese phrase / translated phrase as currently expected;
- Pinyin;
- Vietnamese translation;
- English translation when app language requires it;
- chunks only when valid;
- context-aware translation for short/deictic/context-dependent expressions;
- polite/casual register selection;
- domain field and limited relevant native corrections;
- source badge / status, with honest meaning (e.g. Cloud vs offline phrasebook, not an incorrect “local GPU” label).

For `sender='me'`, the model must handle Vietnamese, English, Taiwan Traditional Chinese, and natural code-switching as supported by the existing product behavior, and translate naturally into Taiwan Traditional Chinese.

For `sender='partner'`, the model must faithfully capture Taiwan Mandarin/Traditional Chinese and provide the appropriate Vietnamese/English meaning for the learner. Do not translate an already-spoken Taiwan Chinese sentence into an artificial alternative Chinese sentence unless the current UI explicitly requires normalized `translation_tw`.

Include recent context only when the utterance is genuinely context-dependent, with existing session isolation and register rules. Do not indiscriminately attach all history to every audio request.

### 6.4 Background enrichment and “one call” accounting

The current ConversationScreen can launch `analyzeBackgroundSecondPass()` after a translation for some complex-domain turns. It does not block the first translation but it is still another Cloud model request.

- Report this honestly in the architecture and request-count accounting.
- The normal immediate one-call path must not silently trigger an automatic background model call for every turn.
- If background enrichment has measurable user value, make it lazy/on-demand, user-configurable, or limited to cases where the user explicitly requests deeper analysis. Preserve useful existing functionality without obscuring the true model-call count.
- Deterministic operations (chunk validation, Traditional Chinese normalization, Pinyin basic validation, cache and DB work) should remain local where safe; do not invoke another model for deterministic checks.

### 6.5 If one-call quality is not sufficient

Keep the two-stage Cloud design, but:

- eliminate Local AI probing entirely;
- use the best verified STT candidate and best verified translation candidate, which may be different model IDs if supported by the actual credential/API product;
- pass explicit task-level model overrides rather than relying blindly on one generic pool;
- select a minimal/low-thinking configuration only if supported by that exact model/API and confirmed by tests;
- shorten model fallback chains for latency, but maintain a reliable fallback model and transparent errors;
- cache model capability checks safely and avoid per-utterance model-list requests;
- avoid unnecessary second-pass analysis and oversized output contracts;
- show the transcript/partial result as soon as safe, then the translated result without freezing the whole screen unnecessarily.

Do not introduce a new provider, a local inference service, a new paid dependency, or new account setup without Product Owner approval.

---

## 7. Phase F — Gemini call strategy and performance hardening

Inspect the existing `callGemini()` architecture and apply only evidence-backed improvements.

### 7.1 Task-specific model routing

Create explicit task profiles (or an equivalent clean abstraction), e.g.:

- `AUDIO_TO_TRANSLATION` — multimodal audio input, transcript + translation output;
- `AUDIO_STT` — dedicated transcription only if the separate-stage fallback is selected;
- `TEXT_TRANSLATION` — text-only translation;
- `BACKGROUND_ENRICHMENT` — optional/on-demand enrichment;
- `AI_CHAT` — retain separate Flash/Reasoning behavior.

Keep task model choice explicit and auditable. Avoid silently routing audio through an AI Chat reasoning model.

### 7.2 Thinking settings

- Identify whether thinking configuration is supported for each selected model/API.
- For short transcription and ordinary translation, test minimal/no-thinking configurations where supported.
- Do not add `thinkingConfig` to models that do not support it.
- Do not interpret an omitted `thinkingLevel` as proof that the model uses no reasoning; record the actual model default or unknown status.
- Do not change AI Chat Reasoning mode as part of this task unless necessary to avoid a shared regression.

### 7.3 Fallback and retry policy

- Distinguish retryable transport/overload failures from invalid request/schema errors, authentication errors, and quota exhaustion.
- Avoid serially trying a long list of models for routine requests.
- Use a small, verified primary + fallback set per task.
- Do not treat `ListModels` as proof that `generateContent` will succeed.
- Ensure a fallback model supports the same audio/input/output feature set; a text-only-compatible model is not a valid audio fallback.
- Keep retries bounded and capture safe diagnostics.
- Do not add a retry that duplicates a successful paid inference request.

### 7.4 Payload and UI

- Measure Base64 conversion and request payload size.
- Avoid unnecessary image/audio copies or repeated encoding.
- Confirm generated file MIME type is correct for the actual recording extension/content.
- Keep prompts concise but precise, with robust instructions for Taiwan Traditional Chinese, language auto-detection/code-switching, verbatim transcript, translation, and JSON output.
- Keep output token budgets proportional to the output schema, but do not assume a smaller token cap automatically improves server latency.
- Make the UI distinguish recording, uploading, transcribing, translating, and saving when helpful, without showing misleading progress.
- Do not say “instant” in UI copy unless measured performance justifies it.

---

## 8. Phase G — Automated regression and integration tests

Add tests covering the current and new behavior. Preserve the existing test suite and run all affected suites.

### 8.1 Cloud-only tests

- Local endpoints are never probed or uploaded to in active voice flows.
- Local URL/token legacy settings are ignored safely.
- Cloud STT is called directly after valid recording finalization.
- No local Qwen/Whisper service is required to start or use the app.
- All active voice consumers use the intended cloud routing.

### 8.2 One-call tests

For the single-call path, where adopted:

- one audio user interaction results in exactly one normal-case Gemini model generation request;
- no second sequential STT or translation call follows it;
- no unintended automatic background enrichment call occurs;
- result contains both transcript and every required translation field;
- JSON schema validation and safe fallback/error behavior work;
- `sender='me'` and `sender='partner'` use the correct directional prompt;
- `appLanguage='vi'` and `'en'` output/display expectations remain correct;
- context/register and session ID are correct;
- result ordering is stable and no stale-session update appears;
- retries occur only on explicitly classified retryable failures and remain bounded.

### 8.3 Quality guardrails

- Taiwan Traditional Chinese output; no Simplified Chinese leakage.
- Pinyin is Latin script with tone marks, aligned with returned Chinese.
- Preserve exact source transcript separately from translated output.
- Preserve numbers, names, domain terms, negation, question/command intent, and code-switching.
- Do not hallucinate words when the audio is silent/noisy/unclear; return safe empty/uncertain state.
- Validate that all Home `ConfirmCard` and Conversation UI fields remain populated and semantically correct.

### 8.4 Recorder and lifecycle tests

- Short recording under the minimum duration is rejected safely.
- Normal manual stop and silence auto-stop both work.
- Cancel/unmount cleanup does not submit audio.
- Multiple turns do not overlap or duplicate.
- `isProcessing` is always cleared after success/failure.
- Audio temp files are deleted after the request settles, including failures.
- Do not regress the prior B5 `recorderController` fixes.

### 8.5 Testing evidence

Run and report:

- relevant unit tests;
- full `npm test` suite;
- TypeScript check;
- lint/static checks if configured;
- Expo Doctor / public config checks;
- CI workflow result;
- Android/iOS build results where available.

Do not claim a physical device test from a successful build. Do not claim live STT/translation quality from mocks.

---

## 9. Phase H — Device acceptance plan for the Product Owner

Create a concise bilingual QA checklist (English repository artifact, Vietnamese explanation to Product Owner) for a physical phone.

At minimum include:

1. Open app with Wi-Fi, then with mobile data.
2. Confirm the Local GPU settings are no longer required; no local server is running.
3. Home/Learning: record and analyze short Vietnamese sentence, long Vietnamese sentence, Taiwan Mandarin sentence, English/code-switched sentence, and a domain term.
4. Conversation: record from `me` and `partner` sides, both directions, and compare transcript + translation with what was said.
5. Confirm Traditional Chinese, Pinyin, Vietnamese/English glosses, saved messages and auto-speak behavior.
6. Switch UI language Vietnamese/English and repeat one test each.
7. Verify the first request after app cold start and following requests separately.
8. Verify errors with airplane mode, invalid/unavailable API key, and rate limit simulation where possible (do not intentionally burn quota).
9. Confirm no audio remains in temporary storage after processing.
10. Record exact app build number, device/OS, network type, model ID, latency, result screenshot, and pass/fail for each case.

Keep the checklist pending until the Product Owner has actually executed it. Mark each result as `NOT RUN` initially.

---

## 10. Phase I — Submission evidence preservation

Create a new evidence directory, keeping it separate from code where possible:

`docs/project-evidence/cloud-only-audio-optimization/`

Required evidence files (English):

1. `CLOUD_ONLY_AUDIO_ARCHITECTURE_AUDIT.md`
   - Current before-state call graphs and screen-by-screen paths.
   - Exact locations where Local AI was used and how it was retired.
   - Model routing and thinking behavior.
   - Why one-call was or was not accepted.

2. `GEMINI_MODEL_AND_API_COMPATIBILITY_MATRIX.md`
   - Current official model IDs, stable/preview stage, endpoints, API surfaces, input/output modality, schema/system instruction/thinking support, authentication, project/location needs, access status, source links and access date.
   - Clearly distinguish Google Cloud Gemini Platform / Vertex / enterprise surfaces from the Gemini Developer API endpoint used by app BYOK.
   - Do not put credentials in this file.

3. `AUDIO_PIPELINE_BENCHMARK_PROTOCOL.md`
   - Sample selection, anonymization, reference transcript procedure, test rubric, metrics, environment, and limitations.

4. `AUDIO_PIPELINE_BENCHMARK_RESULTS.md`
   - Real measured latency and accuracy results only.
   - Include baseline, candidate, P50/P90, per-stage timings, model IDs, request counts, failure rates and review method.
   - If live data is blocked, explicitly state why and list exact pending tests; do not fill values with estimates.

5. `CLOUD_ONLY_AUDIO_IMPLEMENTATION_REPORT.md`
   - What changed, key code paths, decisions, trade-offs, files, commits, tests, CI/build links, and known limitations.

6. `PRODUCT_OWNER_DEVICE_QA.md`
   - Device checklist from §9, initially `NOT RUN` unless verified.

7. `ISSUE_REGISTER.md`
   - Each issue with ID, severity, evidence, status, owner, and next action.

8. `AI_ASSISTANCE_AND_STUDENT_CONTRIBUTION.md`
   - Accurate distinction between AI-generated implementation/tests and Product Owner/student decisions, review, acceptance, test execution, and reflection.

Update the existing final-submission evidence index/plan (currently known as `docs/project-evidence/final-submission/ENGLISH_PRESENTATION_EVIDENCE_PLAN.md`) with links to these new evidence artifacts. Do not create presentation slides, a PDF, or YouTube content in this task. Do not invent a demo link or screenshots. Preserve genuine screenshots only when actual UI/device execution has occurred and the Product Owner authorizes retaining them.

For every evidence item, record:

- repo path;
- branch;
- commit SHA;
- date/time in Asia/Taipei;
- exact command/test/run ID where applicable;
- source of evidence (automated, live API, physical device, code inspection);
- limitation or pending item.

---

## 11. Final delivery format to Product Owner

At completion, reply in Vietnamese and provide:

### A. What was found
- Current real call flow for each screen.
- Whether the two calls really use the same model pool and which model IDs succeeded in actual tests (or say unknown).
- How many total model calls happen, including background enrichment.
- Exact Local AI path and configuration that was removed/disabled.
- Main measured sources of latency.

### B. Decision
- One-call adopted, conditionally adopted behind a flag, or rejected.
- Why, supported by measured accuracy and latency evidence.
- Exact primary/fallback model IDs and API endpoint if verified.
- Whether the chosen model uses Minimal/no thinking, provider default, or unknown.

### C. Results
- Before/after call counts and latency (P50/P90, test conditions).
- Accuracy metrics and high-risk sample outcomes.
- Tests/CI/build status with links.
- Physical-device QA status, explicitly pending if not executed.

### D. Git governance
- Code branch and commit SHA(s).
- Documentation branch and commit SHA(s).
- Changed-file summary.
- Confirm that no protected branch was merged or modified.

### E. Submission evidence
- Links/paths to every evidence file in §10.
- What can be used in the final course presentation and what remains pending.
- AI assistance and student contribution disclosure.

Do not say “finished perfectly” or “accuracy preserved” without evidence. Be explicit about blockers and pending Product Owner tests.

---

## 12. Stop conditions

Stop implementation and report the blocker (without discarding the audit) if:

- The current branch has uncommitted user work that cannot be safely isolated.
- The only one-call model requires new credentials, a new paid Google Cloud product, or a different account setup not already available, and no approved alternative exists.
- One-call benchmark quality is materially worse than the current two-stage baseline.
- An API migration would break existing BYOK users or require destructive SecureStore/settings changes.
- The candidate requires weakening Taiwan Traditional Chinese, Pinyin, transcript-faithfulness, or bilingual output constraints.

When blocked, preserve the Cloud-only path and audit/evidence artifacts that are safe to complete; do not fabricate a successful optimization.

---

## 13. Critical product principle

**DaiDai is a Taiwanese Mandarin learning and communication app, not a generic speech demo.** The correct optimization is not merely “fewer API calls” or “the fastest Flash model”. It is the fastest Cloud-only pipeline that reliably understands the actual speech, preserves the original meaning, produces authentic Taiwan Traditional Chinese, correct Pinyin and useful Vietnamese/English support, and feels responsive during a real conversation.

Prefer one normal-case model call per voice turn when proven accurate. If the evidence does not support it, keep a two-stage Cloud pipeline and make it fast and honest rather than shipping a faster but less trustworthy translator.
