# DaiDai 2.0 — Bilingual Migration & Compatibility Strategy *(Proposed / Planned)*

> **Status:** **PROPOSED / PLANNED** — no code or schema changes executed in Phase 1 / Preflight.

1. **Zero-Mutation User Data Guarantee:** Switching `appLanguage` (`vi` <-> `en`) modifies only `app_settings('app_language')`, in-memory `useLocaleStore`, and scheduled local notification copy (`syncAllSmartNotifications()`). It never translates, rewrites, or deletes `vocabulary`, `fsrs_state`, `quest_history`, `conversation_*`, `ai_chat_*`, `user_topics`, or `user_custom_fields`.
2. **Backward-Compatible SQLite (`user_version = 3`):** No `ALTER TABLE` or schema version bump is planned. Built-in `FIELDS` and `DEFAULT_TOPICS` (`is_default = 1`) localize at render time by stable `key`, while user-created custom topics/fields stay verbatim.
3. **Backup & Restore Compatibility (`BACKUP_FORMAT_VERSION = 1`):**
   - Adding `'app_language'` to `APP_SETTINGS_ALLOWLIST` preserves user language in new backups.
   - Older backups lacking `'app_language'` do not overwrite the local setting.
   - Corrupted or unsupported locale values (`'fr'`, `''`) are ignored by `isValidRestorableSetting()`.
4. **Legacy `vocabulary.vi` in Quizzes:** Existing rows saved in Vietnamese retain their `.vi` gloss. Under `en` mode, `en_to_tw`, `listen_to_tw`, `reorder`, `fill_blank`, and `self_check` remain fully usable without mutating stored data.
