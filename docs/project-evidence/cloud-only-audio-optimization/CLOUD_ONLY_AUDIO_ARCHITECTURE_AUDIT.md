# Cloud-Only Audio Pipeline Architecture Audit

- **Repository:** `https://github.com/Mincow271104/Daidai`
- **Audited Before-State Baseline:** `fix/bilingual-core-functionality-audit` @ [`1146cb55385041373277d32823476b795d1b813c`](https://github.com/Mincow271104/Daidai/commit/1146cb55385041373277d32823476b795d1b813c)
- **Implemented Cutover Code:** `feat/cloud-only-audio-one-call` @ [`bed102854868e85db5848960a01b25f7e67d4bc9`](https://github.com/Mincow271104/Daidai/commit/bed102854868e85db5848960a01b25f7e67d4bc9)
- **Evidence Branch:** `docs/cloud-only-audio-optimization`
- **Audit Timestamp:** `2026-12-13 18:04:09 UTC+08:00` (Asia/Taipei)
- **Evidence Source:** Direct source-code inspection across `src/` + verified automated CI Run [`49096144404`](https://github.com/Mincow271104/Daidai/actions/runs/49096144404)

---

## 1. Before-State Voice & Local AI Call Graphs (`1146cb5`)

Prior to cutover, every voice feature in DaiDai attempted a retired local Whisper GPU server over HTTP before falling back to two sequential Gemini Cloud calls:

1. **Home / Learning (`HomeScreen.tsx` -> `processAudio` in `src/services/api.ts`)**
   - `useRecorder` (`RecordingPresets.HIGH_QUALITY`, `isMeteringEnabled: true`) -> `processAudio(uri, field, durationMs, requestLang)`:
   - Step 1: `Promise.race([transcribeLocal(...), 7500ms])` -> `probeLocalGpuCandidates()` (`600ms` concurrent `/health` probe) + `FileSystem.uploadAsync(/transcribe)`.
   - Step 2 (if local returned text): deterministic Offline Phrasebook lookup, else `analyzeText()` (`callGemini` #1).
   - Step 3 (if local unavailable/failed — normal mobile runtime): `audioUriToBase64` -> `callGemini` STT (`buildProcessAudioSpeechPrompt`, shared generic `MODEL_POOL`, 250 tokens) -> `callGemini` `analyzeText` (`ANALYSIS_SCHEMA`, shared generic `MODEL_POOL`, 450–1400 tokens).
   - **Dead Schema Discovered:** `AUDIO_ANALYSIS_SCHEMA` existed in `src/services/api.ts` (`transcribed_text` + `items`) with **zero** callers anywhere in the repository.

2. **Conversation (`ConversationScreen.tsx` -> `processAndTranslateAudio`)**
   - `transcribeSpeech(uri, undefined, field, durationMs, requestLang)` -> `Promise.race([transcribeLocal(...), 7500ms])` -> fallback Gemini Cloud `callGemini` STT (`MODEL_POOL`).
   - `translateInstantFirstPass(spokenText, sender, field, ...)` -> Offline Phrasebook (for short `<=3` word VI or `<=4` char ZH utterances when context-independent) -> SQLite exact cache `b3:v1:<lang>:conv_*` -> `callGemini` translation (`INSTANT_TRANSLATION_SCHEMA`, shared `MODEL_POOL`, no explicit `thinkingLevel`).
   - Conditional Pass 3: `analyzeBackgroundSecondPass()` fired another `callGemini` (`BACKGROUND_ANALYSIS_SCHEMA`) asynchronously when `instant.source === 'gemini'` AND `!['daily','food','transport'].includes(field)` AND utterance length `>= 6` chars (`partner`) or `>= 4` words (`me`).
   - **Dead Function Discovered:** `translateConversationTurn()` (`api.ts:2772` pre-cutover) had **zero** callers across screens/components (alongside dead `SPEECH_TRANSCRIBE_SCHEMA` and `CONVERSATION_TURN_SCHEMA`).

3. **Additional Voice Consumers (`SpeakPractice.tsx`, `AiChatScreen.tsx`, `NativeFeedbackModal.tsx`)**
   - All called `transcribeSpeech()`, inheriting the 600ms–7500ms local GPU discovery stall before Gemini Cloud STT.

4. **Dead / No-Op Local Qwen Function & Startup Probe**
   - `refineTextWithLocalQwen()` returned its input string unchanged (`return text;`) with zero external callers.
   - `ensureGeminiKeysInitialized()` loaded `getLocalGpuUrlSetting()` into `cachedLocalGpuUrl`.
   - `ApiKeySettingsModal.tsx` called `checkLocalGpuConnection(gpuUrl, gpuToken)` whenever opened.

---

## 2. Shared Generic Model Pool & Measured Latency Contributors

Inspection of `callGemini()` in the baseline revealed four structural contributors to stop-to-result latency:

1. **Local GPU Probe & Upload Race (`600ms–7500ms` overhead when unreachable/flaky):** Active mobile users without a LAN Whisper server or with stale local URLs stalled on probe/timeout before Cloud STT even began.
2. **Sequential Two-Call Serialization:** Home (`STT` -> `analyzeText`) and Conversation (`STT` -> `translateInstantFirstPass`) paid two full TLS/JSON round-trips sequentially per turn (plus optional `analyzeBackgroundSecondPass` = 3 Cloud calls on complex domain turns).
3. **Unprofiled Shared 9-Model `MODEL_POOL`:** Both STT and translation routed through the same `MODEL_POOL` (including deprecated aliases `gemini-3.5-flash` / `gemini-3.7-flash` and `gemini-3.1-flash-lite`), with no `thinkingLevel` specified — meaning requests landing on `gemini-3.8-flash` (`medium` default thinking) or `gemini-4-hydrogen` (`high` default thinking) incurred extra reasoning latency on simple STT/translation.
4. **Blocking Cold-Start Discovery (`getAvailableModelsForKey`):** On cold start or key change, `/v1beta/models?pageSize=100` blocked up to `5000ms` per page prior to the first `:generateContent` request (`2500ms` bounded in this commit + instrumented in `model_capability_discovery_ms`).

---

## 3. Cloud-Only Retirement & After-State Architecture (`bed1028`)

### Retired Local AI Paths
- Deleted `src/services/gpuDiscovery.ts`.
- Removed `transcribeLocal()`, `pingServer()`, `getLocalGpuCandidates()`, `setLocalGpuUrlCache()`, `LOCAL_AI_URL`, `refineTextWithLocalQwen()`, and dead `translateConversationTurn()` from `src/services/api.ts`.
- Removed active Local GPU probing and form inputs from `src/components/ApiKeySettingsModal.tsx` and retired GPU UI labels across `HomeScreen.tsx`, `ConversationScreen.tsx`, `SpeakPractice.tsx`, `NativeFeedbackModal.tsx`, `src/i18n/en.ts`, `src/i18n/vi.ts`, `.env.example`, and `SETUP.md`.
- **Backward Compatibility Preserved:** `repository.ts` (`getLocalGpuUrlSetting`, `setLocalGpuUrlSetting`) and `secureKeys.ts` (`getLocalGpuToken`, `saveLocalGpuToken`) remain intact as dormant storage accessors so existing SQLite/SecureStore user data is never wiped or transmitted, and backup exclusion (`sit06`) stays verified. `server/gpu_server.py` remains archived and non-active in mobile runtime.

### After-State Cloud Routing & Feature-Flagged One-Call Decision

- **Task-Specific Cloud Profiles (`GEMINI_TASK_PROFILES` in `src/services/api.ts`):**
  - `AUDIO_STT`: `['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.8-flash']` (`thinkingLevel: 'minimal'`, `timeoutMs: 12000`)
  - `AUDIO_TO_TRANSLATION`: `['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.8-flash', 'gemini-4-hydrogen']` (`thinkingLevel: 'minimal'`, `timeoutMs: 14000`)
  - `TEXT_TRANSLATION`: `['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.8-flash']` (`thinkingLevel: 'minimal'`, `timeoutMs: 11000`)
  - `BACKGROUND_ENRICHMENT`: `['gemini-3.5-flash-lite', 'gemini-3.6-flash']` (`thinkingLevel: 'minimal'`, `timeoutMs: 11000`)
  - `AI_CHAT`: preserves `AI_CHAT_MODELS` (`flash` / `reasoning` behavior).
- **Safe Model Thinking & Parameter Adaptation:** `resolveSupportedThinkingLevel()` automatically maps `'minimal'` -> `'low'` for `gemini-3.8-flash` and `gemini-4-*` (which reject `minimal` with HTTP 400), and omits deprecated `temperature` for Gemini 3.5+/3.6+/4+ models per official Google documentation.

### Why One-Call Is Feature-Flagged Off by Default (Governance Decision)
Per benchmark acceptance gate §5.4 and stop condition §12:
- Both single-call multimodal paths are implemented cleanly (`processAudioOneCall` using `AUDIO_ANALYSIS_SCHEMA`, and `translateAudioTurnOneCall` using `CONVERSATION_AUDIO_ONE_CALL_SCHEMA`), suppressing automatic background Pass 2 calls when active so 1 turn = 1 model call.
- **However, neither live Gemini API credentials (`GEMINI_API_KEY`) nor the 30-sample consented human speech dataset exist in the automated build environment (`BLOCKED / NOT VERIFIED`).**
- Without real acoustic CER/WER and human rubric evidence on live audio, promoting one-call to default violates DaiDai's accuracy-first product principle. Therefore `audio_one_call_enabled` defaults to `'0'` (**two-stage Cloud baseline with Offline Phrasebook + cache shortcuts remains default**), while reviewers and the Product Owner can opt into **Experimental One-Call Audio Mode** directly in Settings or via `--manifest` benchmarking.
