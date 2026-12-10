# DaiDai 2.0 — Package B2 Final Hardening Report

- **Hardening Code Branch & Commit SHA:** `fix/bilingual-b2-final-hardening` @ [`3969932ba18c9badd497e24bd10942c8ce3bcc3e`](https://github.com/Mincow271104/Daidai/commit/3969932ba18c9badd497e24bd10942c8ce3bcc3e)
- **Base B2 Code Commit:** `feature/bilingual-b2-ui-localization` @ [`776a16781daa5bd7b4438cab441d243e0fffcde1`](https://github.com/Mincow271104/Daidai/commit/776a16781daa5bd7b4438cab441d243e0fffcde1)
- **Status:** **IMPLEMENTED & AUTOMATED-VERIFIED** *(B3 AI prompt/cache localization and B4 native IPA/APK builds & physical-device QA remain deferred).*

---

## 1. Hardening Scope Summary

This hardening pass resolves three targeted correctness and configuration gaps discovered after the initial B2 implementation without altering database schema (`PRAGMA user_version = 3`), AI prompts/schemas (B3), or native builds (B4):

1. **H1 — Truthful Notification Synchronization Result & Non-Stale Alert Language:**
   - **Root Problem:** `syncAllSmartNotifications()` caught per-type errors internally and resolved `Promise<void>`, preventing `selectAppLanguageWithSync()` from detecting partial/total scheduling or cancellation failures. Additionally, `ApiKeySettingsModal.handleSelectLanguage()` read `t('settings.langNotifWarnTitle')` from the pre-switch render closure, risking stale-language alerts if notification sync failed.
   - **Fix (`src/services/notifications.ts`):** Added `SmartNotificationType`, `SmartNotificationSyncResult`, `sanitizeSyncError()`, `cancelNotificationsByTypeStrict()`, `scheduleEveningQuestStrict()`, `scheduleStreakSaverAlertStrict()`, `scheduleMorningPhraseStrict()`, and `syncAllSmartNotificationsDetailed()` returning `{ ok, failedTypes, errors }`. Preserved `syncAllSmartNotifications(): Promise<void>` and all existing `schedule*` / `cancel*` signatures for backward compatibility. Permission is never re-requested, no test notification is sent, and unrelated notifications remain untouched.
   - **Fix (`src/utils/localeSettingsFlow.ts` & `src/components/ApiKeySettingsModal.tsx`):** Updated `selectAppLanguageWithSync()` to inspect `{ ok: false, failedTypes }` from `syncAllSmartNotificationsDetailed()` without rolling back the persisted `app_language`, and added `getLanguageChangeAlert(res)` using `translate(res.appLanguage, ...)` so warning/error alerts always render in the effective newly selected language rather than a stale closure.

2. **H2 — Expo SDK 57 iOS Localization Config (`CFBundleAllowMixedLocalizations`):**
   - **Schema & Plugin Verification:** Confirmed via `node_modules/@expo/config-plugins/build/ios/Locales.js:105` and Expo SDK 57 config plugins that `expo.locales` generates `InfoPlist.strings` and relies on `ios.infoPlist.CFBundleAllowMixedLocalizations: true`.
   - **Fix (`app.json`):** Added `"CFBundleAllowMixedLocalizations": true` inside `expo.ios.infoPlist` while preserving fallback `NSMicrophoneUsageDescription`, `NSCameraUsageDescription`, and `expo.locales.vi`/`en`. Verified with `npx expo config --type public` and `npx expo-doctor` (`21/21`).

3. **H3 — Timestamp Zero Contract Audit & Fix:**
   - **Audit Result:** Audited `src/database/schema.ts`, `src/database/migrations.ts`, `src/database/repository.ts`, and callers (`SpeakPractice.tsx:446`, `AiChatScreen.tsx:987`, `ConversationScreen.tsx:1043`). Confirmed `created_at` and `updated_at` are `INTEGER NOT NULL` populated with `Date.now()` and never use `0` as a sentinel.
   - **Fix (`src/i18n/format.ts`):** Replaced `isValidTimestamp` (`> 0`) with `toValidDate(timestamp)` (`typeof timestamp === 'number' && Number.isFinite(timestamp)` and `!Number.isNaN(date.getTime())`), accepting Unix timestamp `0` as valid while safely returning `'—'` for `null`, `undefined`, `NaN`, `Infinity`, `-Infinity`, and out-of-range dates.

---

## 2. Files Modified / Added

- `app.json` — Added `ios.infoPlist.CFBundleAllowMixedLocalizations: true`.
- `src/services/notifications.ts` — Added `syncAllSmartNotificationsDetailed()` and strict per-type helpers while keeping existing exports intact.
- `src/utils/localeSettingsFlow.ts` — Added `getLanguageChangeAlert(res)` and wired `syncAllSmartNotificationsDetailed` error reporting without language rollback.
- `src/components/ApiKeySettingsModal.tsx` — Switched `handleSelectLanguage()` to `syncAllSmartNotificationsDetailed` and `getLanguageChangeAlert(res)`.
- `src/i18n/format.ts` — Replaced `> 0` timestamp guard with `toValidDate()` accepting `0`.
- `tests/sit/helpers.mjs` — Exposed singleton `mockState.notificationsApi` for deterministic fault-injection testing of `expo-notifications`.
- `tests/bilingual_b2_final_hardening_test.mjs` *(new)* — Added `H1.1`, `H1.2`, `H1.3`, `H2`, and `H3` tests exercising the real `syncAllSmartNotificationsDetailed` implementation.
- `tests/bilingual_b2_ui_test.mjs` — Updated `BL-06` to assert `formatDateTime(0, 'en') !== '—'` alongside `undefined` and `Infinity`.
- `tests/run_all_tests.mjs` — Registered `tests/bilingual_b2_final_hardening_test.mjs`.
