# DaiDai 2.0 — Bilingual Architecture Proposal (`vi` + `en`, Option A)

Minimal, maintainable architecture proposal grounded in `fix/gemini-model-fallback` (`b8b2c6cba5d9619d24b35122bb2bc4ad6f619a1a`). **Proposal only — no code implemented in Phase 1.**

---

## 1. Library Comparison & Recommendation (UI i18n Layer)

| Criterion | Option 1: External i18n Library (`i18next` + `react-i18next` + `expo-localization`) | Option 2: In-House Typed Dictionary + Zustand `localeStore` **(Recommended)** |
|---|---|---|
| **Dependencies & Expo Doctor Risk** | Adds 2–3 new npm packages, Metro/lockfile churn, potential SDK 57 compatibility edge cases | **Zero new dependencies**; uses existing React 19 + TypeScript + Zustand v5 + SQLite `app_settings` |
| **Type Safety** | Weak by default unless extra JSON codegen / `.d.ts` setup | **Compile-time strict key + parameter typing** via `typeof viMessages` verified by `npx tsc --noEmit` |
| **Non-React Service Calls (`api.ts`, `notifications.ts`, `backupService.ts`)** | Requires singleton init / manual sync with React hooks | Single `t(key, params?, langOverride?)` helper reading store state synchronously (`useLocaleStore.getState().appLanguage`) |
| **Bundle Size & Offline Reliability** | Extra runtime overhead; JSON loading complexity | Tiny (<15 KB bundled TS objects), synchronous startup hydration, `expo-doctor` `21/21` untouched |
| **Extensibility Beyond `vi` / `en`** | Built-in CLDR pluralization for complex Slavic/Arabic locales | Clean `Record<AppLanguage, TranslationTree>` + English plural helper (`count === 1 ? singular : plural`) — easily extended later |

**Recommendation:** Adopt **Option 2 (In-House Typed i18n Module + Zustand `localeStore`)** paired with `app_settings` (`'app_language'`). It matches DaiDai's scale (~23 UI files, 2 locales), preserves zero-dependency stability across iOS/Android EAS builds, and cleanly serves both React screens and non-React TypeScript services.

---

## 2. Core Architecture Components

### 2.1 Central Typed App Language State (`src/i18n/` & `src/store/localeStore.ts`)
- **`AppLanguage = 'vi' | 'en'`** with `normalizeOsLocaleToAppLanguage(raw)` and safe `'vi'` fallback for any missing/invalid/unsupported value.
- **Repository Convention Alignment:** Place Zustand store at `src/store/localeStore.ts` (matching `fieldStore.ts`, `vocabularyStore.ts`, `mascotStore.ts`, `scrollLockStore.ts`).
- **Deterministic No-Flash Startup & Hydration Sequence (`App.tsx`):**
  ```text
  App Mount (isReady = false -> ActivityIndicator only, zero localized UI rendered)
    ├── 1. initDatabase() -> pre-migration inspect BEFORE runMigrations(db):
    │        ├── PRAGMA user_version (preUserVersion)
    │        ├── sqlite_master check across ALL 15 app-owned tables (existingAppTables)
    │        └── SecureStore key-existence boolean (daidai_gemini_api_keys_v1 / daidai_local_gpu_token_v1; never read secret)
    │        └── isFreshInstall = (preUserVersion === 0 && existingAppTables.length === 0 && !hasSecureStoreKeys)
    ├── 2. runMigrations(db) -> ensures app_settings exists (user_version = 3)
    ├── 3. useLocaleStore.getState().hydrate(isFreshInstall):
    │        ├── Valid app_settings('app_language') exists? -> use saved value (ignore OS)
    │        ├── Missing + !isFreshInstall (legacy, partial, user_version=0 w/ tables, or recreated w/ SecureStore)? -> persist & set 'vi'
    │        └── Missing + isFreshInstall (clean empty DB + no SecureStore)? -> read synchronous OS locale
    │              (Intl.DateTimeFormat().resolvedOptions().locale -> SettingsManager/I18nManager fallback)
    │              -> normalize ('vi' | 'en', else 'vi') -> persist 'app_language'
    ├── 4. On any DB/storage/init error -> safe in-memory fallback 'vi' (never run OS detection; never deadlock)
    ├── 5. ensureGeminiKeysInitialized() + useFieldStore.load() + syncAllSmartNotifications()
    └── 6. setIsReady(true) -> render SafeAreaProvider + OfflineNotice + NavigationContainer
  ```
