# DaiDai 2.0 — Package 5 Implementation Report: Learning Analytics, Vocabulary Backup, Pronunciation History & AI Evaluation

**Public Academic Baseline:** [FINAL_PROJECT_PROPOSAL_PUBLIC.md](../final-submission/FINAL_PROJECT_PROPOSAL_PUBLIC.md) (§2.3, §3.3, §3.5, §7, §8)  
**Proposal Traceability:** [Proposal_Traceability.md](../final-submission/Proposal_Traceability.md)  
**Code Branch:** `feature/package-5-analytics-backup-evaluation` (branched from accepted Package 4 `ee85b329e0ddd40980cea511b68bc413bf8d6b4a`)  
**Code Commit SHA:** [`5f88386723f0d8c75bd736e2d99687e9b0c5af93`](https://github.com/Mincow271104/Daidai/commit/5f88386723f0d8c75bd736e2d99687e9b0c5af93)  
**Ubuntu CI Run:** [`48483744110`](https://github.com/Mincow271104/Daidai/actions/runs/48483744110) (`completed`, `success`, 50s — Node `npm test` + Python `test_gpu_auth.py` + Python `test_gpu_server_concurrency.py` + `tsc` + `expo-doctor` + `expo config`)

**Review Status:** `PACKAGE 5 IMPLEMENTED — ANALYTICS/BACKUP/PRONUNCIATION HISTORY/AI EVALUATION TOOLING VERIFIED — NATIVE BUILDS AND PHYSICAL DEVICE TESTING DEFERRED — AWAITING PRODUCT OWNER ACCEPTANCE`

---

## 1. Scope Summary (WP-06 & WP-08)

Package 5 completes the remaining two work packages within the existing 6-tab React Navigation UI, SQLite schema `user_version = 3`, and Package 2–4 security/testing guardrails:
- **WP-06 (Learning Analytics, Relevance-Matched Feedback & Vocabulary Backup):** SQLite-backed learning analytics (`src/database/analyticsRepo.ts`), weakest-topic recommendation with minimum sample threshold (`>= 3` attempts) and one-tap topic practice in `QuestScreen`, keyword + CJK bigram relevance-matched feedback retrieval (`src/services/feedbackRelevance.ts`), and SHA-256 checksummed JSON Backup Export & Restore (`src/services/backupService.ts`, `src/components/AnalyticsBackupModal.tsx`).
- **WP-08 (Pronunciation Attempt History, Diagnostics UI & AI Evaluation CLI):** Persistent pronunciation attempt history reusing the existing `pronunciation_attempts` table (`src/database/pronunciationRepo.ts`, `FlashCard.tsx`, `SpeakPractice.tsx`) with explicit ASR/Pinyin limitation disclaimers, non-sensitive 50-entry in-memory diagnostics summary in `ApiKeySettingsModal.tsx`, and reproducible AI evaluation CLI (`eval/taiwan_cases.json`, `scripts/run-ai-eval.ts`) defaulting to `--dry-run`.

---

## 2. Workstream Details

### Workstream A — WP-06: Learning Analytics, Relevance Feedback & Backup/Restore

1. **Learning Analytics & Weakest-Topic Practice (`src/database/analyticsRepo.ts`, `src/screens/QuestScreen.tsx`, `src/components/AnalyticsBackupModal.tsx`):**
   - **Problem:** `QuestScreen` showed basic totals and streak without 7d/30d accuracy trends, topic accuracy breakdown, frequently missed words, or direct weakest-topic practice.
   - **Approach:** Implemented `getAnalyticsDashboardWithDb()` reusing the shared `DUE_PREDICATE_SQL` from `src/database/dueQueries.ts` so `dueCount` and `notDueCount` stay consistent with `VocabScreen` and `QuestScreen`. Computed 7-day and 30-day rolling windows anchored to local calendar midnight, normalized empty topics to `'other'`, ranked missed words by actual `quest_history.is_correct = 0` count (reporting `fsrsLapses` separately), and enforced `MIN_TOPIC_ATTEMPTS_FOR_RECOMMENDATION = 3` for weakest-topic recommendations. Added a one-tap `startTopicPractice()` CTA in `QuestScreen` opening `buildOfflineReviewSessionQuests()` for the recommended topic.
   - **Outcome & Trade-offs:** Integrated cleanly inside `QuestScreen` via `AnalyticsBackupModal` without adding a 7th navigation tab or altering SQLite `user_version = 3`.

2. **Relevance-Matched Feedback Retrieval (`src/services/feedbackRelevance.ts`, `src/services/api.ts`, `src/screens/AiChatScreen.tsx`):**
   - **Problem:** `getPhraseCorrections()` and `getRecentAiChatFeedbacks()` previously injected the most recent feedback rows regardless of topic/query relevance.
   - **Approach:** Created pure `rankPhraseCorrections()` and `rankAiChatFeedbacks()` scoring Latin/Vietnamese word hits and CJK unigram/bigram overlap (`computeOverlapScore`), prioritizing matching `field_key`, excluding conflicting non-empty `field_key` entries, and returning `[]` when overlap is zero.
   - **Outcome & Trade-offs:** Deterministic ranking avoids prompting Gemini with unrelated past corrections; verified by unit tests (`tests/package5_analytics_backup_eval_test.mjs`).

3. **Validated JSON Backup Export & Restore (`src/services/backupService.ts`, `src/components/AnalyticsBackupModal.tsx`, `app.json`, `package.json`):**
   - **Problem:** Users had no portable way to export or restore their SQLite vocabulary, FSRS progress, conversation history, or settings without leaking API keys or local audio paths.
   - **Approach:** Installed SDK 57 `expo-sharing` and `expo-document-picker` via `npx expo install`. Defined `BACKUP_FORMAT_VERSION = 1` supporting `SUPPORTED_BACKUP_SCHEMA_VERSIONS = [3]`, strict table allowlist (`BACKUP_ALLOWLISTED_TABLES`), and `APP_SETTINGS_ALLOWLIST` (originally 7 keys in Package 5 `5f88386` with `'selected_field'` instead of `'field'`; updated and verified in Stage E `74c3568` to 13 validated portable preferences: `field`, `user_custom_fields`, `pinned_fields`, `notif_evening_enabled`, `notif_streak_enabled`, `notif_morning_enabled`, `quest_time`, `streak`, `last_streak_date`, `auto_speak_enabled`, `model_tier`, `onboarding_done`, `ai_chat_mode`). Excluded `gemini_keys`, `gemini_quota_ledger`, `local_gpu_url`, `dialogue_count_*`, `ai_cache`, and nullified `phrase_corrections.audio_uri` on export. Added canonical SHA-256 integrity checksum verification before any DB write, 4-tuple vocabulary deduplication (`findVocabularyByIdentityWithDb`), incoming-to-local ID remapping for `fsrs_state`, `quest_history`, and `pronunciation_attempts`, and single-transaction (`db.withTransactionAsync`) rollback protection.
   - **Outcome & Trade-offs:** Clearly documented in UI and [Package_5_Backup_Format.md](../testing/Package_5_Backup_Format.md) that SHA-256 verifies integrity (not encryption).

```mermaid
flowchart LR
  Export["exportBackupPayloadWithDb()"] -->|Allowlisted tables + SHA-256| File["daidai-backup-v1.json"]
  File -->|Pick & Validate| Check{"validateBackupPayload()\nSchema + SHA-256"}
  Check -->|Tampered / Unsupported| Reject["Abort before DB write"]
  Check -->|Valid| Tx["db.withTransactionAsync()"]
  Tx --> Dedup["4-Tuple Vocab Dedup + ID Remap\n(Preserve existing FSRS)"]
  Tx --> Restore["Insert Non-Duplicate Records"]
```

### Workstream B — WP-08: Pronunciation History, Diagnostics UI & AI Evaluation

1. **Pronunciation Attempt History (`src/database/pronunciationRepo.ts`, `src/components/FlashCard.tsx`, `src/components/SpeakPractice.tsx`):**
   - **Problem:** `pronunciation_attempts` existed in SQLite schema v1–v3, but `SpeakPractice` did not persist attempts or show longitudinal trends.
   - **Approach:** Added `insertPronunciationAttemptWithDb` / `getPronunciationAttemptsWithDb` (bounded `LIMIT 5` recent history + 3-attempt delta trend). Wired `vocabId={item.id}` from `FlashCard.tsx` to `SpeakPractice.tsx`, persisting `ok`, `no_speech`, and `empty` attempts (never cancelled recordings) and cleaning up transient audio in `finally` even on early `no_speech` return. Displayed an explicit Vietnamese disclaimer noting that scores measure **ASR + Pinyin comparison**, not acoustic tone contour or native fluency.
   - **Outcome & Trade-offs:** Reused existing `pronunciation_attempts` schema with zero migrations; physical-device microphone verification remains deferred.

2. **Non-Sensitive Diagnostics UI & STT Instrumentation (`src/components/ApiKeySettingsModal.tsx`, `src/services/api.ts`):**
   - **Problem:** `src/services/diagnostics.ts` recorded bounded 50-entry diagnostics in memory, but users had no UI to inspect recent request health and `local-whisper` STT calls were not recorded.
   - **Approach:** Added `recordDiagnostic()` in `transcribeSpeech()` for `local-whisper` outcomes and a read-only diagnostics summary section in `ApiKeySettingsModal.tsx` with Refresh and Clear buttons, explicitly stating that only in-memory non-sensitive telemetry is stored (no API keys, Bearer tokens, URLs, or conversation content).

3. **Reproducible AI Evaluation Suite (`eval/taiwan_cases.json`, `scripts/run-ai-eval.ts`):**
   - **Problem:** `eval/taiwan_cases.json` only contained 3 Package 4 context cases and lacked an executable evaluation runner.
   - **Approach:** Preserved all 3 existing `context_cases` verbatim and added `flash_cases`, `reasoning_cases`, `roleplay_cases`, and `guardrail_cases`. Implemented `scripts/run-ai-eval.ts` using `--dry-run` by default (deterministic schema/guardrail verification with zero network calls) and gating `--live` strictly on `GEMINI_API_KEY`.

---

## 3. Files Changed (`5f88386`)

- **Created:** `src/database/analyticsRepo.ts`, `src/database/pronunciationRepo.ts`, `src/services/feedbackRelevance.ts`, `src/services/backupService.ts`, `src/components/AnalyticsBackupModal.tsx`, `scripts/run-ai-eval.ts`, `tests/package5_analytics_backup_eval_test.mjs`
- **Modified:** `app.json`, `package.json`, `package-lock.json`, `eval/taiwan_cases.json`, `src/components/ApiKeySettingsModal.tsx`, `src/components/FlashCard.tsx`, `src/components/SpeakPractice.tsx`, `src/screens/AiChatScreen.tsx`, `src/screens/QuestScreen.tsx`, `src/services/api.ts`, `tests/run_all_tests.mjs`

---

## 4. Residual Limitations & Deferred Work

- **Live AI Evaluation (`--live`):** Not executed because no dedicated authorized `GEMINI_API_KEY` was used in CI or automated runs (`LIVE EVALUATION NOT RUN — DEDICATED KEY / OWNER AUTHORIZATION NOT AVAILABLE`).
- **Native Builds & Physical Device Testing:** Deferred until consolidated UX polish across Packages 1–5 per the Owner-approved build policy.
- **`npm audit` Residual Risk:** 5 pre-existing moderate transitive advisories remain (`minimatch` via `@expo/fingerprint`/`expo`, `uuid` via `@expo/ngrok`); `--force` is avoided to preserve Expo SDK 57 compatibility.
