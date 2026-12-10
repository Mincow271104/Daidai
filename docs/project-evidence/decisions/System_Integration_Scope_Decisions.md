# DaiDai 2.0 — System Integration Scope Decisions (Stage D Record)

**Date:** 2026-12-10  
**Code Baseline:** `feature/package-5-analytics-backup-evaluation` @ [`5f88386723f0d8c75bd736e2d99687e9b0c5af93`](https://github.com/Mincow271104/Daidai/commit/5f88386723f0d8c75bd736e2d99687e9b0c5af93)  
**Gate:** Approved Scope Lock Prior to Test Implementation & Execution

---

## Decision 1 — Integration Defect Handling: Option A (Proof-First Regression Discipline)
- **Approved by PO:** Minimal, backward-compatible fixes are authorized **during the later execution phase**, strictly **after** a focused regression test first fails and reproduces the defect against the baseline.
- **Target Audit & Verification Items:**
  1. Audit and fix `backupService.ts` `APP_SETTINGS_ALLOWLIST` (`'selected_field'` vs `'field'`, `user_custom_fields`, `pinned_fields`, `notif_*_enabled`), keeping all credentials, quota ledgers, `local_gpu_url`, caches, and daily transient counters strictly excluded. *(Whether `'ai_chat_mode'` should be included or left device-local remains explicitly flagged as an unresolved policy question for the PO.)*
  2. Verify post-restore reload of `useFieldStore` and notification synchronization (`syncAllSmartNotifications()`).
  3. Reproduce/test `ConversationScreen.handleSaveTerm()` and `AiChatScreen.handleSaveToVocab()` `useVocabularyStore` refresh behavior first — **only** apply a fix if a deterministic test proves a genuine stale-state or consistency defect.
- **Constraints:** Preserve SQLite `user_version = 3` and the 6-tab React Navigation layout.

## Decision 2 — Package 5 Evidence & Harness Corrections
- **Approved Stage D Corrections (Completed Now on `docs/daidai-development-evidence`):**
  1. Corrected [`Package_5_AI_Evaluation_Protocol.md`](../testing/Package_5_AI_Evaluation_Protocol.md) case counts to match `eval/taiwan_cases.json` (`3` context, `2` flash, `1` reasoning, `1` roleplay, `2` guardrail = `9` total).
  2. Corrected [`Package_5_Backup_Format.md`](../testing/Package_5_Backup_Format.md) and [`Package_5_Report.md`](../implementation/Package_5_Report.md) to state the actual implemented `7`-key `APP_SETTINGS_ALLOWLIST` in `5f88386` alongside the audited intended policy (`FND-01`).
  3. Updated [`SETUP.md`](../../../SETUP.md) on `docs/daidai-development-evidence` to reflect the verified BYOK SecureStore + `x-goog-api-key` + optional Bearer-authenticated Local GPU Server architecture (with `cloudflare-worker/` dormant and native builds deferred). *(Note: syncing `SETUP.md` on the code branch is deferred to the execution phase so the code branch remains untouched during Stage D.)*
- **Approved Execution-Phase Harness Enhancement:** Enhance `scripts/run-ai-eval.ts` to assert `must_preserve_tokens` and `expected_mode` cleanly and explicitly label offline dry-run structural checks separately from live model-quality validation.

## Decision 3 — Live Gemini Testing (`SIT-LIVE-01`): Option A (Deferred, Zero Credentials Now)
- `SIT-LIVE-01` is **NOT AUTHORIZED** for Stage D or the upcoming offline core test execution phase.
- Status locked as: **`NOT RUN — DEFERRED — WAITING FOR PO AUTHORIZATION / TEST CREDENTIAL`**.
- All approved Stage E offline core tests (`SIT-01` through `SIT-08`) must operate strictly offline/locally with zero real Gemini credentials or external charges.
- **Historical Secret Advisory:** Historical `.env` commits (`287cf20`, `f1f2370`, `84880e2`) remain in Git history; PO should revoke/rotate any still-active October 2026 keys in Google AI Studio without rewriting Git history.

## Decision 4 — Stage D Stop Point & Execution Gate
- **Approved Scope Summary:** `SIT-01` through `SIT-08` (`P0–P2` offline/local integration core) approved as baseline; `SIT-LIVE-01` and `DEV-01`..`DEV-04` (native IPA/APK builds + hardware tests) remain deferred.
- **Stage E Authorization & Execution Decisions (2026-12-10):**
  1. **`ai_chat_mode` Backup Inclusion:** Explicitly approved by PO; `APP_SETTINGS_ALLOWLIST` in `src/services/backupService.ts` updated to 13 portable settings including `ai_chat_mode` (strictly validated as `'flash' | 'reasoning'`), `field`, `user_custom_fields`, `pinned_fields`, and `notif_*_enabled` (`FND-01` resolved in `74c3568`).
  2. **Code-Branch `SETUP.md` Sync:** Executed as standalone documentation commit `a3b609b` after verifying all statements against actual code.
  3. **Branch Naming Alignment with CI:** Created `feature/system-integration-stage-e` (from `5f88386723f0d8c75bd736e2d99687e9b0c5af93`) so `.github/workflows/test.yml` (`branches: ['feature/**', ...]`) triggers Ubuntu CI automatically without altering workflow triggers (`Run 48490371121` succeeded).
  4. **Stage D Scan Exit Code `1` Investigation:** Confirmed benign Windows PowerShell 5.1 `@gmail` double-quoted splatting parse failure; fixed single-quoted Stage E scans returned `EXIT=0`, `0` secret matches before and after commits.
  5. **Completion Gate:** `PASS` across `SIT-01`–`SIT-08`, Packages 2–5, Python GPU suites, `tsc`, `expo-doctor`, and Ubuntu CI; ready to advance to **Global UX Polish**.

## Decision 5 — Stage E Follow-up Decisions (`fix/stage-e-restore-notification-followup` @ `0a47cda`)
1. **Explicit `app_settings` Restore Conflict Policy (`FND-11`):**
   - For the 13 allowlisted portable `app_settings` keys only, a valid incoming backup value is **authoritative** during explicit Restore Backup and replaces non-empty local values (including `migrateV0ToV1`-seeded defaults).
   - Identical values count as `skippedDuplicate` (not meaningful overwrites); non-empty overwritten keys increment `RestoreSummary.overwrittenSettings` (`inserted` tracks absent/empty-slot inserts); absent legacy keys and invalid values safely preserve existing local values.
   - `fsrs_state` retains its conservative conflict policy (existing local FSRS progress is never overwritten, tracked in `preservedConflict`), and credentials/GPU URLs/caches/audio URIs remain strictly excluded.
2. **Single Source of Truth for Production Notification Routing (`FND-12`):**
   - `App.tsx` must route cold-start (`getLastNotificationResponseAsync`), foreground/listener (`addNotificationResponseReceivedListener`), and delayed `onReady` flush exclusively through `createNotificationResponseRouter()` from `src/utils/notificationRouting.ts` with duplicate refs/logic removed.
3. **Ubuntu CI Trigger Extension:** Added `'fix/**'` alongside `'feature/**'` in `.github/workflows/test.yml` so Ubuntu CI executes automatically on follow-up fix branches (`Run 48492534231` succeeded).

## Decision 5 Addendum — `last_streak_date` Sentinel & Calendar Validation (`fix/stage-e-streak-date-sentinel` @ `f501d64`)
1. **`last_streak_date` Restore Semantics (`FND-13`):**
   - Preserve `migrations.ts` (`migrateV0ToV1`) initial sentinel `''` as an explicitly valid restorable value when `row.value === ''` (non-string `null`/missing values are rejected before string coercion).
   - When a backup contains `last_streak_date: ''` and local SQLite has a non-empty date, authoritative restore overwrites it to `''` and increments `overwrittenSettings`.
   - Non-empty `last_streak_date` values must match real Gregorian `YYYY-MM-DD` calendar dates (month `1–12`, leap-year/century-rule day validation; e.g. `2024-02-29` valid, `2025-02-29`/`1900-02-29`/`2026-02-30`/`2026-99-99` rejected).
   - Verified in `SIT-06B` (`9` cases) and Ubuntu CI Run `48496083929`.
