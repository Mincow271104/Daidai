# DaiDai 2.0 — Bilingual Migration & Compatibility Strategy *(Option D Finalized — Planned)*

> **Status:** **PROPOSED / PLANNED** — no code, schema, or backup implementation has occurred.

1. **Zero-Mutation & No Destructive Migration (`user_version = 3`):**
   - Choosing `'vi'` as the safe fallback under Option D requires **no SQLite schema migration, no destructive reset, and no external install marker**.
   - Verified in `src/database/migrations.ts:103-106` & `src/database/repository.ts:452-461`: `app_settings (key TEXT PRIMARY KEY, value TEXT)` already supports storing `'app_language'` via `getSetting`/`setSetting`.
   - Switching `appLanguage` (`vi` <-> `en`) never translates, rewrites, or deletes `vocabulary`, `fsrs_state`, `quest_history`, `conversation_*`, `ai_chat_*`, `user_topics`, or `user_custom_fields`.
2. **Backup & Restore Compatibility (`src/services/backupService.ts`, `BACKUP_FORMAT_VERSION = 1`):**
   - *Verified current behavior (`L11-25`, `L648-674`):* `APP_SETTINGS_ALLOWLIST` filters exported/restored settings; omitted keys are untouched during restore; invalid values fail `isValidRestorableSetting()` (`L656-658`) without overwriting local rows.
   - *Proposed Option D contract (unimplemented):*
     - Add `'app_language'` to `APP_SETTINGS_ALLOWLIST` with `'vi' | 'en'` validation.
     - Legacy backups omitting `'app_language'` preserve a valid local `app_language` preference.
     - Backups with an invalid `app_language` value do not overwrite a valid local preference.
     - Backups with valid `'vi'` or `'en'` restore according to verified `backupService.ts` semantics (`INSERT OR REPLACE`), followed by `useLocaleStore` re-hydration and `syncAllSmartNotifications()`.
3. **Database Recreated Without Backup (Caveat):**
   - If `daidai.db` is deleted or recreated on disk and no backup containing `app_language` is restored, no preference is recoverable and Option D safely defaults to `'vi'`.
4. **Legacy `vocabulary.vi` in Quizzes:** Existing rows saved in Vietnamese retain `.vi` untouched. Under `'en'` mode, `en_to_tw`, `listen_to_tw`, `reorder`, `fill_blank`, and `self_check` operate cleanly without mutating stored rows.
