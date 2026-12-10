# DaiDai 2.0 — Package 5 Backup JSON Format & Integrity Specification

**Implementation:** `src/services/backupService.ts`  
**Schema Compatibility:** `BACKUP_FORMAT_VERSION = 1`, `SUPPORTED_BACKUP_SCHEMA_VERSIONS = [3]`

---

## 1. Envelope Structure

```json
{
  "backup_format_version": 1,
  "schema_version": 3,
  "app_version": "1.0.0",
  "exported_at": 1700000000000,
  "checksum_sha256": "<64-hex-sha256-of-canonical-payload>",
  "data": {
    "user_topics": [],
    "vocabulary": [],
    "fsrs_state": [],
    "quest_history": [],
    "pronunciation_attempts": [],
    "conversation_sessions": [],
    "conversation_messages": [],
    "custom_scenarios": [],
    "phrase_corrections": [],
    "ai_chat_sessions": [],
    "ai_chat_messages": [],
    "ai_chat_feedback": [],
    "app_settings": []
  }
}
```

## 2. Security & Privacy Guarantees

- **Integrity, Not Encryption:** `checksum_sha256` is computed over canonicalized JSON (`backup_format_version`, `schema_version`, `app_version`, `exported_at`, `data` with sorted object keys). Any payload modification is rejected prior to opening a database write transaction. Users are explicitly informed in `AnalyticsBackupModal` that the backup file is integrity-checked, not encrypted.
- **Excluded Secrets & Non-Portable State:**
  - **Implemented & Verified (`feature/system-integration-stage-e` @ `74c3568`):** `APP_SETTINGS_ALLOWLIST` exports and validates **13 portable user preference/progress keys**: `field`, `user_custom_fields`, `pinned_fields`, `notif_evening_enabled`, `notif_streak_enabled`, `notif_morning_enabled`, `quest_time`, `streak`, `last_streak_date`, `auto_speak_enabled`, `model_tier`, `onboarding_done`, and `ai_chat_mode` (`'flash' | 'reasoning'`). *(Historical note: initial Package 5 commit `5f88386` exported 7 keys with `'selected_field'` instead of `'field'` — resolved via `FND-01` and verified by `SIT-06`.)*
  - **Strictly Excluded Keys:** `gemini_keys`, `gemini_quota_ledger`, `local_gpu_url`, `dialogue_count_<YYYY-MM-DD>`, `selected_field`, and any non-allowlisted key.
  - **Excluded Tables:** `ai_cache`, `offline_phrases` (static seed).
  - **Scrubbed Columns:** `phrase_corrections.audio_uri` is always exported and restored as `null`.

## 3. Restore Semantics (`fix/stage-e-restore-notification-followup` @ `0a47cda`)

- Executed inside a single SQLite `db.withTransactionAsync(...)` block so any unexpected failure rolls back cleanly.
- **Vocabulary 4-Tuple Deduplication & FSRS Protection:** Uses `findVocabularyByIdentityWithDb(db, original_term, kind, tw_traditional, scope)` and maps incoming `vocabulary.id` -> `localId` so `fsrs_state`, `quest_history`, and `pronunciation_attempts` link accurately without overwriting existing local FSRS progress (`preservedConflict`) or creating duplicate rows.
- **Portable `app_settings` Explicit Override Policy (`FND-11`):** Valid incoming values for the 13 keys in `APP_SETTINGS_ALLOWLIST` are authoritative during explicit Restore Backup and replace local/migration-seeded non-empty defaults (`quest_time`, `streak`, `onboarding_done`, `auto_speak_enabled`, `model_tier`) tracked cleanly via `RestoreSummary.overwrittenSettings` (while empty-slot fills count in `inserted`). Identical local/incoming values are treated as unchanged (`skippedDuplicate`). Keys omitted by older backups or incoming invalid/unknown values are safely ignored without modifying existing local settings.
- **Idempotency:** Re-importing an unchanged backup results in `inserted = 0` and `overwrittenSettings = 0`.
