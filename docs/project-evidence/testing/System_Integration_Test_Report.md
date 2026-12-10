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

---

## 6. Stage E Follow-up: Restore Semantics & Production Notification Routing (`fix/stage-e-restore-notification-followup`)

- **Follow-up Verdict:** `PASS`
- **Base Stage E Code Head:** `feature/system-integration-stage-e` @ [`a3b609bc030b339739fc194ba8350317a7d7f85f`](https://github.com/Mincow271104/Daidai/commit/a3b609bc030b339739fc194ba8350317a7d7f85f) (CI [`48490371121`](https://github.com/Mincow271104/Daidai/actions/runs/48490371121) — Stage E baseline only)
- **Follow-up Code Branch & Commit SHA:** `fix/stage-e-restore-notification-followup` @ [`0a47cda325acc517084ddbe158ab3447aaa931ce`](https://github.com/Mincow271104/Daidai/commit/0a47cda325acc517084ddbe158ab3447aaa931ce)
- **Follow-up Ubuntu CI Run:** [`48492534231`](https://github.com/Mincow271104/Daidai/actions/runs/48492534231) (`completed`, `success`, 1m5s — `headSha: 0a47cda325acc517084ddbe158ab3447aaa931ce`)

### 6.1 Problems Reproduced, Root Causes & Fixes

1. **Task A — Portable `app_settings` Restore Default Conflict (`FND-11`):**
   - *Baseline Reproduction (`REPRO_SIT06_EXIT=1` on `a3b609b`):* `migrations.ts` (`migrateV0ToV1`) seeds 5 non-empty defaults (`quest_time='20:30'`, `streak='0'`, `onboarding_done='0'`, `auto_speak_enabled='1'`, `model_tier='medium'`) plus empty `'last_streak_date'`. Because `restoreBackupPayloadWithDb` skipped any row whose existing SQLite value was non-empty (`preservedConflict += 1`), valid incoming user settings from an explicit **Restore Backup** failed to override seeded defaults or existing preferences.
   - *Minimal Fix (`0a47cda`):* Updated `src/services/backupService.ts` step 10 (`app_settings` only) so valid incoming allowlisted settings overwrite non-empty local/seeded defaults (tracking meaningful overwrites cleanly in `RestoreSummary.overwrittenSettings` while keeping empty-slot fills in `inserted`), unchanged values count as `skippedDuplicate`, omitted legacy keys preserve local values, invalid values preserve local values (`isValidRestorableSetting()` also validates `streak` digits & `last_streak_date` `YYYY-MM-DD`), and FSRS conservative conflict protection remains unchanged. Updated `src/components/AnalyticsBackupModal.tsx` Alert summary to display `Cài đặt cập nhật: ${s.overwrittenSettings}`.
   - *Regression Proof (`SIT-06`, `SIT-07`):* Covers A1 (seeded-default overwrite across all 13 keys, `overwrittenSettings === 5`), A2 (existing preference overwrite), A3 (partial legacy backup preservation), A4 (invalid `ai_chat_mode`/JSON/`quest_time`/unknown keys rejected safely), A5 (idempotency `inserted=0, overwrittenSettings=0`, FSRS `6.2` stability preserved, 4-tuple remap, FK check, rollback), plus `SIT-07` confirming `quest_time='21:45'` schedules at `21:45` after restore.

2. **Task B — Production `App.tsx` Notification Router Wiring Gap (`FND-12`):**
   - *Baseline Reproduction (`REPRO_SIT01_EXIT=1` on `a3b609b`):* `App.tsx` retained duplicate local `handledNotificationIdsRef`, `pendingNotificationRouteRef`, and `handleNotificationResponse` logic instead of invoking `createNotificationResponseRouter()` from `src/utils/notificationRouting.ts`.
   - *Minimal Fix (`0a47cda`):* Refactored `App.tsx` to instantiate one `notificationRouterRef` via `createNotificationResponseRouter({ isReady: () => navigationRef.isReady(), navigate: (target) => navigationRef.navigate(target) })`, passing both cold-start `getLastNotificationResponseAsync()` and `addNotificationResponseReceivedListener()` through `notificationRouterRef.current.handleResponse(...)`, flushing queued routes via `notificationRouterRef.current.flushPendingRoute()` inside `NavigationContainer.onReady`, and removing duplicate local refs/helpers.
   - *Regression Proof (`SIT-01`):* Verifies shared production router behavior (cold-start queuing + `onReady` flush, immediate foreground delivery, duplicate suppression across both cold-start and listener paths, malformed/`null` rejection, tab mapping) alongside explicit production-wiring assertions on `App.tsx`.

### 6.2 Follow-up Verification Battery (`0a47cda`, Local `Node v26.13.1` / `Python 3.14.3` & Ubuntu CI `Node 22` / `Python 3.12`)

| Check / Suite | Exact Command | Outcome | Exit Code |
|---|---|---|---|
| Targeted Task B | `npm run test:sit:01` | `1/1` PASS (`83.3 ms`) | `0` |
| Targeted Task A | `npm run test:sit:06` | `1/1` PASS (`51.3 ms`) | `0` |
| Combined SIT | `npm run test:sit` | `8/8` PASS (`SIT-01`..`SIT-08`) | `0` |
| Full Node Suite | `npm test` | Package 2 (`8/8`), 3 (`7/7`), 4 (`4/4`), 5 (`4/4`), SIT (`8/8`) PASS | `0` |
| Python GPU Auth & Concurrency | `python tests/test_gpu_auth.py`; `python tests/test_gpu_server_concurrency.py` | `7/7` PASS; `4/4` PASS *(stubbed Whisper in SIT-05/concurrency)* | `0` |
| TypeScript & Expo Checks | `npx tsc --noEmit`; `npx expo-doctor`; `npx expo config --type public`; `npx expo install --check` | TS clean; `21/21` Expo Doctor; config valid; deps up to date | `0` |
| Patch Whitespace / Secret Scan | `git diff --check`; single-quoted `Select-String` (`a3b609b..0a47cda`) | Clean (`0` matches, `SCAN_POST_EXIT=0`) | `0` |
| Ubuntu CI (`fix/**` trigger added in `.github/workflows/test.yml`) | Run [`48492534231`](https://github.com/Mincow271104/Daidai/actions/runs/48492534231) | `completed` / `success` (1m5s) | `0` |

*Scope Clarifications Carried Forward:* `SIT-05` uses a stubbed Whisper model inside `tests/sit/gpu_loopback_bridge.py` and does not validate real CUDA/Faster-Whisper acoustic performance or LAN/Tunnel deployment. `SIT-08` is an offline schema/contract check and not a live Gemini quality benchmark. `SIT-LIVE-01` (`NOT RUN — DEFERRED — WAITING FOR PO AUTHORIZATION / TEST CREDENTIAL`) and `DEV-01`–`DEV-04` (`DEFERRED — NOT TESTED`) remain deferred. Historical October 2026 `.env` commits (`287cf20`, `f1f2370`, `84880e2`) remain a PO-side Google AI Studio key revocation/rotation responsibility.

### 6.3 `last_streak_date` Sentinel & Calendar Validation Patch (`fix/stage-e-streak-date-sentinel`)

- **Patch Verdict:** `PASS`
- **Base Branch:** `fix/stage-e-restore-notification-followup` @ [`0a47cda325acc517084ddbe158ab3447aaa931ce`](https://github.com/Mincow271104/Daidai/commit/0a47cda325acc517084ddbe158ab3447aaa931ce)
- **Patch Code Branch & Commit SHA:** `fix/stage-e-streak-date-sentinel` @ [`f501d647fa05c4e04631bb0354fb11d544b0fc44`](https://github.com/Mincow271104/Daidai/commit/f501d647fa05c4e04631bb0354fb11d544b0fc44)
- **Patch Ubuntu CI Run:** [`48496083929`](https://github.com/Mincow271104/Daidai/actions/runs/48496083929) (`completed`, `success`, 1m6s — `headSha: f501d647fa05c4e04631bb0354fb11d544b0fc44`)

1. **Defect & Fix (`FND-13`):**
   - *Root Cause:* `migrations.ts` (`migrateV0ToV1`) seeds `last_streak_date = ''` as the valid initial sentinel, whereas `0a47cda` rejected `''` on restore (`!/^\d{4}-\d{2}-\d{2}$/.test(value)`) and accepted impossible calendar strings such as `'2026-99-99'` or `'2026-02-30'`.
   - *Minimal Fix (`f501d64`):* Added `isValidCalendarDate()` in `src/services/backupService.ts` (strict `YYYY-MM-DD`, month `1–12`, leap-year/century-rule day validation), updated `isValidRestorableSetting()` for `last_streak_date` to accept exact `''` or a real Gregorian `YYYY-MM-DD` date, and guarded the restore loop so non-string `row.value` (e.g., `null` or missing) is skipped before string coercion.
   - *Regression Coverage (`SIT-06B` in `tests/sit/sit06_backup_restore_settings.test.mjs`):* Verified all 9 cases — explicit `''` sentinel overwriting `'2026-12-09'` (`overwrittenSettings === 1`), `null`/missing `value` rejected safely, `'2026-12-09'` and `'2024-02-29'` accepted, `'2026-99-99'`/`'2026-02-30'`/`'2025-02-29'`/`'1900-02-29'`/whitespace/bad-format rejected safely, and omitted legacy `last_streak_date` preserving local value.

2. **Patch Verification Battery (`f501d64`, Local & Ubuntu CI):**
   - `npm run test:sit:06` (`2/2` PASS, `82.3 ms` + `90.7 ms`, exit `0`)
   - `npm run test:sit:07` (`1/1` PASS, `188.7 ms`, exit `0`)
   - `npm run test:sit` (`9/9` PASS across `SIT-01`–`SIT-08` + `SIT-06B`, exit `0`)
   - `npm test` (Package 2 `8/8`, Package 3 `7/7`, Package 4 `4/4`, Package 5 `4/4`, Stage E SIT `9/9` PASS, exit `0`)
   - `python tests/test_gpu_auth.py` (`7/7` PASS, exit `0`); `python tests/test_gpu_server_concurrency.py` (`4/4` PASS, exit `0`)
   - `npx tsc --noEmit` (`0`), `npx expo-doctor` (`21/21`, `0`), `npx expo config --type public` (`0`), `npx expo install --check` (`0`)
   - `git diff --check` (`0`) and single-quoted `Select-String` secret scan (`0` matches, exit `0`)
   - Ubuntu CI Run [`48496083929`](https://github.com/Mincow271104/Daidai/actions/runs/48496083929): `completed` / `success` (1m6s).
