# DaiDai 2.0 — First-Install vs. Legacy-Upgrade Detection & Backup Persistence Review

**Verification Verdict on Prior Proposal (`preMigrationUserVersion === 0 && !hadAppSettingsTable`):** **NO — NOT SAFE.**
Read-only inspection of `fix/gemini-model-fallback` (`b8b2c6cba5d9619d24b35122bb2bc4ad6f619a1a`). **No source code, tests, schemas, or migrations were modified.**

---

## 1. Complete SQLite Initialization & Table History (Verified Facts)

1. **Database Open & Initialization (`src/database/schema.ts:7-41`):**
   - `getDatabase()` (`L7-12`) calls `SQLite.openDatabaseSync('daidai.db')`.
   - `doInitDatabase()` (`L23-41`) sets `PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;` (`L26-29`), then calls `await runMigrations(database)` (`L31`), and runs 90-day `ai_cache` cleanup (`L34-40`).
   - `App.tsx` (`L61-77` `setup()`) calls `await initDatabase()`, catches errors (`L71-73`), and sets `isReady = true` in `finally` (`L74`).
2. **Migration History (`src/database/migrations.ts:14-381`):**
   - `LATEST_SCHEMA_VERSION = 3` (`L14`).
   - `getUserVersion()` (`L21-24`) reads `PRAGMA user_version;`.
   - **`migrateV0ToV1` (`L188-272`):** Runs when `version < 1`. Creates **14 baseline tables** in `BASELINE_TABLES_SQL` (`L26-186`):
     `vocabulary`, `fsrs_state`, `quest_history`, `conversation_messages`, `conversation_sessions`, `app_settings`, `ai_cache`, `phrase_corrections`, `custom_scenarios`, `offline_phrases`, `user_topics`, `ai_chat_sessions`, `ai_chat_messages`, `ai_chat_feedback`.
     Seeds default `app_settings` (`quest_time`, `streak`, `last_streak_date`, `onboarding_done='0'`, `auto_speak_enabled='1'`, `gemini_keys=''`, `model_tier='medium'`) via `INSERT OR IGNORE` (`L249-260`) and `DEFAULT_TOPICS` (`L262-268`), then sets `PRAGMA user_version = 1` (`L270`).
   - **`migrateV1ToV2` (`L274-347`):** Adds `ai_chat_messages.phrase_role`, `vocabulary.distractors_json`, `vocabulary.normalized_key`, indexes, **15th app-owned table `pronunciation_attempts`** (`L311-324`), seeds `OFFLINE_PHRASES`, sets `PRAGMA user_version = 2` (`L345`).
   - **`migrateV2ToV3` (`L349-357`):** Adds `idx_vocab_identity_tw`, sets `PRAGMA user_version = 3` (`L355`).
3. **Why `onboarding_done` & Learning Row Counts Cannot Discriminate:**
   - `onboarding_done` is seeded `'0'` in `migrateV0ToV1` (`L253`) and remains `'0'` for any existing user who dismissed/skipped onboarding.
   - Learning tables (`vocabulary`, `conversation_sessions`, `ai_chat_sessions`) may be empty if a returning user deleted content or never created entries.
4. **Non-SQLite Durable State (`src/services/secureKeys.ts`):**
   - `expo-secure-store` stores `daidai_gemini_api_keys_v1` and `daidai_local_gpu_token_v1` in iOS Keychain / Android Keystore, independent of `daidai.db`.

---

## 2. False-Positive Analysis of `preMigrationUserVersion === 0 && !hadAppSettingsTable`

The prior condition is **unsafe** because it produces false positives (misclassifying existing/ambiguous databases as fresh installs) in at least **4 concrete scenarios**:

1. **Legacy `user_version = 0` DB with other app-owned tables (no `app_settings`):** Historical pre-migration DaiDai 1.0 schemas (`4981cfc` introduced `PRAGMA user_version` later) enter `runMigrations()` with `user_version = 0`. If `app_settings` was absent while `vocabulary`, `fsrs_state`, `conversation_messages`, or other app tables existed, `!hadAppSettingsTable` evaluates to `true` and falsely triggers OS locale detection.
2. **Partially initialized / interrupted DB:** If an earlier launch crashed or failed inside setup before `app_settings` was created or before `PRAGMA user_version = 1` committed, other tables may exist with `user_version = 0`.
3. **Corrupt or schema-damaged DB:** Missing `app_settings` or reset `user_version = 0` while other app tables survive.
4. **Deleted / recreated `daidai.db` after prior use:** `SQLite.openDatabaseSync('daidai.db')` creates an empty file (`user_version = 0`, 0 tables) even if the app was previously used (e.g., user or OS cleared DB cache, or Keychain/SecureStore keys `daidai_gemini_api_keys_v1` survived).

---

## 3. Comparison of Safer Alternatives (No Code Implemented)

| Alternative | Signal Used | Protects Legacy `user_version=0` w/ Tables? | Protects Recreated DB? | New Deps / Schema? |
|---|---|---|---|---|
| **A. Prior Proposal** | `user_version === 0 && !hadAppSettingsTable` | **No** (false positive) | **No** | None |
| **B. Full 15-Table `sqlite_master` + `SecureStore` Key-Existence Check *(Recommended w/o new marker)*** | `user_version === 0 && existingAppTables.length === 0 && !hasSecureStoreKeys && dbInitSucceeded` | **Yes** (any of 15 app tables -> existing `'vi'`) | **Partial** (detects recreated DB if BYOK/GPU SecureStore exists; recreated DB with no SecureStore remains ambiguous) | **None** |
| **C. Dedicated Durable First-Install Marker *(Future PO Option)*** | e.g., marker file in `FileSystem.documentDirectory` or `AsyncStorage` | **Yes** | **Yes** (unless app data wiped completely) | Marker design + PO approval needed |
| **D. Strict Conservative Default *(Zero False Positives)*** | Always default missing `app_language` to `'vi'` | **Yes** | **Yes** | **None** (trades off automatic `en` on new installs) |

