# DaiDai 2.0 — System Integration & Full Regression Test Strategy

**Baseline Code Branch:** `feature/package-5-analytics-backup-evaluation` @ [`5f88386723f0d8c75bd736e2d99687e9b0c5af93`](https://github.com/Mincow271104/Daidai/commit/5f88386723f0d8c75bd736e2d99687e9b0c5af93)  
**Accepted Prior Packages:** Package 1 (`0362adc`), Package 2 (`b9a9b33`), Package 3 (`b6a2847`), Package 4 (`ee85b32`), Package 5 (`5f88386` — automated CI Run [`48483744110`](https://github.com/Mincow271104/Daidai/actions/runs/48483744110) `success`)  
**Phase Gate:** System Integration & Full Regression Testing (Pre-Global UX Polish)  
**Stage Status:** `STAGE D SCOPE LOCKED — AWAITING PO AUTHORIZATION TO IMPLEMENT AND EXECUTE`

---

## 1. Purpose & Boundaries

Packages 1–5 verified individual workstreams through targeted unit/repository tests. Before entering **Global UX Polish** and final native IPA/APK builds, this phase targets **cross-feature integration and regression defects** caused by shared SQLite tables, `app_settings` key contracts, Zustand store hydration/synchronization, async cancellation/lifecycle ordering, local GPU authentication boundaries, and backup/restore remapping.

### Non-Negotiable Boundaries
- Preserve the existing **6-tab React Navigation v7 layout** (`Conversation`, `AiChat`, `Home`, `Vocab`, `Quests`, `Field`).
- Keep **SQLite schema `PRAGMA user_version = 3`** unchanged (no schema migrations during testing).
- Do **not** execute **Global UX Polish**, redesign screens, or add new product features.
- Do **not** trigger `.github/workflows/build-ios.yml`, EAS Android APK builds, or native runner retries.
- Do **not** make live Gemini API requests or handle real API keys unless separately authorized by the Product Owner (PO).
- Preserve all existing passing suites (`tests/package2_security_test.mjs`, `tests/package3_learning_test.mjs`, `tests/package4_speech_conversation_test.mjs`, `tests/package5_analytics_backup_eval_test.mjs`, `tests/test_gpu_auth.py`, `tests/test_gpu_server_concurrency.py`).

---

## 2. Current Verification Baseline (Verified Prior to Stage D)

The following checks executed and passed on code commit `5f88386723f0d8c75bd736e2d99687e9b0c5af93` (local and Ubuntu CI Run `48483744110`):
- **Static & Config:** `npx tsc --noEmit` (`EXIT=0`), `npx expo-doctor` (`21/21` checks), `npx expo config --type public` (`EXIT=0`), `npx expo install --check` (`EXIT=0`).
- **Node Test Suites (`npm test` -> `tests/run_all_tests.mjs`):** Package 2 (`8/8`), Package 3 (`7/7`), Package 4 (`4/4`), Package 5 (`4/4`).
- **Python Test Suites:** `tests/test_gpu_auth.py` (`7/7`), `tests/test_gpu_server_concurrency.py` (`4/4`).
- **Dependency Audit (`npm audit`):** `EXIT=1` with 5 pre-existing moderate transitive advisories (`minimatch` via `@expo/fingerprint`/`expo`, `uuid` via `@expo/ngrok`); retained intentionally to avoid breaking Expo SDK 57 (`--force` prohibited).

*(Note: `SIT-01` through `SIT-08` defined in `System_Integration_Test_Matrix.md` are **proposed and approved scope**, **NOT YET IMPLEMENTED OR EXECUTED**.)*

---

## 3. Layered Test Architecture

| Layer | Runtime & Tools | What It Proves | Limitations |
|---|---|---|---|
| **Static & Config Checks** | `tsc`, `expo-doctor`, `expo config`, `expo install --check` | Type safety, SDK 57 manifest/dependency alignment | Does not test runtime logic or UI rendering |
| **Pure Logic & State Machine Units** | `node:test` + TS transpiler | Deterministic routing rules (`resolveNotificationRoute`), context TTL, relevance ranking, FSRS scheduling, recorder convergence | Isolated from native modules |
| **Cross-Feature SQLite Integration** | `node:sqlite` (`DatabaseSync`) with real `migrations.ts` v0→v3, `dueQueries.ts`, `repository.ts`, `analyticsRepo.ts`, `pronunciationRepo.ts`, `backupService.ts` | Multi-step persistence invariants across screens/repositories, 4-tuple dedup, FK cascade, transactional restore & rollback | Uses `node:sqlite` adapter rather than on-device `expo-sqlite` binary |
| **Cross-Screen / Store Consistency** | Zustand stores (`useFieldStore`, `useVocabularyStore`) + real SQLite test adapter | Store hydration, cross-feature refresh after save/delete/restore | React Navigation `useIsFocused` screen mounts remain simulated/inspected rather than full RN device render |
| **Mocked External AI Contract** | Deterministic mock `fetchImpl` injected via `geminiTransport` / test override | Request headers (`x-goog-api-key`), key rotation on HTTP 429, `/models` empty capability rejection, schema/guardrail validation, diagnostics redaction | Does not prove live Gemini semantic quality or network latency |
| **Local Service Integration (TS ↔ FastAPI)** | TS client (`gpuDiscovery.ts`, `api.ts`) against local ASGI/HTTP `server/gpu_server.py` (with Whisper inference stubbed) | End-to-end Bearer auth, proxy/tunnel header enforcement, 401/500 fallback to Gemini, upload temp cleanup | Localhost loopback; real Whisper CUDA/CPU acoustic accuracy and LAN/Tunnel radio conditions excluded |
| **Manual Physical-Device Validation** *(Deferred)* | Real iPhone (IPA via Sideloadly) & Android (EAS preview APK) | Real mic hardware/VAD/16kHz vs 44.1kHz presets, Share Sheet, Document Picker, native SecureStore, OS notifications, `zh-TW` TTS | Deferred until after Packages 1–5 + System Integration + Global UX Polish |

---

## 4. Mandatory Proof-First Execution Rules (Approved Execution Phase)

1. **Defect Reproduction First:** For every confirmed or suspected integration defect (especially Backup/Restore `app_settings` keys, post-restore store/notification sync, and `useVocabularyStore` refresh behavior), write and run a focused failing regression test demonstrating the defect against the baseline **before** editing production code.
2. **Minimal Safe Fixes Only:** Apply the smallest backwards-compatible fix; never alter SQLite `user_version = 3` or weaken assertions to force green builds.
3. **Deterministic Isolation:** Every test uses `:memory:` SQLite, fresh temp files cleaned up in `finally`, injected mock clocks/fetchers, and synthetic fixtures free of personal/user data or real credentials.
4. **Boundary Assertions:** Integration assertions must verify **both sides of each boundary** (e.g., Quest submission updates `quest_history` AND `analyticsRepo`; cancelled recording writes zero `pronunciation_attempts` AND leaves zero cache `.m4a` files).
5. **Honest Result Labels:** Strictly enforce `PASS`, `FAIL`, `BLOCKED`, `NOT RUN`, `NOT TESTED`, `DEFERRED`, `NOT APPLICABLE`.
