# DaiDai 2.0 — System Integration & Full Regression Test Report (Stage E)

**Overall Verdict:** `PASS` *(Offline & Local Service Core Verified; Live AI & Native/Physical Device Testing Deferred)*  
**Base Code Checkpoint (Package 5):** `feature/package-5-analytics-backup-evaluation` @ [`5f88386723f0d8c75bd736e2d99687e9b0c5af93`](https://github.com/Mincow271104/Daidai/commit/5f88386723f0d8c75bd736e2d99687e9b0c5af93)  
**Stage E Code Branch:** `feature/system-integration-stage-e`  
**Stage E Code Commits:**  
- Functional Fixes + SIT-01–SIT-08 Suite: [`74c3568`](https://github.com/Mincow271104/Daidai/commit/74c3568)  
- Synchronized `SETUP.md` Documentation Commit: [`a3b609bc030b339739fc194ba8350317a7d7f85f`](https://github.com/Mincow271104/Daidai/commit/a3b609bc030b339739fc194ba8350317a7d7f85f)  
**Ubuntu CI Run:** [`48490371121`](https://github.com/Mincow271104/Daidai/actions/runs/48490371121) (`completed`, `success`, 55s on `headSha: a3b609bc030b339739fc194ba8350317a7d7f85f`)  
**Next Recommended Phase:** **Global UX Polish** -> Final iOS IPA & Android APK builds -> Consolidated Physical-Device Validation (`DEV-01`–`DEV-04`).

---

## 1. Executive Summary

Following acceptance of Packages 1–5, Stage E executed comprehensive **cross-feature system integration and regression testing (`SIT-01` through `SIT-08`)** against the `5f88386` baseline without modifying SQLite `PRAGMA user_version = 3`, expanding the 6-tab navigation architecture, calling live Gemini APIs, or dispatching native builds.

Key accomplishments:
1. **Proof-First Reproduction Before Fixes:** A targeted reproduction suite (`tests/sit/repro_baseline_fnd.test.mjs`, executed prior to fixes) failed **0/4 (`EXIT=1`)**, empirically confirming `FND-01` (backup allowlist omission/mismatch), `FND-02` (missing post-restore store & notification sync), `FND-03` (stale `useVocabularyStore` across tabs without `useIsFocused` / store mutation sync), and `FND-04` (unasserted `must_preserve_tokens` / `expected_mode` in `scripts/run-ai-eval.ts`).
2. **Minimal Backward-Compatible Fixes:** All four confirmed defects were fixed with narrow changes preserving existing user data and architecture, then verified cleanly via both individual suites (`test:sit:01`..`08`) and full regression runs (`npm test`, Python suites, static checks, and Ubuntu CI).
3. **End-to-End Boundary Proof:** Added genuine TypeScript-to-FastAPI loopback integration (`SIT-05` via `tests/sit/gpu_loopback_bridge.py`), full FSRS/offline-quiz/analytics/cascade SQLite loops (`SIT-03`), SecureStore/429 rotation/privacy verification (`SIT-02`), and transactional backup/restore ID-remapping & rollback tests (`SIT-06`).

---

## 2. Environment & Reproducible Commands

- **Local Environment:** Windows, Node.js `v26.13.1`, Python 3.x + packages pinned in `tests/requirements-gpu-auth.txt`, SQLite via Node built-in `node:sqlite` (`DatabaseSync`).
- **CI Environment:** GitHub Actions `ubuntu-latest`, Node.js `22`, Python `3.12` (`.github/workflows/test.yml`).
- **Commands Executed After Final Code Edits (`a3b609b`):**

| Check / Suite | Exact Command | Outcome | Exit Code |
|---|---|---|---|
| Individual SIT-01..08 | `npm run test:sit:01` … `npm run test:sit:08` | `8/8` suites PASS | `0` (all 8) |
| Combined SIT Runner | `npm run test:sit` (`node tests/run_sit_all.mjs`) | `8/8` PASS | `0` |
| Full Node Regression + SIT | `npm test` (`Package 2: 8/8`, `Package 3: 7/7`, `Package 4: 4/4`, `Package 5: 4/4`, `SIT: 8/8`) | All suites PASS | `0` |
| Python GPU Auth Suite | `python tests/test_gpu_auth.py` | `7/7` PASS | `0` |
| Python GPU Concurrency Suite | `python tests/test_gpu_server_concurrency.py` | `4/4` PASS | `0` |
| TypeScript Typecheck | `npx tsc --noEmit` | Clean | `0` |
| Expo Doctor | `npx expo-doctor` | `21/21` checks passed | `0` |
| Expo Public Config | `npx expo config --type public` | Valid | `0` |
| Dependency Compatibility Check | `npx expo install --check` | Up to date | `0` |
| Patch Whitespace / Integrity | `git diff --check` | Clean | `0` |
| Ubuntu GitHub Actions CI | Run [`48490371121`](https://github.com/Mincow271104/Daidai/actions/runs/48490371121) | `completed / success` (55s) | `0` |

---

## 3. Baseline Defect Reproduction, Root Causes & Regression Proof

1. **`FND-01` (P0 — Backup/Restore Portability Mismatch):**
   - *Baseline Failure (`REPRO_EXIT=1`):* Exporting `field='medical'`, `user_custom_fields`, `pinned_fields`, `notif_evening_enabled='0'`, and `ai_chat_mode='reasoning'` and restoring to a fresh database yielded `undefined` for all five settings (`actual: undefined !== expected: 'medical'`).
   - *Root Cause:* `APP_SETTINGS_ALLOWLIST` contained the orphaned key `'selected_field'` instead of `'field'` (`src/store/fieldStore.ts`) and omitted custom-field, notification-toggle, and AI chat mode keys.
   - *Fix (`74c3568`):* Updated `APP_SETTINGS_ALLOWLIST` in `src/services/backupService.ts` to the audited 13-key list (explicitly including `'ai_chat_mode'` per PO approval and removing `'selected_field'`) and added `isValidRestorableSetting()` validation rejecting invalid legacy values (`ai_chat_mode` outside `'flash'|'reasoning'`, malformed JSON arrays, invalid `quest_time`).
   - *Verification:* `SIT-06` PASS (exports/restores all 13 portable settings while excluding `gemini_keys`, `gemini_quota_ledger`, `local_gpu_url`, `dialogue_count_*`, `selected_field`, `ai_cache`, and nullifying `audio_uri`).

2. **`FND-02` (P1 — Post-Restore Store & Notification Synchronization):**
   - *Baseline Failure (`REPRO_EXIT=1`):* `QuestScreen.tsx` `onBackupRestored()` updated `useVocabularyStore`, omitting `useFieldStore.getState().load()` and `syncAllSmartNotifications()`; furthermore `useFieldStore.load()` did not hydrate `customFieldsCache` via `getUserCustomFields()`.
   - *Fix (`74c3568`):* `useFieldStore.load()` in `src/store/fieldStore.ts` now awaits both `getSetting('field')` and `getUserCustomFields()`, and `QuestScreen.tsx` `onBackupRestored()` invokes `useFieldStore.getState().load()` and `syncAllSmartNotifications().catch(() => {})`.
   - *Verification:* `SIT-07` PASS.

3. **`FND-03` (P1 — Proven Cross-Tab Vocabulary Store Staleness):**
   - *Baseline Investigation & Failure (`REPRO_EXIT=1`):* Inspection and test execution confirmed `HomeScreen.tsx` (renders recent `vocabulary.slice(0, 3)`) and `FieldScreen.tsx` (evaluates `isTermAdded()`) only called `loadVocabulary()` on initial mount (`useEffect(..., [])`) without `useIsFocused()`, while `ConversationScreen.tsx`, `AiChatScreen.tsx`, and `VocabScreen.handleDelete()` mutated SQLite without refreshing `useVocabularyStore`.
   - *Fix (`74c3568`):* Added `useVocabularyStore` refresh calls on vocabulary mutations in `ConversationScreen.tsx`, `AiChatScreen.tsx`, and `VocabScreen.tsx`, plus `useIsFocused()` reload in `HomeScreen.tsx` and `FieldScreen.tsx` (matching existing `VocabScreen` / `QuestScreen` conventions).
   - *Verification:* `SIT-07` PASS.

4. **`FND-04` (P2 — Evaluation CLI Fixture Assertions & Report Honesty):**
   - *Baseline Failure (`REPRO_EXIT=1`):* Fixture containing mismatched `expected_mode` (`'reasoning'` inside `flash_cases`) and unpreserved `must_preserve_tokens` (`'NONEXISTENT_TOKEN_XYZ'`) erroneously returned `passed: true`.
   - *Fix (`74c3568`):* Updated `scripts/run-ai-eval.ts` to assert `expected_mode` and `must_preserve_tokens` when supplied and clarified dry-run limitations.
   - *Verification:* `SIT-08` PASS (`9/9` real cases pass offline; synthetic negative fixture fails as expected; `--live` fails fast without `GEMINI_API_KEY`).

---

## 4. Security, Secret Scan & Privacy Safeguards

- **Stage D Secret-Scan Exit Code `1` Explanation:** Initial Stage D CLI execution (`git diff --cached | Select-String -Pattern "...|@gmail\.com|..."`) exited with code `1` because double-quoted regex syntax with escaped `\"` caused a **Windows PowerShell 5.1 parser error** (`ExpressionsMustBeFirstInPipeline` on `@gmail` splatting token) before scanning ran. Re-running with single-quoted regex resolved the syntax issue cleanly.
- **Stage E Final Diff Scans (Actual Observed Results):**
  - Pre-Commit 1 (`74c3568`): `$scan = git diff --cached | Select-String -Pattern 'AIza|sk-|ghp_|bearer_token|@gmail\.com|@yahoo\.com|@outlook\.com'` -> `SCAN1_EXIT=0`, `COUNT=0`.
  - Pre-Commit 2 (`a3b609b`, `SETUP.md`): `SCAN2_EXIT=0`, `COUNT=0`.
  - Post-Commit Range (`git diff 5f88386723f0d8c75bd736e2d99687e9b0c5af93..HEAD | Select-String ...`): `SCAN_POST_EXIT=0`, `COUNT=0`.
- **Historical Secret Advisory (`FND-08`):** Historical `.env` commits (`287cf20`, `f1f2370`, `84880e2`) remain in reachable Git history; `.env` is absent from working tree/`HEAD` and ignored by `.gitignore`. **Action Reminder for PO:** Please verify that any historical Google AI Studio keys from October 2026 have been revoked/rotated. Git history was intentionally NOT rewritten.

---

## 5. Synthetic vs Real Boundaries & Deferred Scope

- **What IS Proven Real in Stage E:** Real SQLite v3 schemas, migrations, FKs, cascade deletions, FSRS math, analytics aggregations, SHA-256 checksum & transaction rollbacks (`node:sqlite`); real TS `fetch`/multipart upload against real Python FastAPI `gpu_server.app` auth/locking logic over loopback TCP.
- **What Remains Mocked / Offline / Deferred:**
  - `SIT-LIVE-01` (`NOT RUN — DEFERRED — WAITING FOR PO AUTHORIZATION / TEST CREDENTIAL`): Gemini responses use deterministic mock payloads; semantic quality and real quota SLA are unmeasured.
  - `DEV-01`–`DEV-04` (`DEFERRED — NOT TESTED`): Real iOS/Android hardware mic/audio presets, Whisper CUDA/CPU inference, LAN/Cloudflare Tunnel connectivity, Share Sheet / Document Picker, physical SecureStore, OS notifications/deep links, and `zh-TW` TTS await Global UX Polish + final native IPA/APK builds.
