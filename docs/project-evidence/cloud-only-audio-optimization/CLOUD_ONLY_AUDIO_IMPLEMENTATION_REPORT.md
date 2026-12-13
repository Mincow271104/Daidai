# Cloud-Only Audio Pipeline Implementation Report

- **Code Branch & Commit SHA:** `feat/cloud-only-audio-one-call` @ [`bed102854868e85db5848960a01b25f7e67d4bc9`](https://github.com/Mincow271104/Daidai/commit/bed102854868e85db5848960a01b25f7e67d4bc9) *(based on `fix/bilingual-core-functionality-audit` @ `1146cb55385041373277d32823476b795d1b813c`)*
- **Evidence Branch:** `docs/cloud-only-audio-optimization`
- **Implementation Date:** `2026-12-13` (Asia/Taipei, UTC+08:00)
- **Ubuntu CI Run:** [`49096144404`](https://github.com/Mincow271104/Daidai/actions/runs/49096144404) — `completed / success` (`1m13s`)

---

## 1. Summary of Implemented Changes (26 Files Changed, +1894 / -919)

### Phase B — Comprehensive Cloud-Only AI Cutover
- Deleted `src/services/gpuDiscovery.ts` and removed all active Local GPU / Whisper / Qwen probing (`transcribeLocal`, `pingServer`, `getLocalGpuCandidates`, `setLocalGpuUrlCache`, `LOCAL_AI_URL`, `refineTextWithLocalQwen`, and dead `translateConversationTurn`) from `src/services/api.ts`.
- Wired `HomeScreen.tsx`, `ConversationScreen.tsx`, `AiChatScreen.tsx`, `SpeakPractice.tsx`, and `NativeFeedbackModal.tsx` directly to Cloud Gemini endpoints with zero Local GPU health/upload attempts.
- Retired Local GPU configuration inputs & startup probes from `src/components/ApiKeySettingsModal.tsx` and updated UI source badges (`Offline` / `Cloud`, zero `GPU` labels) across `src/i18n/en.ts`, `src/i18n/vi.ts`, `.env.example`, and `SETUP.md`.
- Kept `getLocalGpuUrlSetting`/`setLocalGpuUrlSetting` (`src/database/repository.ts`) and `getLocalGpuToken`/`saveLocalGpuToken` (`src/services/secureKeys.ts`) as dormant storage accessors so existing user data is never wiped or transmitted, and backup exclusion parity (`sit06`) remains intact.

### Phase D — Telemetry Spans & Benchmark Harness
- Extended `src/services/diagnostics.ts` (`MAX_DIAGNOSTIC_ENTRIES = 50`) with allowlisted `task` labels (`audio_stt_baseline`, `audio_translation_baseline`, `audio_study_single_call`, `audio_conversation_single_call`, `background_enrichment`, `ai_chat_voice_stt`, `text_analysis`, `text_translation`, `ai_chat`), non-negative integer `audioDurationMs`, `audioApproxBytes`, numeric `usageMetadata`, and `stages`:
  - `audio_file_validation_ms`
  - `audio_encoding_or_upload_preparation_ms`
  - `model_capability_discovery_ms`
  - `gemini_request_ms`
  - `gemini_fallback_or_retry_ms`
- Added privacy-safe `formatDiagnosticsReport()` and a **Copy Report** button inside `ApiKeySettingsModal.tsx` (strictly excluding keys, tokens, URLs, file URIs, prompts, and transcripts).
- Added `scripts/benchmark-audio-pipeline.ts` implementing `--dry-run` protocol check and Variant A vs Variant B A/B CER/WER/P50/P90 comparison harness (`--live` blocked cleanly when key or manifest is absent).

### Phase E & F — Task-Specific Model Routing, Thinking/Parameter Fixes & Opt-In One-Call Mode
- Defined explicit `GEMINI_TASK_PROFILES` (`AUDIO_STT`, `AUDIO_TO_TRANSLATION`, `TEXT_TRANSLATION`, `BACKGROUND_ENRICHMENT`, `AI_CHAT`) replacing unprofiled 9-model scanning on voice flows.
- Added `resolveSupportedThinkingLevel()` (mapping `minimal` -> `low` on `gemini-3.8-flash` / `gemini-4-*` to avoid 400 round-trips) and omitted deprecated `temperature` on Gemini `3.5+` / `3.6+` / `3.8+` / `4+` models per official documentation.
- Reduced cold-start `getAvailableModelsForKey()` per-page timeout in `src/services/modelCapabilities.ts` from `5000ms` to `2500ms`.
- Implemented `processAudioOneCall()` (`AUDIO_ANALYSIS_SCHEMA`) and `translateAudioTurnOneCall()` (`CONVERSATION_AUDIO_ONE_CALL_SCHEMA`) + bilingual prompts (`buildProcessAudioOneCallPrompt`, `buildConversationAudioOneCallPrompt` in `src/services/aiPrompts.ts`), gated behind `getAudioOneCallEnabled()` (`audio_one_call_enabled = '0'` default) alongside configurable `getBgEnrichmentEnabled()`.
- Enhanced `validateAndCleanSentenceItem()` in `src/services/api.ts` and `UNAMBIGUOUS_S2T_MAP` in `src/services/guardrails.ts` (`测`->`測`, `试`->`試`).
- Added overlapping-request `isProcessingRef` guard around `handleRecordingComplete` in `HomeScreen.tsx`.

---

## 2. Verification Results Summary (Post-Final Edit)

| Check / Suite | Scope | Result | Reference |
|---|---|---|---|
| **TypeScript (`npx tsc --noEmit`)** | Full codebase + `scripts/benchmark-audio-pipeline.ts` | **PASS** (0 errors) | Local & CI Run `49096144404` |
| **Full Automated Suite (`npm test`)** | All 15 suites incl. `tests/cloud_only_audio_optimization_test.mjs` (4/4), `package2`–`package5`, `sit01`–`sit08`, `ux_p1`, `gemini_model_fallback`, `B1`, `B2`, `B3`, `B3H`, `bilingual_core_functionality_audit` (36/36) | **PASS** (exit 0) | Local & CI Run [`49096144404`](https://github.com/Mincow271104/Daidai/actions/runs/49096144404) |
| **Python GPU Auth & Concurrency** | Archived server security & concurrency invariants (`test_gpu_auth.py` 7/7, `test_gpu_server_concurrency.py` 4/4) | **PASS** | Local & CI Run `49096144404` |
| **Expo Doctor / Dependencies / Config** | `npx expo-doctor` (`21/21`), `npx expo install --check`, `npx expo config --type public` | **PASS** | Local & CI Run `49096144404` |
| **GitHub Workflows CI Trigger** | Added `'feat/**'` trigger to `.github/workflows/test.yml` | **PASS** | Run [`49096144404`](https://github.com/Mincow271104/Daidai/actions/runs/49096144404) |
| **Android `preview` APK / iOS IPA** | Dispatched on exact commit `bed1028` | **IN PROGRESS / QUEUED at handoff** | EAS [`5384d5f6-1eff-44ce-ac68-5774d748e3af`](https://expo.dev/accounts/mincow/projects/daidai-app/builds/5384d5f6-1eff-44ce-ac68-5774d748e3af); iOS [`49096326976`](https://github.com/Mincow271104/Daidai/actions/runs/49096326976) |
| **Live Gemini API & Physical Device Audio QA** | Real network + 30 human audio samples + phone walkthrough | **NOT RUN / BLOCKED (Pending PO)** | [PRODUCT_OWNER_DEVICE_QA.md](./PRODUCT_OWNER_DEVICE_QA.md) |