---

## 4. Complete Decision Table

| Database / Install State | Expected Classification | App-Language Behavior | Evidence / Confidence |
|---|---|---|---|
| Truly new install, no prior app state (`user_version === 0`, 0/15 app tables, no SecureStore keys, clean DB init) | New install *(subject to recreated-DB caveat)* | Detect supported OS locale (`en` / `vi`); unsupported -> `vi` | **Verified** SQLite empty-state check + **Unverified** on-device OS locale API |
| Current schema v3 with `app_settings` | Existing | Preserve saved `app_language`; if absent -> `'vi'` | **Verified** (`migrations.ts:349-357`) |
| Historical v1/v2 database | Existing | Preserve saved `app_language` if present; else `'vi'` | **Verified** (`migrations.ts:188-347`) |
| `user_version = 0`, legacy app tables exist (even with `app_settings`) | Existing / ambiguous | **`'vi'`** unless valid saved `app_language` exists | **Verified** (`sqlite_master` check across all 15 tables) |
| `user_version = 0`, no `app_settings`, other app tables exist | Existing / ambiguous | **`'vi'`** (never run OS detection) | **Verified** (fixes prior false positive) |
| Empty/deleted vocabulary or conversation records (initialized DB) | Existing | Preserve saved `app_language`; else `'vi'` | **Verified** (row counts never inspected) |
| Partial / corrupt / incomplete database or `initDatabase()` error | Ambiguous / existing-safe | **`'vi'`**; do not run OS detection or overwrite DB | **Verified** (`App.tsx:71-75` catch path) |
| Database recreated after prior use (with surviving SecureStore key) | Existing-safe | **`'vi'`** (`hasSecureStoreKeys === true`) | **Verified** (`secureKeys.ts` Keychain/Keystore check without reading secret) |
| Database recreated after prior use (no surviving SecureStore key) | Ambiguous *(cannot distinguish from new install without durable marker)* | Under **Option B**, detects OS locale; under **Option D**, `'vi'` | **Verified limitation** — requires PO decision |
| Valid saved `app_language = en` | Existing / manual preference | **`'en'`** (ignores OS locale) | **Verified** (`app_settings` lookup) |
| Invalid or missing saved `app_language` | Existing-safe fallback | **`'vi'`** (no learning-data mutation) | **Verified** |
| Older backup with no `app_language` | Existing-safe restore | Preserve current local `app_language` | **Verified** (`backupService.ts:648-674`) |
| Backup with supported `'vi'` or `'en'` | Portable restore | Restore that locale + re-hydrate store + re-sync notifications | **Verified** (`backupService.ts:665`) |
| Backup with invalid/unsupported locale | Safe rejection | Preserve current local `app_language` | **Verified** (`backupService.ts:656-658`) |

---

## 5. Recommended Architecture Rule & Trade-Offs

- **Exact Pre-Migration Condition for Allowing OS-Locale Detection (Option B):**
  Run OS-language detection **only** if ALL four hold before `runMigrations(database)`:
  1. `preMigrationUserVersion === 0` (`PRAGMA user_version`)
  2. `existingAppTables.length === 0` across all **15 app-owned tables** in `sqlite_master` (`vocabulary`, `fsrs_state`, `quest_history`, `conversation_messages`, `conversation_sessions`, `app_settings`, `ai_cache`, `phrase_corrections`, `custom_scenarios`, `offline_phrases`, `user_topics`, `ai_chat_sessions`, `ai_chat_messages`, `ai_chat_feedback`, `pronunciation_attempts`)
  3. No pre-existing SecureStore credential keys (`daidai_gemini_api_keys_v1` / `daidai_local_gpu_token_v1` existence check only; never log or read secret values)
  4. `initDatabase()` + `runMigrations()` complete without error.
- **Ambiguous / Partial / Corrupt / Legacy Fallback:** In every other case where `app_language` is missing or invalid, default conservatively to **`'vi'`**.
- **Manual Precedence:** A valid persisted `app_language` (`'vi'` or `'en'`) in `app_settings` always takes precedence over everything else.
- **Honest Trade-Off & Deferred PO Decision:** Without adding a dedicated external durable install marker (e.g., an `AsyncStorage` or `FileSystem` marker), **no SQLite-only check can distinguish a deleted/recreated DB (where the user never saved a BYOK key) from a brand-new install**. If the PO requires 100% immunity even for recreated DBs with zero SecureStore keys, either approve **Option D** (always default to `'vi'` and let English users switch once in Settings) or approve a **dedicated durable install marker** in B1.

---

## 6. Verification Scope Separation

- **Verified Facts:** All 15 table names, `PRAGMA user_version` (`0 -> 1 -> 2 -> 3`), `App.tsx` `setup()` error path, `backupService.ts` allowlist/restore loop (`L648-674`), and absence of `AsyncStorage` / install marker in `package.json`.
- **Architectural Recommendations (Not Implemented):** Pre-migration 15-table `sqlite_master` + SecureStore existence check (`Option B`), conservative `'vi'` fallback.
- **Unverified Assumptions:** Physical iOS/Android behavior of `Intl.DateTimeFormat().resolvedOptions().locale` and Keychain survival across OS backup/reinstall.
- **Deferred PO Decisions:** Choice between **Option B** (recommended zero-marker balance) vs **Option D** (strict `'vi'` default) vs adding a dedicated non-SQLite durable marker.