- **Runtime Switching:** Manual switch in `ApiKeySettingsModal` updates `useLocaleStore`, persists `'app_language'` in `app_settings`, and triggers `syncAllSmartNotifications()`; never re-reads OS locale once persisted. In-flight AI requests capture `const reqLang = getAppLanguage()` at invocation start and pass it across Pass 1 -> Pass 2.
- **Central Dictionary (`src/i18n/vi.ts`, `src/i18n/en.ts`, `src/i18n/index.ts`):**
  - Hierarchical typed keys (`nav.*`, `common.*`, `conversation.*`, `aiChat.*`, `home.*`, `vocab.*`, `quests.*`, `field.*`, `settings.*`, `analytics.*`, `backup.*`, `errors.*`, `notifications.*`, `fields.*`, `topics.*`).
  - Safe interpolation (`{{var}}`) + simple plural selector (`one` / `other`) + fallback chain (`en -> vi -> key`).

### 2.2 AI Prompt Selection & Structured Output Contract (`src/services/prompts/` or modular builder in `api.ts`)
- Capture `const lang = getEffectiveAppLanguage(explicitLang)` **at the start of every AI function** (`sendAiChatMessage`, `analyzeText`, `translateInstantFirstPass`, `analyzeBackgroundSecondPass`, `translateConversationTurn`, `explainWordInContext`, `analyzeChunks`, `generateFullDialogueScenario`, `generateDialogueTurn`, `suggestTerms`, `classifyTopicForContent`, `generateQuests`).
- **Strict In-Flight Consistency:** Pass captured `lang` explicitly into Pass 2 (`analyzeBackgroundSecondPass`, Reasoning Pass 2) so mid-flight UI switches never split Pass 1 / Pass 2 languages.
- **Explicit Field Separation (Option A):**
  - **UI/Explanation fields (`content`, `explanation`, `natural_note`, `general_meaning`, `vi` gloss slot when newly generated in `en`, `user_role_name`/`partner_role_name`):** authored in `lang` (`vi` or `en`).
  - **Bilingual dual-field schemas (`translation_vi` + `translation_en`, `vi_in_context` + `en_in_context`, `character_vi` + `character_en`, `opt.vi` + `opt.en`):** require both or require the active `lang` field cleanly without breaking existing TypeScript interfaces or DB columns!
  - **Target Learning Language (`tw`, `tw_traditional`, `sentence_tw`, `translation_tw`, `natural_tw`, `pinyin`, `chunks[].tw`):** ALWAYS Taiwanese Mandarin (`zh-TW` Traditional Chinese + Pinyin w/ tone marks) — **invariant across `vi` and `en`**.
  - **Speech STT (`CHINESE_SPEECH_SYSTEM_INSTRUCTION`):** invariant across `vi` and `en`.
  - **Cache Key Isolation:** Prefix `ai_cache` keys for locale-dependent endpoints (like `explainWordInContext`, `analyzeChunks`, `classifyTopic`) with `lang` (`vi:` vs `en:`)!
  - **`aiChatUi.ts` Parser Fix:** Expand `resolvePhraseRole()` to check both Vietnamese AND English structural keywords when `phrase_role` is omitted.

### 2.3 Persistence, Zero Mutation & Backup/Restore Compatibility
- **No SQLite Schema Migration (`user_version` stays `3`):** Store `'app_language'` in existing `app_settings(key, value)`.
- **Backup/Restore (`backupService.ts`):**
  - Add `'app_language'` to `APP_SETTINGS_ALLOWLIST`.
  - Validate in `isValidRestorableSetting`: `key === 'app_language' -> value === 'vi' || value === 'en'`.
  - Keep `BACKUP_FORMAT_VERSION = 1` and `SUPPORTED_BACKUP_SCHEMA_VERSIONS = [3]`; older backups missing `'app_language'` restore seamlessly without touching existing `'app_language'` (or fallback `'vi'`).
  - Re-hydrate `useLocaleStore` inside `restoreDatabase()` post-restore callback (alongside `useFieldStore` & `syncAllSmartNotifications()`).
- **Strict Non-Mutation Guarantee:** Toggling `'app_language'` updates ONLY `app_settings('app_language')`, `useLocaleStore`, notification schedules, and React UI — **zero `UPDATE`/`DELETE` on `vocabulary`, `fsrs_state`, `quest_history`, `conversation_*`, `ai_chat_*`, `user_topics`, or `user_custom_fields`**.
- **Built-in Catalogs vs User Data:** `FIELDS` (`fields.ts`) and built-in `DEFAULT_TOPICS` (`topics.ts`, `is_default = 1`) map their stable `key` (`it`, `work`, `food`, `other`) to localized display labels at render time; user-created custom fields and custom topics render verbatim as entered by the user.

