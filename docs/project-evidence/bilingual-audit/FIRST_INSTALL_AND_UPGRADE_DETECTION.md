# DaiDai 2.0 — First-Install vs. Legacy-Upgrade Detection & Backup Persistence Review

Preflight verification against `fix/gemini-model-fallback` (`b8b2c6cba5d9619d24b35122bb2bc4ad6f619a1a`). **Read-only inspection; no code or schema changes performed.**

---

## 1. Why Learning-Data Row Counts & `onboarding_done` Alone Are Unsafe

- **Learning tables (`vocabulary`, `conversation_sessions`, `ai_chat_sessions`)** may legitimately be empty on returning upgrades if a user never added terms, cleared chats, or opened settings only.
- **`onboarding_done` (`src/database/migrations.ts:253`)** is seeded as `'0'` during `migrateV0ToV1` (`L253`–`L259`) via `INSERT OR IGNORE` and only turns `'1'` when the user finishes the HomeScreen onboarding modal. An existing user who skipped/dismissed onboarding or upgraded before completing it still has `'0'`, making `onboarding_done === '0'` indistinguishable from a fresh install.

---

## 2. Verified Startup & Database Lifecycle (`App.tsx`, `schema.ts`, `migrations.ts`)

1. **`App.tsx` (`L61-77` `setup()`):** Calls `await initDatabase()`, then `ensureGeminiKeysInitialized()`, `useFieldStore.getState().load()`, notification permission/sync, and finally `setIsReady(true)`. While `!isReady`, `App.tsx` (`L91-98`) renders an `<ActivityIndicator />` with zero localized tab or screen copy.
2. **`src/database/schema.ts` (`L23-41` `doInitDatabase()`):** Opens `daidai.db`, enables `PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;`, and calls `await runMigrations(database)`.
3. **`src/database/migrations.ts` (`L363-381` `runMigrations()`):**
   - Reads `PRAGMA user_version` (`L21-24`).
   - On a **genuinely fresh install**, `daidai.db` is empty: `PRAGMA user_version === 0` **AND** `sqlite_master` does **not** yet contain `app_settings` (`L103`).
   - On an **existing upgraded install**:
     - Any DaiDai 2.0 build (`Package 3+` through `b8b2c6c`) already has `PRAGMA user_version >= 1` (`3` on current builds).
     - Even an unversioned pre-migration Package 1/2 build (`user_version === 0`) **already has `app_settings` in `sqlite_master`** before `runMigrations(db)` executes!

---

## 3. Recommended Reliable Discriminator (Zero Schema Migration, Zero Row-Count Heuristics)

Before `runMigrations(database)` runs inside `doInitDatabase()` (`src/database/schema.ts:31`), inspect two structural database facts:
1. `PRAGMA user_version` (`preMigrationUserVersion`)
2. `SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'app_settings' LIMIT 1` (`hadAppSettingsTable`)

- **`isFreshInstall = (preMigrationUserVersion === 0 && !hadAppSettingsTable)`**
- **`isExistingLegacyUpgrade = !isFreshInstall`**

Once `runMigrations(database)` completes, `app_settings` exists. The locale initializer then checks `SELECT value FROM app_settings WHERE key = 'app_language'`:
- If a valid `'vi' | 'en'` row exists -> use it (never re-check OS locale).
- If missing and `isFreshInstall === true` -> detect supported OS locale (`'en'` or `'vi'`, else `'vi'`), persist `'app_language'` to `app_settings`.
- If missing and `isExistingLegacyUpgrade === true` -> persist `'app_language' = 'vi'` (preserving existing users' Vietnamese experience).

**Fact vs. Assumption:** `PRAGMA user_version` and `sqlite_master` behavior are **verified in `migrations.ts` (`L21-24`, `L103`, `L363-381`)**. The only edge case is if an external tool deleted `daidai.db` completely — which is functionally identical to a fresh install. No schema migration (`user_version` stays `3`), native install ID, or new dependency is required.

---

## 4. Complete Locale Behavior Decision Table

| State | Required & Verified Behavior | Persistence / Backup Rule |
|---|---|---|
| Existing install with valid saved `app_language` (`'vi'` or `'en'`) | **Preserve saved value** | Read directly from `app_settings('app_language')`; ignore OS locale |
| Existing legacy install with no `app_language` (`user_version >= 1` or pre-existing `app_settings`) | **Preserve current experience: `'vi'`** | Persist `'app_language' = 'vi'` once; do not consult OS locale |
| Fresh install (`user_version === 0 && !hadAppSettingsTable`), OS locale is `vi` | **Initialize `'vi'`** | Persist `'app_language' = 'vi'` |
| Fresh install, OS locale is `en` | **Initialize `'en'`** | Persist `'app_language' = 'en'` |
| Fresh install, unsupported/unknown OS locale (e.g. `zh-TW`, `ja`, `''`) | **Initialize `'vi'`** | Persist `'app_language' = 'vi'` |
| Invalid stored locale (e.g. `'fr'`, `''`, malformed) | **Safe fallback to `'vi'`** | Normalize in-memory (and optionally repair `app_settings` to `'vi'`) without touching learning data |
| Older backup with no `app_language` | **Preserve current local locale during restore** | Verified in `backupService.ts:648-674` (omitted keys are skipped) |
| Backup with supported locale (`'vi'` or `'en'`) | **Restore that locale** | `APP_SETTINGS_ALLOWLIST.has('app_language')` + `INSERT OR REPLACE`; re-hydrate `useLocaleStore` + `syncAllSmartNotifications()` post-restore |
| Backup with invalid/unsupported locale (e.g. `'de'`) | **Preserve current local locale** | `isValidRestorableSetting('app_language', val)` returns `false` -> `continue` (`backupService.ts:656-658`) |

---

## 5. Backup & Restore Verification (`src/services/backupService.ts`)

- `BACKUP_FORMAT_VERSION = 1`, `SUPPORTED_BACKUP_SCHEMA_VERSIONS = [3]` (`L7-8`).
- `APP_SETTINGS_ALLOWLIST` (`L11-25`) filters both export (`L178`) and restore (`L649`). Adding `'app_language'` requires **no** backup format version bump.
- `isValidRestorableSetting` (`L39-75`) validates incoming values before `INSERT OR REPLACE` (`L665`).
- Learning tables (`vocabulary`, `fsrs_state`, `quest_history`, `conversation_*`, `ai_chat_*`) are restored independently and **never mutated** by `app_language` handling.

---

## 6. Risks & Test Matrix

- **Risk:** If `initDatabase()` fails due to disk/SQLite error, `App.tsx:71-75` catches and sets `isReady = true`; `useLocaleStore` must default safely in memory to `'vi'` without throwing.
- **Required Tests (`B1`):** Fresh DB (`user_version = 0`, no `app_settings`) + OS `'en'` -> `'en'`; fresh DB + OS `'ja'` -> `'vi'`; upgraded DB (`user_version = 3`, `vocabulary` empty, no `app_language`) + OS `'en'` -> `'vi'`; backup restore with `'en'`, missing `'app_language'`, and invalid `'fr'`.
