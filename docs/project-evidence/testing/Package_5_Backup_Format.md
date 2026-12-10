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
  - **Implemented in `5f88386` (`APP_SETTINGS_ALLOWLIST`):** Exports 7 keys: `quest_time`, `streak`, `last_streak_date`, `auto_speak_enabled`, `model_tier`, `selected_field`, `onboarding_done`.
  - **Audited Policy Correction (`FND-01`, scheduled for System Integration Execution Phase):** Source inspection confirmed `fieldStore.ts` reads/writes key `'field'` (while `'selected_field'` is unused), and user preferences also rely on `'user_custom_fields'`, `'pinned_fields'`, `'notif_evening_enabled'`, `'notif_streak_enabled'`, and `'notif_morning_enabled'` (with `'ai_chat_mode'` flagged as an unresolved preference question for the PO).
  - **Strictly Excluded Keys (Current & Intended Policy):** `gemini_keys`, `gemini_quota_ledger`, `local_gpu_url`, `dialogue_count_<YYYY-MM-DD>`, and any non-allowlisted key.
  - **Excluded Tables:** `ai_cache`, `offline_phrases` (static seed).
  - **Scrubbed Columns:** `phrase_corrections.audio_uri` is always exported and restored as `null`.

## 3. Restore Semantics

- Executed inside a single SQLite `db.withTransactionAsync(...)` block so any unexpected failure rolls back cleanly.
- **Vocabulary 4-Tuple Deduplication:** Uses `findVocabularyByIdentityWithDb(db, original_term, kind, tw_traditional, scope)` and maps incoming `vocabulary.id` -> `localId` so `fsrs_state`, `quest_history`, and `pronunciation_attempts` link accurately without overwriting existing FSRS progress or creating duplicate rows.
- **Idempotency:** Re-importing an unchanged backup inserts `0` new rows.
