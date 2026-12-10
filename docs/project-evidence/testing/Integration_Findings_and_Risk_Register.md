# DaiDai 2.0 — System Integration Findings & Risk Register

**Code Baseline:** `feature/package-5-analytics-backup-evaluation` @ [`5f88386723f0d8c75bd736e2d99687e9b0c5af93`](https://github.com/Mincow271104/Daidai/commit/5f88386723f0d8c75bd736e2d99687e9b0c5af93)  
**Stage E Verified Code Head:** `feature/system-integration-stage-e` @ [`a3b609bc030b339739fc194ba8350317a7d7f85f`](https://github.com/Mincow271104/Daidai/commit/a3b609bc030b339739fc194ba8350317a7d7f85f)  
**Follow-up Verified Code Head:** `fix/stage-e-restore-notification-followup` @ [`0a47cda325acc517084ddbe158ab3447aaa931ce`](https://github.com/Mincow271104/Daidai/commit/0a47cda325acc517084ddbe158ab3447aaa931ce)

---

## 1. Risk & Findings Register (With Stage E Lifecycle Transitions)

| Finding ID | Category / Severity | Source Evidence | Baseline Reproduction & Root Cause | Resolution & Regression Evidence | Status |
|---|---|---|---|---|---|
| `FND-01` | Data Integrity / **P0** | `src/services/backupService.ts` (`APP_SETTINGS_ALLOWLIST`, `isValidRestorableSetting`) | Reproduced baseline failure (`EXIT=1`): `'selected_field'` (orphaned) replaced `'field'`, and `'user_custom_fields'`, `'pinned_fields'`, `'notif_*_enabled'`, `'ai_chat_mode'` were dropped on backup/restore. | Expanded allowlist to verified 13 portable keys (including `'ai_chat_mode'` per PO approval), excluded secrets/endpoints/ephemeral counters, added strict validation on restore (`74c3568`). Verified by `SIT-06` (`EXIT=0`). | **`FIXED`** *(proven by baseline repro -> fix -> `SIT-06` & CI `48490371121`)* |
| `FND-02` | State Sync / **P1** | `src/screens/QuestScreen.tsx` (`onBackupRestored`), `src/store/fieldStore.ts` | Reproduced baseline failure (`EXIT=1`): post-restore lacked `useFieldStore.getState().load()` and `syncAllSmartNotifications()`, and `fieldStore.load()` did not populate `customFieldsCache`. | `useFieldStore.load()` now fetches `getSetting('field')` and `getUserCustomFields()`; `QuestScreen` `onBackupRestored` reloads `useFieldStore` and resyncs notifications (`74c3568`). Verified by `SIT-07` (`EXIT=0`). | **`FIXED`** *(proven by baseline repro -> fix -> `SIT-07` & CI `48490371121`)* |
| `FND-03` | State Sync / **P1** | `HomeScreen.tsx`, `FieldScreen.tsx`, `ConversationScreen.tsx`, `AiChatScreen.tsx`, `VocabScreen.tsx` | Reproduced stale `useVocabularyStore` condition (`EXIT=1`): `HomeScreen` & `FieldScreen` read `useVocabularyStore.vocabulary` on mount only without `useIsFocused()`, while `ConversationScreen`, `AiChatScreen`, and `VocabScreen.handleDelete()` mutated SQLite without refreshing the store. | Added `useVocabularyStore` refresh on `Conversation`/`AiChat`/`Vocab` mutations and `useIsFocused()` reload in `HomeScreen` & `FieldScreen` (`74c3568`). Verified by `SIT-07` (`EXIT=0`). | **`FIXED`** *(proven stale first, then fixed -> `SIT-07` & CI `48490371121`)* |
| `FND-04` | AI Evaluation Tooling / **P2** | `scripts/run-ai-eval.ts`, `eval/taiwan_cases.json` | Reproduced baseline failure (`EXIT=1`): `runAiEvaluation()` ignored `must_preserve_tokens` and `expected_mode` metadata and needed clearer dry-run limitation wording. | Added `checkExpectedMode()` & `checkMustPreserveTokens()` plus explicit dry-run limitations (`74c3568`), preserving `3/2/1/1/2 = 9` cases. Verified by `SIT-08` (`EXIT=0`). | **`FIXED`** *(proven by baseline repro -> fix -> `SIT-08` & CI `48490371121`)* |
| `FND-05` | Documentation / **P2** | `Package_5_AI_Evaluation_Protocol.md` vs `eval/taiwan_cases.json` | Protocol doc listed inflated case counts (`4/2/2/4`) vs actual `9` cases (`3/2/1/1/2`). | Corrected in Stage D (`e141994`) & verified by `SIT-08`. | **`FIXED`** |
| `FND-06` | Documentation / **P2** | `Package_5_Backup_Format.md`, `Package_5_Report.md` | Previously described only 2 allowlisted keys (`quest_time`, `selected_field`). | Updated in Stage D (`e141994`) and synchronized in Stage E to reflect the final 13-key allowlist & strict exclusions. | **`FIXED`** |
| `FND-07` | Documentation / **P2** | `SETUP.md` (evidence & code branches) | Evidence copy referenced dormant Worker; code branch copy still described Package 2 security controls as planned. | Evidence copy updated in Stage D (`e141994`); code-branch `SETUP.md` synchronized cleanly in standalone commit [`a3b609b`](https://github.com/Mincow271104/Daidai/commit/a3b609bc030b339739fc194ba8350317a7d7f85f). | **`FIXED`** |
| `FND-08` | Security History / **P1** *(Advisory)* | Git commits `287cf20`, `f1f2370`, `84880e2` (`.env`, removed `779254d`/`57601e0`) | Reachable October 2026 history commits contain non-empty `.env` `GEMINI_API_KEY` assignments. Working tree & `HEAD` are clean; Stage D scan exit `1` was explained as PowerShell `@gmail` splatting syntax on unescaped double quotes (fixed Stage E scans returned `EXIT=0`, `0` matches). | Advisory documented for PO to revoke/rotate any historical October 2026 keys still active in Google AI Studio. Git history intentionally preserved. | **`ADVISORY LOGGED`** |
| `FND-09` | Telemetry Gap / **P3** | `src/services/api.ts` (`appendDiagnostic`) | All 6 diagnostic append sites pass `cacheHit: false`; no `cacheHit: true` instrumentation exists today. | Unchanged per PO scope boundary (no unrequested instrumentation). | **`DEFERRED`** |
| `FND-10` | Security Baseline / **P3** | `package-lock.json`, `npm audit` (`EXIT=1`) | 5 pre-existing moderate transitive advisories (`minimatch` via `@expo/fingerprint`/`expo`; `uuid` via `@expo/ngrok`). | Retained to preserve Expo SDK 57 compatibility (`--force` prohibited). | **`DEFERRED`** |
| `FND-11` *(Stage E Follow-up Task A)* | Data Integrity / **P1** | `src/services/backupService.ts` (`restoreBackupPayloadWithDb`, `RestoreSummary`), `src/database/migrations.ts` | Reproduced on baseline `a3b609b` (`REPRO_SIT06_EXIT=1`): non-empty seeded defaults (`quest_time='20:30'`, `streak='0'`, `onboarding_done='0'`, `auto_speak_enabled='1'`, `model_tier='medium'`) blocked incoming restore values as `preservedConflict`. | Updated `app_settings` restore step so valid incoming portable keys override local/seeded defaults (`overwrittenSettings`), identical values count as `skippedDuplicate`, absent/invalid keys preserve local values (`0a47cda`). Verified via `SIT-06` (`A1–A5`) & `SIT-07` + CI `48492534231`. | **`FIXED`** *(proven by `REPRO_SIT06_EXIT=1` -> `0a47cda` -> `SIT_06_EXIT=0`)* |
| `FND-12` *(Stage E Follow-up Task B)* | Wiring / **P1** | `App.tsx`, `src/utils/notificationRouting.ts` | Reproduced on baseline `a3b609b` (`REPRO_SIT01_EXIT=1`): `App.tsx` duplicated `handledNotificationIdsRef` & `pendingNotificationRouteRef` rather than using tested `createNotificationResponseRouter()`. | Refactored `App.tsx` to instantiate and invoke `createNotificationResponseRouter()` for cold-start, listener, and `onReady` flush; removed duplicate refs/logic (`0a47cda`). Verified via `SIT-01` + CI `48492534231`. | **`FIXED`** *(proven by `REPRO_SIT01_EXIT=1` -> `0a47cda` -> `SIT_01_EXIT=0`)* |

---

## 2. Final Audited `app_settings` Portability Policy (`src/services/backupService.ts`)

- **Included Portable Preferences (13 Allowlisted Keys, Validated on Restore):**
  1. `field` (active industry field key; orphaned `selected_field` removed)
  2. `user_custom_fields` (JSON array of user-created custom fields, parsed/validated)
  3. `pinned_fields` (JSON array of pinned field keys, parsed/validated)
  4. `notif_evening_enabled`, `notif_streak_enabled`, `notif_morning_enabled` (`'0'|'1'|'true'|'false'`)
  5. `quest_time` (`HH:MM` validated)
  6. `streak`, `last_streak_date`
  7. `auto_speak_enabled` (`'0'|'1'|'true'|'false'`)
  8. `model_tier`
  9. `onboarding_done` (`'0'|'1'|'true'|'false'`)
  10. `ai_chat_mode` (`'flash' | 'reasoning'`, strictly validated per PO Decision 3.1)
- **Strictly Excluded Secrets, Telemetry & Device/Ephemeral State:** `gemini_keys`, `gemini_quota_ledger`, `local_gpu_url`, `dialogue_count_<YYYY-MM-DD>`, `selected_field`, `ai_cache`, `offline_phrases` (static seed), `phrase_corrections.audio_uri` (nullified), and all SecureStore secrets (`daidai_gemini_key_*`, `daidai_local_gpu_token`).
