# DaiDai 2.0 — Feature Inventory & Cross-Feature Dependency Map

**Code Baseline Verified:** `feature/package-5-analytics-backup-evaluation` @ [`5f88386723f0d8c75bd736e2d99687e9b0c5af93`](https://github.com/Mincow271104/Daidai/commit/5f88386723f0d8c75bd736e2d99687e9b0c5af93)  
**Navigation Baseline:** React Navigation v7 Bottom Tabs (`Conversation`, `AiChat`, `Home`, `Vocab`, `Quests`, `Field`) in [`App.tsx`](../../../App.tsx)  
**Database Baseline:** SQLite `daidai.db` (`PRAGMA user_version = 3`, WAL enabled, `PRAGMA foreign_keys = ON`) in [`src/database/schema.ts`](../../../src/database/schema.ts) and [`src/database/migrations.ts`](../../../src/database/migrations.ts)

---

## 1. Active Application Feature Inventory

| Feature ID | Purpose | Entry Screens / Components | Core Services / Repositories | Owned Tables, Settings & Storage | Existing Coverage & Verified Gaps |
|---|---|---|---|---|---|
| `FEAT-APP-BOOT` | Startup DB migration v3, key init, store hydration, network listener, notification cold-start routing | `App.tsx`, `OfflineNotice.tsx` | `schema.ts`, `migrations.ts`, `fieldStore.ts`, `network.ts`, `notifications.ts` | `daidai.db` (`user_version = 3`), prunes `ai_cache` (`>90d` & `instant_%`/`conv_%`), `app_settings.field` | Migration v0→v3 tested (`package3_learning_test.mjs`). Startup/notification routing sequence untested (`SIT-01`). |
| `FEAT-SECURITY-BYOK` | Multi-key BYOK management, SecureStore persistence, SHA-256 quota tracking, `x-goog-api-key` transport, `/models` filtering | `ApiKeySettingsModal.tsx` | `secureKeys.ts`, `quotaTracker.ts`, `geminiTransport.ts`, `modelCapabilities.ts`, `keyFingerprint.ts` | SecureStore (`daidai_gemini_key_index`, `daidai_gemini_key_<id>`, `daidai_local_gpu_token`); SQLite `app_settings.gemini_quota_ledger` | Unit security suite (`8/8`) + `modelCapabilities` tests exist. Multi-key 429 rotation + diagnostics end-to-end untested (`SIT-02`). |
| `FEAT-HOME-LEARN` | Voice recording / pasted text analysis -> `ConfirmCard` review -> word lookup (`WordContextModal`) -> save term/sentence | `HomeScreen.tsx`, `VoiceButton.tsx`, `ConfirmCard.tsx`, `ClickableSentence.tsx`, `WordContextModal.tsx`, `FieldPickerModal.tsx` | `api.ts` (`processAudio`, `analyzeText`, `lookupWordInContext`), `repository.ts`, `vocabularyStore.ts`, `mascotStore.ts` | `vocabulary`, `fsrs_state`, `ai_cache`, `app_settings.field` | `validators.ts` tested; full Home analyze->confirm->store refresh flow untested (`SIT-03`, `SIT-07`). |
| `FEAT-CONV-CONTEXT` | Bilingual 2-way dialogue: Pass 1 instant translation (2-turn / 5-min TTL + `polite`/`casual` register), Pass 2 background enrichment, native corrections | `ConversationScreen.tsx`, `NativeFeedbackModal.tsx` | `conversationContext.ts`, `feedbackRelevance.ts`, `api.ts`, `repository.ts` | `conversation_sessions`, `conversation_messages`, `phrase_corrections` (`documentDirectory` `audio_uri`), `ai_cache`, `vocabulary` | Package 4 tested context TTL & register. Cross-session/relevance prompt wiring & `handleSaveTerm` store sync need SIT coverage (`SIT-04`, `SIT-07`). |
| `FEAT-AI-CHAT` | Flash / Reasoning AI assistant, voice input, `phrase_role` classification, thumbs feedback & `communication` vocab saving | `AiChatScreen.tsx` | `api.ts` (`sendAiChatMessage`, `transcribeSpeech`), `aiChatUi.ts`, `feedbackRelevance.ts`, `repository.ts` | `ai_chat_sessions`, `ai_chat_messages` (`phrase_role`), `ai_chat_feedback`, `app_settings.ai_chat_mode`, `vocabulary` (`scope = 'communication'`) | Package 3 tested Flash/Reasoning validators & `phrase_role` repo. Feedback-to-prompt retrieval & store refresh need SIT (`SIT-04`, `SIT-07`). |
| `FEAT-STT-GPU` | Audio capture (`forDuration` + `-38dB`/`1500ms` VAD + `60s` safety cap), parallel GPU `/health` probe (`~600ms`, `30s` negative cache), FastAPI Bearer STT & Gemini fallback | `useRecorder.ts`, `SpeakPractice.tsx`, `server/gpu_server.py` | `recorderLifecycle.ts`, `gpuDiscovery.ts`, `api.ts` (`transcribeSpeech`) | SecureStore `daidai_local_gpu_token`, `app_settings.local_gpu_url`, `server/gpu_auth_config.json`, transient cache `.m4a` | Python auth (`7/7`) & concurrency (`4/4`) + Package 4 unit tests exist. TS-to-FastAPI real HTTP integration untested (`SIT-05`). |
| `FEAT-VOCAB-FSRS` | Dual-scope vocab library (`communication`/`domain`), search/filter, FSRS-5 review (`Again/Hard/Good/Easy`), strictly offline quiz (0 AI calls) | `VocabScreen.tsx`, `FlashCard.tsx`, `QuestScreen.tsx`, `QuestCard.tsx`, `TopicPickerModal.tsx`, `MoveTopicModal.tsx` | `dueQueries.ts`, `fsrs.ts`, `offlineQuiz.ts`, `repository.ts`, `shuffle.ts`, `vocabNormalize.ts` | `vocabulary`, `fsrs_state`, `quest_history`, `user_topics`, `offline_phrases` | Package 3 covered schema, 4-tuple dedup & offline distractor safety. Closed loop with analytics & delete cascade needs SIT (`SIT-03`). |
| `FEAT-ROLEPLAY` | Prebaked (`0` token) & custom AI Taiwan roleplay scenarios, R1–R4 speaker roles, option explanations, grounded learning recap | `DialogueModal.tsx`, `scenarios.ts` | `dialogueSummary.ts`, `api.ts` (`generateFullDialogueScenario`, `generateDialogueTurn`), `validators.ts`, `repository.ts` | `custom_scenarios`, `vocabulary`, `app_settings.dialogue_count_<YYYY-MM-DD>` | Package 4 tested summary/fallback units. Custom scenario persistence -> recap vocab reuse untested (`SIT-03`, `SIT-04`). |
| `FEAT-FIELD` | Industry field management, custom field creation, pinning, AI terminology suggestions | `FieldScreen.tsx`, `FieldPickerModal.tsx` | `fieldStore.ts`, `api.ts` (`suggestTerms`), `repository.ts` | `app_settings` (`field`, `user_custom_fields`, `pinned_fields`), `user_topics`, `vocabulary` | `suggestTerms` validator tested. Backup portability of `'field'` & `'user_custom_fields'` found broken (`SIT-06`, `SIT-07`). |
| `FEAT-NOTIF` | Local scheduled smart reminders (`evening_quest`, `streak_saver`, `morning_phrase`, `quota_warning`) and tab deep-linking | `notifications.ts`, `App.tsx`, `ApiKeySettingsModal.tsx` | `notifications.ts`, `repository.ts`, `quotaTracker.ts` | `app_settings` (`quest_time`, `notif_evening_enabled`, `notif_streak_enabled`, `notif_morning_enabled`) | **No automated tests currently exist** (`SIT-01`). Notice `quest_time` has no UI editor in `ApiKeySettingsModal.tsx`. |
| `FEAT-ANALYTICS` | 7d/30d rolling local-day stats, topic accuracy, missed word ranking (`quest_history` vs `fsrsLapses`), weakest-topic (`>=3`) CTA | `AnalyticsBackupModal.tsx`, `QuestScreen.tsx` | `analyticsRepo.ts`, `dueQueries.ts` | Reads `vocabulary`, `fsrs_state`, `quest_history` | Unit tests pass (`package5_analytics_backup_eval_test.mjs`). Cross-feature sync with `QuestScreen` / `VocabScreen` / `backupService` untested (`SIT-03`). |
| `FEAT-BACKUP` | JSON v1 backup export & transactional restore (SHA-256 integrity, secret/cache/`audio_uri` exclusion, 4-tuple dedup, ID remapping) | `AnalyticsBackupModal.tsx` | `backupService.ts`, `dueQueries.ts`, `migrations.ts` | Reads/writes 13 allowlisted SQLite tables; uses `expo-sharing` & `expo-document-picker` | Unit round-trip/tamper tests exist. Critical `APP_SETTINGS_ALLOWLIST` `'selected_field'` vs `'field'` mismatch & store reload gap found (`SIT-06`, `SIT-07`). |
| `FEAT-PRONUNCIATION` | Per-vocab pronunciation history (`LIMIT 5`), 3-attempt trend, ASR+Pinyin limitation disclosure | `FlashCard.tsx`, `SpeakPractice.tsx` | `pronunciationRepo.ts`, `api.ts`, `pinyin.ts` | `pronunciation_attempts` (FK `vocab_id` ON DELETE CASCADE) | Repo persistence tested. Vocab deletion cascade & backup `vocab_id` remap UI linkage need integration test (`SIT-03`, `SIT-06`). |
| `FEAT-DIAG-EVAL` | 50-entry non-sensitive RAM diagnostics UI & reproducible Taiwan AI evaluation CLI (`--dry-run` / opt-in `--live`) | `ApiKeySettingsModal.tsx`, `scripts/run-ai-eval.ts` | `diagnostics.ts`, `guardrails.ts`, `eval/taiwan_cases.json` | RAM ring buffer (`diagnostics.ts`); fixture `eval/taiwan_cases.json` | `--dry-run` tested in Package 5; fixture assertion & protocol count mismatches identified for correction (`SIT-08`). |

---

## 2. Dormant / Non-Active Repository Components (Distinguished from Active App)

- **`cloudflare-worker/` (`cloudflare-worker/src/index.ts`, `wrangler.toml`):** Retained as a **dormant prototype** per Round 3 Architecture Decision. No active client screen or `src/services/*.ts` module invokes the Worker; primary AI access is strictly client-side BYOK (`x-goog-api-key`).

---

## 3. Cross-Feature Interaction & Shared Data Map

```mermaid
flowchart TB
  Boot["App.tsx Startup\n(DB v3, SecureKeys, FieldStore, Notifications)"] -->|active field| Screens["Home / Conversation / AiChat / Field"]
  Secure["SecureStore Keys\n+ SHA-256 Quota Ledger"] -->|x-goog-api-key\n429 rotation| Gemini["Gemini Transport\n+ ModelCapabilities + Guardrails + Diagnostics"]
  GPU["GPU Discovery + FastAPI\n(Bearer + Tunnel Headers + asyncio.Lock)"] -->|STT or Fallback| Gemini
  Screens -->|4-tuple dedup\ninsertVocabulary| SQLite[("SQLite user_version = 3\n14 Tables + FKs")]
  GPU -->|ok / no_speech / empty| PronRepo["pronunciation_attempts"] --> SQLite
  Feedback["phrase_corrections & ai_chat_feedback\n(relevance ranking)"] -->|top relevant hits| Gemini
  SQLite -->|DUE_PREDICATE_SQL| Quiz["Offline Quiz (0 AI calls)\n+ Explicit FSRS Rating"]
  Quiz -->|update fsrs_state & quest_history| Analytics["AnalyticsRepo\n7d/30d & Weakest Topic (>=3)"]
  Analytics -->|one-tap topic practice| Quiz
  SQLite <-->|Allowlisted JSON v1 + SHA-256\nTx Remap & Rollback| Backup["backupService.ts"]
  Backup -.->|Gap: 'selected_field' vs 'field'\nmissing store/notif reload| Boot
```

### Critical Integration Boundaries
1. **Shared `app_settings` Ownership Boundary (`fieldStore` ↔ `FieldScreen` ↔ `notifications` ↔ `backupService`):** Four features share `app_settings` by string key. A key-name mismatch (`'selected_field'` vs `'field'`) silently breaks portability across backup/restore without throwing SQL errors.
2. **Shared Identity & Foreign-Key Cascade Boundary (`insertVocabularyWithDb` ↔ `fsrs_state` ↔ `quest_history` ↔ `pronunciation_attempts` ↔ `backupService`):** All learning tables reference `vocabulary(id)` with `ON DELETE CASCADE`. Vocabulary deduplication (4-tuple `(scope, kind, normalized_key, tw_traditional)`) and backup `vocabIdMap` remapping must converge on identical local IDs so progress and pronunciation history stay linked and deletion cleans up reliably.
3. **Security & Privacy Boundary (`SecureStore` ↔ `quotaTracker` ↔ `diagnostics` ↔ `backupService` ↔ `gpu_server.py`):** Raw Gemini keys and GPU Bearer tokens must remain isolated in SecureStore / server config and never cross into SQLite `app_settings`, RAM diagnostics, URL query strings, HTTP logs, or exported JSON backups.
4. **Audio Lifecycle & Network Boundary (`useRecorder` ↔ `gpuDiscovery` ↔ `gpu_server.py` / Gemini Fallback):** Transient speech files (`cacheDirectory`) must be deleted in `finally` regardless of success, cancellation, `no_speech`, or HTTP 401/500 fallback, whereas `NativeFeedbackModal` recordings copied to `documentDirectory` must survive for `phrase_corrections.audio_uri` (until excluded/nullified on portable backup export).
