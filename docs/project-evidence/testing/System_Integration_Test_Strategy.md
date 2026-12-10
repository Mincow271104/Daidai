# DaiDai 2.0 — System Integration & Full Regression Test Strategy

**Base Code Checkpoint (Package 5):** `feature/package-5-analytics-backup-evaluation` @ [`5f88386723f0d8c75bd736e2d99687e9b0c5af93`](https://github.com/Mincow271104/Daidai/commit/5f88386723f0d8c75bd736e2d99687e9b0c5af93)  
**Verified Stage E Code Branch:** `feature/system-integration-stage-e` @ [`a3b609bc030b339739fc194ba8350317a7d7f85f`](https://github.com/Mincow271104/Daidai/commit/a3b609bc030b339739fc194ba8350317a7d7f85f)  
**Ubuntu CI Run:** [`48490371121`](https://github.com/Mincow271104/Daidai/actions/runs/48490371121) (`completed`, `success`, 55s)  
**Stage Status:** `STAGE E COMPLETE — OFFLINE CORE INTEGRATION VERIFIED (8/8 SIT SUITES + PACKAGES 2-5 PASS)`

---

## 1. Purpose & Implemented Scope

Stage E validates cross-feature interactions, shared SQLite v3 state transitions, `app_settings` backup portability, async cancellation/fallback paths, local GPU Bearer authentication, and Zustand store consistency prior to **Global UX Polish** and final native builds.

### Implemented Harness Architecture
- **Shared Compiler & Runtime Fixture (`tests/sit/helpers.mjs`):** Compiles TypeScript source modules once per worker via `tsc` into an isolated OS temp directory cleaned on process exit; binds `expo-sqlite` to real in-memory `node:sqlite` (`DatabaseSync`) with foreign keys enabled; provides isolated `createIsolatedDb()`, in-memory `expo-secure-store`, `expo-notifications`, and `expo-file-system/legacy` (supporting real `FileSystemUploadType.MULTIPART` over `fetch`/`FormData`).
- **Loopback FastAPI Integration Bridge (`tests/sit/gpu_loopback_bridge.py`):** Exposes the real `server/gpu_server.py` ASGI app (`verify_bearer_auth`, `_transcribe_lock`, `asyncio.to_thread`, upload cleanup) over loopback TCP using only Python stdlib + packages pinned in `tests/requirements-gpu-auth.txt`, with Whisper inference stubbed.
- **Individual & Full Commands:**
  - Individual suites: `npm run test:sit:01` through `npm run test:sit:08`
  - Combined SIT runner: `npm run test:sit` (`node tests/run_sit_all.mjs`)
  - Full regression + SIT + Ubuntu CI: `npm test` (`node tests/run_all_tests.mjs`), plus `python tests/test_gpu_auth.py`, `python tests/test_gpu_server_concurrency.py`, `npx tsc --noEmit`, `npx expo-doctor`, `npx expo config --type public`, `npx expo install --check`.

---

## 2. Constraints Preserved

- 6-tab React Navigation layout and SQLite `PRAGMA user_version = 3` preserved unchanged.
- Zero live Gemini API calls, zero real credentials (`SYNTHETIC_GEMINI_TEST_KEY_*` / `SYNTHETIC_GPU_TEST_TOKEN` only), zero native IPA/APK builds, and zero Global UX Polish edits.
- Pre-existing 5 moderate transitive `npm audit` advisories left untouched (`--force` avoided for Expo SDK 57 stability).

---

## 3. Verified Limitations (Carried Forward)

- `SIT-LIVE-01` (live Gemini prompt quality/latency) remains `NOT RUN — DEFERRED — WAITING FOR PO AUTHORIZATION / TEST CREDENTIAL`.
- Hardware audio presets (`16 kHz` vs `44.1 kHz`), Faster-Whisper CUDA/CPU acoustic accuracy, LAN/Tunnel connectivity, native Share Sheet/Document Picker, physical SecureStore, and OS notifications (`DEV-01`–`DEV-04`) remain `DEFERRED — NOT TESTED` until post-polish physical-device verification.
