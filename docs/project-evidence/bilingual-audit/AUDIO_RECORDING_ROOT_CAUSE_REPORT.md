# DaiDai 2.0 — Audio Recording Pipeline Root Cause & Fix Report

- **Audit & Fix Code Branch:** `fix/bilingual-core-functionality-audit`
- **Verified Final Code Commit SHA:** [`1146cb55385041373277d32823476b795d1b813c`](https://github.com/Mincow271104/Daidai/commit/1146cb55385041373277d32823476b795d1b813c)
- **Prior Baseline Inspected:** `fix/bilingual-b3-final-hardening` @ `d27d47ad9cecb9d8209dff7cab937058d4866849`
- **Problem Trigger:** Product Owner screenshot (`bb67cc956122e17cb8331.jpg`) on real iPhone during `Quests -> Domain -> Roleplay` (`DialogueModal -> SpeakPractice`): user spoke into the mic, observed `Listening... (0s)` and `Done (0s)`, tapped **Done**, and nothing happened (no transcription, no grading, no visible error).

---

## 1. Enumerated Audio Consumer & Pipeline Topology

1. **Core Hook & Lifecycle:** `src/hooks/useRecorder.ts`, `src/utils/recorderLifecycle.ts`, and newly extracted pure controller `src/utils/recorderController.ts`.
2. **UI Consumers calling `useRecorder()`:**
   - `src/components/SpeakPractice.tsx` (used in `FlashCard.tsx` and `DialogueModal.tsx` inside `QuestScreen.tsx`)
   - `src/components/VoiceButton.tsx` (used in `HomeScreen.tsx`)
   - `src/screens/ConversationScreen.tsx`
   - `src/screens/AiChatScreen.tsx`
   - `src/components/NativeFeedbackModal.tsx`
3. **Playback & TTS Coordination:** `src/utils/speak.ts` (`expo-speech` + `AudioModule.setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true })`).
4. **Speech-to-Text (`STT`) Pipeline:** `src/services/api.ts` (`transcribeLocal` -> `/transcribe` FastAPI Whisper -> `transcribeSpeech` -> Gemini Cloud Multimodal `callGemini`), `processAudio` (`HomeScreen`), `translateConversationTurn` (`ConversationScreen`), and `audioUriToBase64`.

---

## 2. Root Cause Breakdown (Inspected Directly Against `expo-audio` Native Swift/Kotlin + App Code)

| ID | Component / Native Contract | Defect Identified in `d27d47a` | Runtime Symptom |
|---|---|---|---|
| **RC-01** | `useRecorder.ts:195-200` & `expo-audio` iOS/Android | `await recorder.prepareToRecordAsync()` was wrapped in `try { ... } catch { console.warn(...) }`, **swallowing prepare failures** without passing recording options (`prepareToRecordAsync(options)` recreates `AVAudioRecorder` + fresh file URL on iOS `AudioRecorder.swift:90-107`, and throws `AudioRecorderAlreadyPreparedException` on stale Android instances). | Recorder remained uninitialized or reused stale handle while UI still entered recording mode. |
| **RC-02** | `useRecorder.ts:200` vs `AudioModule.swift:444-466` & `AudioModule.kt:584-589` | `recorder.record({ forDuration })` bypassed `AudioRecorder.startRecording()` guards (`allowsRecording`, `currentState == .prepared`) on iOS and called `AVAudioRecorder.record(forDuration:)` directly, whose `false` failure return was ignored while `updateStateForDirectRecording()` forcibly marked `currentState = .recording`. Meanwhile on Android, `record()` silently no-ops if `!recorder.isPrepared`. `useRecorder` then never verified `recorder.getStatus().isRecording` / `recorder.isRecording`, immediately setting JS `isRecording = true` and `duration = 0`. | `Listening... (0s)` and `Done (0s)` appeared even when native audio capture had failed to start. |
| **RC-03** | `useRecorder.ts:217-221` | Timer used `setInterval(..., 1000)` only, leaving `duration` at `0s` for the entire first 999 ms even when real recording occurred, and lacked a native `isRecording` health check during polling. | Short replies (`0.6s–0.99s`) always showed `(0s)`; native stalls hung indefinitely. |
| **RC-04** | `SpeakPractice.tsx:196, 214`, `VoiceButton.tsx:63, 90`, `ConversationScreen.tsx:66, 246`, `AiChatScreen.tsx:125, 252`, `NativeFeedbackModal.tsx:72, 91` | Stop & auto-stop handlers gated processing behind `if (uri && durationMs >= 500)` with **no `else` branch**. Whenever `stopRecording()` returned `{ uri: null, durationMs: 0 }` (native failure, stopped/claimed transition, or catch block) or `< 500ms`, the tap on **Done** produced **zero visual feedback, error banner, or alert**. | Tapping **Done** did nothing silently. |
| **RC-05** | `useRecorder.ts:240` & `SpeakPractice.tsx:90-118` | When `status.metering` was `undefined` (unavailable or delayed before settling) or soft speech fell slightly above ambient noise (`-38 dB` threshold), `hasSpoken` stayed `false` and `SpeakPractice` unconditionally rejected the recording with 0% `no_speech` without attempting STT. | Valid captured audio could be silently graded 0% without transcription. |
| **RC-06** | `useRecorder.ts` + `speak.ts:62` | Tapping Start Recording immediately after TTS (`Listen`) could collide with active `Speech.speak()` / `allowsRecording: false` session switches (`AudioModule.swift:767-773` stops active recorders if `allowsRecording` becomes `false`). | Audio session conflict on start/tap in `SpeakPractice`. |
| **RC-07** | `api.ts:1359-1464` & `ConversationScreen.tsx:267` | `audioUriToBase64` did not check `FileSystem.getInfoAsync` for file existence or zero-byte capture; `transcribeSpeech` swallowed `callGemini` API/network errors returning `null`; `ConversationScreen` skipped transient cache cleanup when returning early offline. | Transport errors masqueraded as empty speech; cache audio leaked on offline exit. |

---

## 3. Architecture & Fixes Implemented (`1146cb5`)

1. **Shared Injectable State Machine (`src/utils/recorderController.ts`) & Hook Integration (`src/hooks/useRecorder.ts`):**
   - Invokes `stopTts()` (`Speech.stop()`) cleanly before switching `AudioModule.setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true })`.
   - Passes `RECORDER_PRESET_OPTIONS` (`RecordingPresets.HIGH_QUALITY` + `isMeteringEnabled: true`) into `prepareToRecordAsync(options)` so iOS allocates a fresh `AVAudioRecorder` + fresh file per session and Android stale-prepared errors recover via a single `stop()` + re-prepare retry before failing with `REC_PREPARE_FAILED`.
   - Calls bare `recorder.record()` (relying on JS `maxDurationTimer` for `maxDurationMs`) so iOS runs the guarded `startRecording()` path; immediately checks `postStartStatus?.isRecording || recorder.isRecording` and fails explicitly (`REC_START_FAILED`, restoring `allowsRecording: false`) instead of showing fake `0s` recording UI.
   - Uses monotonic `250ms` display tick updates (`wallDurationMs` cross-checked against native `durationMillis`), VAD polling with `DEFAULT_SILENCE_THRESHOLD_DB = -45`, 3-sample inactive-recorder stall guard (`REC_NATIVE_ERROR`), and `vadState: 'spoken' | 'silent' | 'uncertain'` discrimination.
   - Enforces file verification via `FileSystem.getInfoAsync(uri)` (`REC_FILE_MISSING`, `REC_FILE_EMPTY`), `< 500ms` explicit rejection + cache cleanup (`REC_TOO_SHORT`), and single-terminal-outcome locking across manual stop, VAD silence, `maxDuration`, native `isFinished`, `mediaServicesDidReset`, `cancel`, and `unmount`.
   - Emits privacy-safe bounded session diagnostics into `diagnostics.ts` (`session:<id>`, `phase`, `stopReason`, `vadState`, `errorCode` — never raw URIs, paths, tokens, or transcript text).
2. **All 5 Consumers + STT Boundary Fixed:**
   - `SpeakPractice.tsx`, `VoiceButton.tsx`, `ConversationScreen.tsx`, `AiChatScreen.tsx`, `NativeFeedbackModal.tsx`, `HomeScreen.tsx` (cleanup on completion), and `api.ts` (`assertValidAudioFile`, MIME derivation in `transcribeLocal`, and non-silent propagation of `callGemini` errors in `transcribeSpeech`, plus clear `recorderSttUnavailable` notice when both GPU and BYOK key are absent).
3. **Automated Verification (`tests/bilingual_core_functionality_audit_test.mjs`):**
   - `REC-01` through `REC-18` all verified PASS (`18/18`) via deterministic injectable native/clock adapters and `api.transcribeSpeech`. Physical-device runtime verification on iPhone and Android remains pending PO execution (`PRODUCT_OWNER_DEVICE_QA.md`).
