# DaiDai 2.0 — Package B1 Implementation Report

- **Code Branch & Commit SHA:** `feature/bilingual-b1-foundation` @ [`44bc782e4cbc5b445f7a73194e3c194d2bae5b9c`](https://github.com/Mincow271104/Daidai/commit/44bc782e4cbc5b445f7a73194e3c194d2bae5b9c) *(final B1 restore-locale hardening over [`7cf45c712c3ef3e9fece41f033b3865c596bb2ac`](https://github.com/Mincow271104/Daidai/commit/7cf45c712c3ef3e9fece41f033b3865c596bb2ac) and [`eafa5bb28e7ea6d4e0ec56338edbba28f69908cb`](https://github.com/Mincow271104/Daidai/commit/eafa5bb28e7ea6d4e0ec56338edbba28f69908cb))*
- **Base Code Baseline:** `fix/gemini-model-fallback` @ [`b8b2c6cba5d9619d24b35122bb2bc4ad6f619a1a`](https://github.com/Mincow271104/Daidai/commit/b8b2c6cba5d9619d24b35122bb2bc4ad6f619a1a)
- **Status:** **IMPLEMENTED & UNIT/STATIC VERIFIED** *(UI translation, Settings toggle, AI prompt localization, and device verification remain deferred to B2–B4).*

---

## 1. Context & B1 Objectives

Package B1 establishes the foundational App Language state, startup hydration gate, persistence, and backup/restore compatibility for Vietnamese (`vi`) and English (`en`) under the Product Owner's **Option D** decision:

```text
if a valid persisted app_language exists ("vi" or "en"):
    use that persisted value
else:
    use "vi"
```

OS/device locale is **never** used to select or override `app_language`, and no first-install database/SecureStore heuristics are used.

---

## 2. Implemented Architecture & Data Flow

1. **B1.1 — Locale Types & Single Central Resolver (`src/i18n/types.ts`, `src/i18n/locale.ts`):**
   - Defines `AppLanguage = 'vi' | 'en'`, `APP_LANGUAGE_SETTING_KEY = 'app_language'`, `DEFAULT_APP_LANGUAGE = 'vi'`, `SUPPORTED_APP_LANGUAGES = ['vi', 'en']`.
   - `isSupportedAppLanguage(value)` accepts only exact `'vi'` or `'en'` strings; `resolveAppLanguage(value)` resolves any missing, invalid, malformed, or non-string value to `'vi'`.
   - Zero external i18n dependencies added.
2. **B1.2 — Central Locale Store (`src/store/localeStore.ts`):**
   - Exports `useLocaleStore` (Zustand) and synchronous `getAppLanguage()` helper for non-React services.
   - Initial state: `{ appLanguage: 'vi', hydrated: false, persisted: false, error: null }`.
   - `hydrate({ force })`: deduplicates concurrent startup reads via `inFlightHydrate`, coordinates with concurrent `setAppLanguage()` calls via `mutationEpoch`, reads `getSetting('app_language')`, resolves safely to `'vi'` on missing/invalid/read failure without falsely claiming `persisted: true`, and always marks `hydrated: true`.
   - `setAppLanguage(next)`: validates `isSupportedAppLanguage(next)` at runtime boundary, skips redundant writes when already persisted to `next`, writes `setSetting('app_language', next)` before updating runtime state, and surfaces `{ ok: false, persisted: false, error }` if SQLite write fails.
   - `markDbInitFailure(err?)`: settles the store to safe in-memory `'vi'` with `hydrated: true`, `persisted: false`, and an explicit error string when SQLite initialization fails.
3. **B1.3 — Isolated Startup Hydration & No-Language-Flash Gate (`src/utils/appBootstrap.ts`, `App.tsx`):**
   - `runAppBootstrap()` isolates `initDatabase()` and `useLocaleStore.getState().hydrate()` from unrelated startup steps (`ensureGeminiKeysInitialized`, `useFieldStore.getState().load()`, notification permission/sync, and initial notification handling).
   - If `initDatabase()` fails, `markDbInitFailure(err)` settles the locale store without hanging or falsely claiming persistence; `onReady()` (`setIsReady(true)`) fires in `finally` only after locale hydration settles.
   - While `!isReady`, `App.tsx` renders only `<ActivityIndicator />` — preventing any Vietnamese-to-English flash and avoiding duplicate readiness flags.
4. **B1.4 — Backup/Export/Restore Compatibility & Async Post-Restore Sync (`src/services/backupService.ts`, `src/utils/backupRestoreFlow.ts`, `src/components/AnalyticsBackupModal.tsx`, `src/screens/QuestScreen.tsx`):**
   - Added `APP_LANGUAGE_SETTING_KEY` (`'app_language'`) to `APP_SETTINGS_ALLOWLIST`.
   - `isValidRestorableSetting()` (exported for direct verification) delegates `'app_language'` validation to `isSupportedAppLanguage(value)`.
   - Existing `backupService.ts` restore loop preserves local `app_language` when omitted by legacy backups, ignores invalid values even on valid-checksummed payloads, restores valid `'vi' | 'en'`, never touches learning tables (`vocabulary`, `fsrs_state`, etc.), and never exports SecureStore credentials.
   - `AnalyticsBackupModalProps.onBackupRestored` supports `void | PostRestoreLocaleResult | Promise<void | PostRestoreLocaleResult>`, and `runBackupRestoreWithSync()` awaits both `loadData()` and `onBackupRestored()` before passing `PostRestoreLocaleResult` to `onSuccess`.
   - `QuestScreen.tsx` `onBackupRestored` returns `runQuestPostRestoreSync()`, which starts `loadVocabulary()`, `loadStats()`, `refreshCounts()`, `loadFieldStore()`, and `forceHydrateLocale()` concurrently in one `Promise.allSettled()` phase, awaits all of them (while keeping `syncNotifications()` best-effort), and returns `{ localeSynced, localeError, effectiveAppLanguage }`.
   - `AnalyticsBackupModal.tsx` uses `formatBackupRestoreAlert(summary, localeResult)` so successful locale sync displays the ordinary `"Khôi phục thành công"` alert while failed locale sync displays a single coherent partial-success warning stating the actual effective fallback language (`Tiếng Việt` or `English`) and restore summary without exposing raw SQLite errors or stack traces.

---

## 3. Changed Files

- **Application Source:** `src/i18n/types.ts` *(new)*, `src/i18n/locale.ts` *(new)*, `src/store/localeStore.ts` *(new)*, `src/utils/appBootstrap.ts` *(new)*, `src/utils/backupRestoreFlow.ts` *(new)*, `App.tsx`, `src/services/backupService.ts`, `src/components/AnalyticsBackupModal.tsx`, `src/screens/QuestScreen.tsx`.
- **Tests:** `tests/bilingual_b1_foundation_test.mjs` *(new)*, `tests/sit/helpers.mjs`, `tests/run_all_tests.mjs`.

---

## 4. What B1 Does NOT Deliver & Limitations

- No visible Settings UI language toggle, translated UI screens/tabs/alerts, iOS `app.json` `locales` permission strings (`B2`), or AI prompt/cache localization (`B3`).
- Physical-device / simulator runtime execution was not performed in B1 (`B4`).
