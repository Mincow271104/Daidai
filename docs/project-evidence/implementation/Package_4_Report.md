# DaiDai 2.0 — Package 4 Implementation Report: Speech Processing Reliability + Context-Aware Conversation & Situational Roleplay

**Public Academic Baseline:** [FINAL_PROJECT_PROPOSAL_PUBLIC.md](../final-submission/FINAL_PROJECT_PROPOSAL_PUBLIC.md) (§2.2, §3.1, §3.4, §3.5, §4, §7)  
**Proposal Traceability:** [Proposal_Traceability.md](../final-submission/Proposal_Traceability.md)  
**Code Branch:** `feature/package-4-speech-conversation` (branched from accepted Package 3 `b6a2847f87672b26b836a83db0dd5ed9b6ed31eb`)  
**Code Commit SHA:** [`ee85b329e0ddd40980cea511b68bc413bf8d6b4a`](https://github.com/Mincow271104/Daidai/commit/ee85b329e0ddd40980cea511b68bc413bf8d6b4a)  
**Ubuntu CI Run:** [`48481291856`](https://github.com/Mincow271104/Daidai/actions/runs/48481291856) (`completed`, `success`, 44s — Node `npm test` + Python `test_gpu_auth.py` + Python `test_gpu_server_concurrency.py` + `tsc` + `expo-doctor` + `expo config`)

**Review Status:** `PACKAGE 4 IMPLEMENTED — AUTOMATED CI VERIFIED — PHYSICAL DEVICE BENCHMARK DEFERRED — AWAITING PRODUCT OWNER ACCEPTANCE`

---

## 1. Scope Summary (WP-04 & WP-07)

Package 4 integrates two approved work packages without altering six-tab navigation, SQLite schema v3, or Package 2 security controls:
- **WP-04 (Speech Processing Reliability):** Safe recording duration cap, unmount/interruption cleanup, transient vs. persistent audio file lifecycle, removal of hardcoded private LAN IPs from GPU discovery, ~600 ms concurrent GPU probing with 30 s negative caching, non-blocking FastAPI Whisper inference (`asyncio.to_thread` + `asyncio.Lock`), safe non-`zh` domain prompt hints, and a reproducible audio benchmark protocol.
- **WP-07 (Context-Aware Conversation & Situational Roleplay):** Context-eligible 2-turn / 5-minute TTL window for follow-up/ellipsis utterances, visible Polite/Casual register control (`Lịch sự` / `Thân mật`), context- and register-isolated cache keys, explicit Taiwanese naturalness explanations for both correct and incorrect roleplay options, clear role badges with legacy fallbacks, grounded post-dialogue learning summary card, and small Taiwan-specific scenario expansion.

---

## 2. Workstream Details (Problem -> Approach -> Files -> Outcome -> Trade-offs)

### Workstream A — WP-04: Speech Processing Reliability

1. **Recording Lifecycle, Duration Cap & Cleanup (`src/utils/recorderLifecycle.ts`, `src/hooks/useRecorder.ts`, `src/screens/ConversationScreen.tsx`, `src/components/SpeakPractice.tsx`, `src/screens/AiChatScreen.tsx`, `src/components/NativeFeedbackModal.tsx`):**
   - **Problem:** `useRecorder.ts` lacked a maximum recording duration cap, only cleared JS timers on unmount without stopping active native recordings, and left transient `.m4a` cache files on disk after STT.
   - **Approach:** Verified Expo SDK 57 `expo-audio` declarations (`RecordingStartOptions.forDuration?: number` and `useAudioRecorder(options, statusListener)` with `RecordingStatus.isFinished`, `hasError`, `mediaServicesDidReset`). Extracted pure lifecycle convergence (`claimRecordingStop()`) in `src/utils/recorderLifecycle.ts` so manual stop, cancel, VAD auto-stop (`-38 dB`, `1500 ms`), native `forDuration`, JS safety cap (`DEFAULT_MAX_RECORDING_DURATION_MS = 60000`), and unmount cleanup converge at-most-once. Wrapped transient STT callers (`ConversationScreen`, `SpeakPractice`, `AiChatScreen`) in `finally` `cleanupTransientAudioFile(uri)`, while `NativeFeedbackModal` copies recordings to `FileSystem.documentDirectory` before transcription so `phrase_corrections.audio_uri` persists safely.
   - **Outcome & Trade-offs:** Deterministic Node tests verify lifecycle convergence and transient vs. persistent cleanup; physical iOS/Android hardware testing remains deferred.

2. **Local GPU Discovery & Settings State (`src/services/gpuDiscovery.ts`, `src/services/api.ts`, `src/components/ApiKeySettingsModal.tsx`):**
   - **Problem:** `getLocalGpuCandidates()` hardcoded `172.17.14.48:8000` and `172.17.14.63:8000` and probed candidates sequentially (1.2 s each).
   - **Approach:** Removed all hardcoded private LAN IPs. `probeLocalGpuCandidates()` probes configured/dev-host candidates concurrently with an ~600 ms `AbortController` budget, deterministic priority selection, and a 30-second negative cache keyed by a non-secret SHA-256 fingerprint (`getKeyFingerprint`). `ApiKeySettingsModal` displays concise connection state (`unconfigured` / `reachable` / `unauthorized` / `unavailable`) without exposing the Bearer token.

3. **Non-Blocking FastAPI Inference & Safe Field Prompts (`server/gpu_server.py`, `tests/test_gpu_server_concurrency.py`, `tests/requirements-gpu-auth.txt`, `.github/workflows/test.yml`):**
   - **Problem:** Synchronous `whisper_model.transcribe()` ran directly on the ASGI event loop, blocking `/health` and concurrent requests.
   - **Approach:** Wrapped synchronous inference in `await asyncio.to_thread(run_blocking_inference)` guarded by `_transcribe_lock = asyncio.Lock()`, preserving `finally` temp-file removal. Added `build_transcribe_initial_prompt()` to apply concise `FIELD_PROMPTS` hints safely for non-`zh` domain speech without forcing `zh` or overwriting explicit language parameters.

```mermaid
flowchart LR
  Mic["useRecorder (forDuration + VAD -38dB/1500ms + 60s cap)"] -->|m4a URI| Caller{"Caller Type"}
  Caller -->|Conversation / SpeakPractice / AiChat| Probe["probeLocalGpuCandidates (600ms parallel + 30s neg cache)"]
  Caller -->|NativeFeedbackModal| DocCopy["Copy to documentDirectory (persistent)"]
  Probe -->|Reachable| GPU["FastAPI /transcribe (Bearer + asyncio.Lock + to_thread)"]
  Probe -->|Unavailable / Timeout| Gemini["Gemini Multimodal STT Fallback"]
  GPU --> Cleanup["finally: cleanupTransientAudioFile (cache only)"]
  Gemini --> Cleanup
```

### Workstream B — WP-07: Context-Aware Conversation & Situational Roleplay

1. **Context Window, Register & Cache Isolation (`src/services/conversationContext.ts`, `src/services/api.ts`, `src/screens/ConversationScreen.tsx`, `eval/taiwan_cases.json`):**
   - **Problem:** `translateInstantFirstPass()` had no short-term follow-up context, no Polite/Casual register control, and a single `conv_exact:${sender}:${fieldKey}:${text}` cache key.
   - **Approach:** Added `isContextDependentUtterance()`, `selectEligibleContextTurns()` (max 2 turns from the same `activeSessionId`, strict `< 5 min` TTL), `buildContextFingerprint()`, and `buildInstantCacheKey()` isolating cache entries by `sender`, `fieldKey`, `register` (`polite` | `casual`), and `contextFingerprint`. Added a compact `Lịch sự` / `Thân mật` segmented toggle in `ConversationScreen.tsx` backed by `speechRegisterRef` to avoid stale closures. Offline phrasebook matching runs only when context-free.

2. **Situational Roleplay & Grounded Summary (`src/types/index.ts`, `src/services/validators.ts`, `src/constants/scenarios.ts`, `src/utils/dialogueSummary.ts`, `src/components/DialogueModal.tsx`):**
   - **Problem:** Pre-baked and generated options lacked Taiwanese naturalness explanations, role badges needed consistent fallbacks for legacy custom scenarios, and the recap screen lacked a factual session summary card.
   - **Approach:** Added optional `explanation?: string` to `DialogueOption`, `validateDialogueTurnResponse()` in `validators.ts`, `explanation` fields on `FULL_DIALOGUE_SCHEMA` / `DIALOGUE_SCHEMA` and pre-baked `SCENARIOS`, plus 3 approved Taiwan-specific scenarios (`convenience_store`, `rental_housing`, `office_sync`). `DialogueModal` displays clear role headers (`resolveTurnRoles()`), naturalness feedback for both correct and incorrect selections (`getOptionExplanation()`), and a factual post-dialogue summary (`buildDialogueSummary()`, no fabricated scores) with duplicate-safe phrase saving (`termExists` + `insertVocabulary`).

---

## 3. Expo SDK 57 Verification & Known Limitations

- Verified against installed `node_modules/expo-audio/build/Audio.types.d.ts` (`RecordingStartOptions.forDuration`, `RecordingStatus.isFinished`, `hasError`, `mediaServicesDidReset`).
- **Deferred Device Benchmarks:** Physical iOS/Android audio preset measurements and live device walkthroughs remain **DEFERRED — NOT TESTED** under the owner's post-Package 5 build policy.
- **Residual `npm audit` Advisories:** Unchanged from Package 3 (5 moderate build/dev-tooling advisories, `npm audit` exit `1`; `package-lock.json` unchanged in Package 4).
