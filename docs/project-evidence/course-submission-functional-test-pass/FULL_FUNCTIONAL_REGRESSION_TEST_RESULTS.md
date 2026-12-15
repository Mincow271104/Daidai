# DaiDai 2.0 — Full Functional Regression Test Results (`0bf3b16`)

- **Execution Date & Time:** `2026-12-15`, ~`17:44–17:45` (Asia/Taipei, UTC+08:00)
- **Tested Code Commit:** `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994` (`fix/cloud-audio-benchmark-and-privacy-corrections`, clean tracked code)
- **Prior Upstream Ubuntu CI (`0bf3b16`):** [`49110636834`](https://github.com/Mincow271104/Daidai/actions/runs/49110636834) (`completed / success`, `1m16s`)
- **Explicit Qualification:** Fresh execution on `2026-12-15` verified **133/133 automated checks (122 JS/Node + 11 Python)** plus **TypeScript + 4 Expo config/dependency checks**, using mocked fetch, fake clocks, `node:sqlite`, and stub/mock Whisper models. **Completing these automated checks does NOT mean DaiDai 2.0 is bug-free, live-API verified, or physically tested on iOS/Android for `0bf3b16`.**

---

## 1. Fresh Commands Executed (`2026-12-15` on `0bf3b16`)

| Command | Exit Code | Test Method | Result Summary |
|---|---|---|---|
| `npm test` (`node tests/run_all_tests.mjs`) | `0` | `AUTOMATED — MOCKED` / `LOCAL RUNTIME` (`node:sqlite`) | `PASS` — **14 suites / 122 checks PASS**, `0 FAIL`, `0 SKIP` |
| `npm run test:sit` (`node tests/run_sit_all.mjs`) | `0` | `AUTOMATED — MOCKED` / `LOCAL RUNTIME` | `PASS` — **9/9 PASS** (`SIT-01` through `SIT-08` incl. `SIT-06B`) |
| `python tests/test_gpu_auth.py` | `0` | `AUTOMATED — LOCAL RUNTIME` / `MOCKED` | `PASS` — **7/7 PASS** |
| `python tests/test_gpu_server_concurrency.py` | `0` | `AUTOMATED — MOCKED` *(fake Whisper model)* | `PASS` — **4/4 PASS** |
| `npx tsc --noEmit` | `0` | `AUTOMATED — STATIC/SOURCE` | `PASS` — zero TypeScript errors |
| `npx expo-doctor` | `0` | `AUTOMATED — STATIC/SOURCE` | `PASS` — **21/21 checks passed** |
| `npx expo install --check` | `0` | `AUTOMATED — STATIC/SOURCE` | `PASS` — `Dependencies are up to date` |
| `npx expo config --type public` | `0` | `AUTOMATED — STATIC/SOURCE` | `PASS` |
| Physical Device / Emulator / Simulator Run (`0bf3b16`) | N/A | `PHYSICAL DEVICE` / `EMULATOR/SIMULATOR` | `NOT RUN` (no Android `adb`/emulator or macOS iOS Simulator in environment) |
| Live Gemini Audio / `benchmark-audio-pipeline.ts --live` | N/A | `LIVE THIRD-PARTY API` / `HUMAN REVIEW` | `NOT RUN` (no approved `GEMINI_API_KEY` or consented corpus) |

---

## 2. Granular Suite Breakdown (All Executed & Observed `2026-12-15`)

| # | Suite (`tests/...`) | Passed | Failed | Skipped | Test Method / Scope Boundary |
|---|---|---:|---:|---:|---|
| 1 | `package2_security_test.mjs` | 8 | 0 | 0 | `AUTOMATED — MOCKED` (SHA-256 ledger, SecureStore migration, `x-goog-api-key`, guardrails) |
| 2 | `package3_learning_test.mjs` | 7 | 0 | 0 | `AUTOMATED — MOCKED` / `node:sqlite` (migrations v0->v2->v3, 4-tuple dedup, offline distractors, FSRS) |
| 3 | `package4_speech_conversation_test.mjs` | 4 | 0 | 0 | `AUTOMATED — MOCKED` (recorder cleanup, Cloud-only bypass, 2-turn/5-min context, roleplay recap) |
| 4 | `package5_analytics_backup_eval_test.mjs` | 4 | 0 | 0 | `AUTOMATED — MOCKED` / `node:sqlite` (7d/30d analytics, SHA-256 backup tamper/rollback, dry-run eval) |
| 5 | `run_sit_all.mjs` (`SIT-01`..`SIT-08`, `SIT-06B`) | 9 | 0 | 0 | `AUTOMATED — MOCKED` / `node:sqlite` (all 8 integration areas pass independently in `npm run test:sit`) |
| 6 | `ux_p1_foundation_test.mjs` | 3 | 0 | 0 | `AUTOMATED — STATIC/SOURCE` & `LOCAL RUNTIME` (contrast tokens, `OfflineNotice`, `quest_time` readback) |
| 7 | `gemini_model_fallback_test.mjs` | 7 | 0 | 0 | `AUTOMATED — MOCKED` (catalog filter, 503/500 fallback, 429 project/RPM classification, `Retry-After`) |
| 8 | `bilingual_b1_foundation_test.mjs` | 7 | 0 | 0 | `AUTOMATED — MOCKED` / `node:sqlite` (`vi`/`en` locale hydration, failure safety, backup compat) |
| 9 | `bilingual_b2_ui_test.mjs` | 9 | 0 | 0 | `AUTOMATED — STATIC/SOURCE` & `MOCKED` (i18n parity, all 6 screens key resolution, `app.json` locales) |
| 10 | `bilingual_b2_final_hardening_test.mjs` | 5 | 0 | 0 | `AUTOMATED — MOCKED` (notification partial-failure reporting, `CFBundleAllowMixedLocalizations`, `0` ts) |
| 11 | `bilingual_b3_ai_localization_test.mjs` | 8 | 0 | 0 | `AUTOMATED — MOCKED` (localized prompts, `b3:v1:<lang>` cache isolation, EN quiz safety) |
| 12 | `bilingual_b3_final_hardening_test.mjs` | 5 | 0 | 0 | `AUTOMATED — MOCKED` (H1 trusted EN WordContext gate, H2 unaccented VI rejection) |
| 13 | `bilingual_core_functionality_audit_test.mjs` | 36 | 0 | 0 | `AUTOMATED — MOCKED` (`REC-01..18` recorder FSM, `LOC-01..10`, `AI-LOC-01..08`) |
| 14 | `cloud_only_audio_optimization_test.mjs` | 10 | 0 | 0 | `AUTOMATED — MOCKED` (Cloud-only invariant, sentinels/allowlist, 10 deadline cases, benchmark contract, versioned disclosure) |
| 15 | `tests/test_gpu_auth.py` | 7 | 0 | 0 | `AUTOMATED — MOCKED` (FastAPI auth middleware) |
| 16 | `tests/test_gpu_server_concurrency.py` | 4 | 0 | 0 | `AUTOMATED — MOCKED` (fake Whisper model serialization & cleanup) |

---

## 3. Functional Test-Case Matrix Status Summary

- **Automated Mocked / Local SQLite Coverage (`PASS` under mocked conditions):** `APP-001` (hydration/routing), `APP-002`, `HOME-001..002`, `CONV-001..002`, `CHAT-001..002`, `VOC-001`, `VOC-003` (DB layer), `QUEST-001`, `FIELD-001`, `SET-001`, `AUDIO-001..003`, `ROLE-001`, `BACKUP-001`, `LOC-001`, `NOTIF-001`, `SEC-001`, `GPU-001`, `BENCH-001` *(plumbing only)*.
- **UI/Device/Live Runtime Gaps (`REQUIRES PRODUCT OWNER DEVICE ACTION` / `NOT RUN`):** All visual RN rendering, real microphone hardware (`expo-audio`), SecureStore on-device keystore, native Share Sheet / DocumentPicker, OS notifications, live Gemini 200/429 responses, and genuine human speech accuracy remain **unverified on device for `0bf3b16`**.
- **Source-Observed UI Partial Wiring (`TEST-001`–`TEST-004`):** Documented below without modifying code.

---

## 4. Defect & Gap Triage Register (No Code Fixes Made in This Task)

| Issue ID | Severity | Category | Observation & Source Location (`0bf3b16`) | Impact on Course Demo / Submission | Smallest Recommended Next Action (Deferred) |
|---|---|---|---|---|---|
| `TEST-001` | `P3 — Low` | Source defect (Partial UI wiring) | `VocabScreen.tsx` defines `'favorites'` filter state (`filter === 'favorites'`, `is_favorite !== 1`), and `handleToggleFavorite` saves favorites, **but no UI button calls `setFilter('favorites')`**. | Low — do not demo "Filter by Favorites" chip; demo heart toggle + `All / Not Due / Due` stat filters + Topic chips instead. | Add a Favorites chip button in `VocabScreen.tsx` in a future UX pass (risk: minimal). |
| `TEST-002` | `P3 — Low` | UX safety gap | `VocabScreen.tsx` (`handleDelete`) deletes a vocabulary card immediately on trash-icon tap with no `Alert.alert` confirmation (unlike custom-topic delete, which asks confirmation). `FieldScreen.tsx` also lacks custom-field delete UI. | Low — use disposable test entries if tapping delete during demo recording. | Add `Alert.alert` confirmation before `deleteVocabulary` (risk: trivial). |
| `TEST-003` | `P3 — Low` | UX safety / Scope gap | `ApiKeySettingsModal.tsx`: `handleDeleteKey` deletes a key immediately without confirmation; `quest_time` is read-only (`questTimeDisplay`); key drag-reorder UI is absent; legacy GPU server settings UI remains rendered though bypassed by Cloud-only runtime. | Low — mask API keys during screenshots/video; do not demo legacy GPU server or `quest_time` editing. | Hide/remove deprecated GPU card & add delete confirm in post-submission UX cleanup. |
| `TEST-004` | `P3 — Low` | Test mock gap (non-prod) | `cloud_only_audio_optimization_test.mjs` test output prints non-fatal `sendQuotaWarningNotification error: TypeError: Cannot read properties of undefined (reading 'TIME_INTERVAL')` because the test file's `expo-notifications` mock omits `SchedulableTriggerInputTypes`. Caught safely by `try/catch` in `notifications.ts`. | None on app or demo. | Stub `SchedulableTriggerInputTypes: { TIME_INTERVAL: 'timeInterval' }` in `cloud_only_audio_optimization_test.mjs` mock in future test cleanup. |
| `GAP-001` | `P1 — Evidence` | Unverified runtime | **Latest-commit (`0bf3b16`) native iOS/Android builds and physical-device QA are `NOT RUN`.** *(Historical builds on `bed1028` are stale wrt `fc11800`/`0bf3b16` hardens.)* | **High for Demo:** PO needs running device app to capture genuine screenshots & <=3m video. | Build `0bf3b16` APK/IPA (or Expo dev/preview) and run `PRODUCT_OWNER_MANUAL_DEVICE_TEST_CHECKLIST.md`. |
| `GAP-002` | `P2 — Quality` | Unverified live AI | **Live Gemini audio benchmark & human translation rubric (`BENCH-001`) are `NOT RUN`.** Mocked CER/WER = 0 proves plumbing only. | Medium — explain honestly in slides/reflection; keep `audio_one_call_enabled = '0'`. | Optional post-demo or if time allows with local key + consented samples. |