### 2.4 Formatting Policy
- Add locale formatting helpers (`src/utils/formatting.ts`):
  - `formatSessionTime(ts, lang)`: `'Hôm nay HH:MM'` (`vi`) vs `'Today HH:MM'` (`en`); localized `DD/MM` vs `MMM D`.
  - `formatShortDate(ts, lang)`: replace hardcoded `'vi-VN'` in `AiChatScreen.tsx:982` and OS-dependent `.toLocaleString()` in `SpeakPractice.tsx:432` with explicit `lang === 'en' ? 'en-US' : 'vi-VN'`.
  - Numbers & Units: explicit `1 day / N days`, `1 word / N words` plural helper.

### 2.5 Notification Language Policy
- **Recommendation:** Resolve notification text **at scheduling time** (existing architecture) **AND automatically re-run `syncAllSmartNotifications()` whenever `appLanguage` changes** + post-backup-restore.
- **Tradeoff:** Expo local `DATE`/`TIME_INTERVAL` triggers persist static `content.title`/`content.body` in the OS scheduler. Re-syncing queued notifications on language toggle guarantees upcoming `evening_quest`, `streak_saver`, and `morning_phrase` pushes appear in the newly chosen language without requiring background push servers.
- Android quota channel name (`'Hạn mức API Key'` -> `'API Key Quota'` in `en`) updates when `setNotificationChannelAsync` is invoked cleanly.
- If `randomWord.tw_traditional` is embedded in `morning_phrase`, keep `tw_traditional` and `pinyin` in `zh-TW`, localizing only the surrounding frame and falling back to `randomWord.original_term` if `randomWord.vi` is only in another language (or displaying saved gloss untouched).

### 2.6 Staged Implementation Packages (Roadmap Preview — Not Implemented Yet)

1. **Stage B1 — Core i18n Foundation, Store, First-Install/Upgrade Gate, Settings Toggle, Backup & iOS Locales:**
   - Create `src/i18n/` (`types`, `vi`, `en`, `t()`) and `src/store/localeStore.ts`, implement pre-migration `isFreshInstall` check (`preUserVersion === 0 && existingAppTables.length === 0 && !hasSecureStoreKeys` across all 15 app-owned tables, defaulting all ambiguous/partial/corrupt states conservatively to `'vi'`) + synchronous OS locale normalization (`Intl` + RN native fallback; native behavior marked for physical-device verification), hydrate in `App.tsx` before `setIsReady(true)`, add language selector to `ApiKeySettingsModal`, add `'app_language'` to `backupService.ts` allowlist, add shared formatting helpers, add `app.json` `locales` (`vi`, `en`) + `CFBundleAllowMixedLocalizations: true` for iOS Camera/Mic descriptions, and wire `notifications.ts` re-sync.
   - *Escalation triggers:* Stop and escalate to PO if native testing shows OS locale detection requires `expo-localization`, if `expo prebuild` reveals an SDK 57 `locales` conflict, or if any SQLite schema change is required.
2. **Stage B2 — Complete Screen & Component Localization (6 Tabs + 16 Components):**
   - Replace hardcoded Vietnamese UI copy across `ConversationScreen`, `AiChatScreen`, `HomeScreen`, `VocabScreen`, `QuestScreen`, `FieldScreen`, all modals, `FIELDS`/`DEFAULT_TOPICS`/`PHRASES`/`SCENARIOS` metadata, `SpeakPractice`/`similarity.ts`, `DialogueModal` (`en` turn/option rendering), and `analyticsRepo.ts`/`repository.ts`.
3. **Stage B3 — Prompt Localization, In-Flight Snapshot, `ai_cache` Isolation & `aiChatUi` Fix:**
   - Pass explicit `appLanguage` through all 15 `api.ts` workflows & `conversationContext.ts`, dual-language `resolvePhraseRole()`, isolate `ai_cache` keys by locale, verify `zh-TW` invariant and legacy `vocabulary` quiz safety (`en_to_tw`, `tw_to_vi`, `reorder`, `fill_blank`, `listen_*`).
4. **Stage B4 — Automated Regression Suite, Build & Device Verification:**
   - Run all tests in `BILINGUAL_TEST_PLAN.md`, iOS + Android narrow-screen layout check (comparing Vietnamese vs English text wrapping across tabs, filter pills, and cards).
