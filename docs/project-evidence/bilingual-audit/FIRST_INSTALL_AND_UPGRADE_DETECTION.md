# DaiDai 2.0 — First-Install vs. Legacy-Upgrade Detection & Backup Persistence Review *(Option D Finalized)*

- **Approved Product Owner Decision:** **Option D — Conservative Saved-Preference / `'vi'` Fallback Rule** *(OS-locale auto-detection is NOT part of the current approved scope; B1 implementation is NOT yet authorized).*
- **Audited Code Baseline:** `fix/gemini-model-fallback` @ [`b8b2c6cba5d9619d24b35122bb2bc4ad6f619a1a`](https://github.com/Mincow271104/Daidai/commit/b8b2c6cba5d9619d24b35122bb2bc4ad6f619a1a).
- **Status:** Documentation-only architecture verification. **No source code, schemas, migrations, or tests were modified.**

---

## 1. Normative Option D Rule (Final)

```text
if a valid persisted app_language exists ("vi" or "en"):
    use the persisted value
else:
    use "vi"
```

- **No first-install detection is needed** under Option D.
- **OS/device locale is NOT read** to choose or override `app_language` on new installs, legacy upgrades, empty databases, partial/corrupt states, or recreated databases.
- Users may explicitly switch to `'en'` in Settings (`ApiKeySettingsModal`) — or in onboarding if a future PO-approved UI decision adds an onboarding picker (no onboarding language picker currently exists in the codebase). Once saved, `'en'` persists across restarts and upgrades regardless of OS locale.

---

## 2. Why Earlier First-Install Heuristics Were Rejected

1. **`preMigrationUserVersion === 0 && !hadAppSettingsTable`:** Unsafe because historical pre-versioned DaiDai 1.0 schemas (`user_version = 0`), partially initialized/interrupted DBs, or corrupt DBs lacking `app_settings` while retaining other tables would be falsely classified as new installs (`migrations.ts:188-272`).
2. **Learning-data row counts & `onboarding_done`:** Unsafe because returning users may have empty/deleted `vocabulary` or `conversation_sessions`, and `onboarding_done` is seeded `'0'` (`migrations.ts:253`) even for existing users who skipped onboarding.
3. **15-table `sqlite_master` + `SecureStore` key-existence check:** Explicitly rejected for Option D because `SecureStore` credentials (`daidai_gemini_api_keys_v1`, `daidai_local_gpu_token_v1` in `secureKeys.ts`) are application credentials, not reliable installation-history markers, and OS-locale auto-detection is excluded from the approved scope.

---

## 3. Repository Persistence & Backup Evidence (`app_settings` + `backupService.ts`)

- **Verified SQLite Storage (`src/database/schema.ts:7-41`, `src/database/migrations.ts:14-381`):**
  - `LATEST_SCHEMA_VERSION = 3`; `app_settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)` (`migrations.ts:103-106`) stores key/value settings via `getSetting()`/`setSetting()` (`repository.ts:452-461`) without requiring any schema migration or destructive reset.
- **Verified Backup/Restore Semantics (`src/services/backupService.ts:7-75`, `L646-675`) & Proposed Contract:**
  - `BACKUP_FORMAT_VERSION = 1`, `SUPPORTED_BACKUP_SCHEMA_VERSIONS = [3]`.
  - **Proposed addition (not yet implemented):** Add `'app_language'` to `APP_SETTINGS_ALLOWLIST` (`L11-25`) and validate `'vi' | 'en'` in `isValidRestorableSetting()` (`L39-75`).
  - **Verified restore loop behavior (`L648-674`):**
    - Older backups omitting `'app_language'` do not touch the local `'app_language'` row (preserving a valid local preference).
    - Invalid `'app_language'` values fail `isValidRestorableSetting()` (`continue;` at `L656-658`) and do not overwrite the local preference.
    - Valid `'vi'` / `'en'` values overwrite local/seeded values via `INSERT OR REPLACE` (`L665`).
    - Learning tables (`vocabulary`, `fsrs_state`, `quest_history`, `conversation_*`, `ai_chat_*`) are restored independently and never mutated by `app_language`.
- **Database Recreated Limitation (Disclosed Honestly):** If `daidai.db` is deleted or recreated on disk and no backup containing `app_language` is restored, no recoverable preference exists; Option D safely falls back to `'vi'`.

---

## 4. Complete Option D Decision Table

| Database / Install State | Expected Classification | App-Language Behavior |
|---|---|---|
| New install, OS locale `en`, no saved preference | New install (no OS auto-detect) | **`'vi'`** |
| New install, OS locale `vi`, no saved preference | New install | **`'vi'`** |
| New install, unsupported OS locale, no saved preference | New install | **`'vi'`** |
| Existing v3 install, no saved preference | Existing | **`'vi'`** |
| Existing v3 install, saved `app_language = 'en'` | Existing / manual preference | **`'en'`** |
| Existing install, saved `app_language = 'vi'` | Existing / manual preference | **`'vi'`** |
| Historical v1/v2 upgrade, no saved preference | Existing | **`'vi'`** |
| Historical upgrade with valid saved preference | Existing / manual preference | **Preserve saved value** |
| Empty/deleted learning tables, no saved preference | Existing (row counts ignored) | **`'vi'`** |
| `user_version = 0` with legacy app tables | Existing / ambiguous | **`'vi'`** |
| Partial / corrupt DB or settings read failure | Ambiguous / existing-safe | In-memory safe fallback **`'vi'`** (do not claim persisted if read/write failed; preserve existing recovery/error handling) |
| Database recreated after prior use, no recoverable preference | Ambiguous | **`'vi'`** |
| Valid `'en'` preference followed by OS locale change | Manual preference | Remain **`'en'`** |
| Invalid saved `app_language` (e.g. `'fr'`, `''`) | Existing-safe fallback | **`'vi'`** (do not infer from OS locale; no learning-data mutation) |
| Legacy backup omits `app_language` | Existing-safe restore | Preserve valid local `app_language` (or `'vi'` if none) |
| Backup contains valid `app_language = 'en'` | Portable restore | Restore `'en'` per `backupService.ts` semantics |
| Backup contains invalid language value | Safe rejection | Preserve valid local `app_language` (or `'vi'` if none) |
