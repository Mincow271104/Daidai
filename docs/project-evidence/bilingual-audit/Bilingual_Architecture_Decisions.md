# DaiDai 2.0 — Bilingual Architecture Decisions *(Proposed / Planned)*

> **Status:** **PROPOSED / PLANNED** — pending explicit PO authorization before Stage B1 implementation.

| Decision ID | Topic | Proposed Decision | Rationale & Evidence |
|---|---|---|---|
| **BL-DEC-01** | UI i18n Strategy | In-house typed TS dictionaries (`src/i18n/{types,vi,en,index}.ts`) + `src/store/localeStore.ts` | Zero new dependencies; compile-time key parity via `npx tsc --noEmit`; synchronous access for both React UI and non-React services (`api.ts`, `notifications.ts`, `backupService.ts`). |
| **BL-DEC-02** | Option A Synchronization | `AppLanguage = 'vi' | 'en'` controls UI copy and DaiDai-authored AI instructions/explanations | Keeps UI and AI explanations coherent while leaving Learning Language (`zh-TW`) and persisted learning data independent and untouched. |
| **BL-DEC-03** | Install vs. Upgrade Discriminator | Pre-migration SQLite check: `preUserVersion === 0 && !hadAppSettingsTable` (`migrations.ts`) | Avoids fragile learning-data row counts or `onboarding_done` heuristics; preserves `'vi'` for all upgraded users (`user_version >= 1` or existing `app_settings`). |
| **BL-DEC-04** | OS Locale Detection (New Installs) | Synchronous `Intl.DateTimeFormat().resolvedOptions().locale` + RN `SettingsManager`/`I18nManager` fallback | Zero new dependencies on `Expo 57.0.34` / `RN 0.86.3` / Hermes; requires physical-device verification in B1/B4 (escalate for `expo-localization` only if needed). |
| **BL-DEC-05** | Persistence & Backup | `app_settings('app_language')` (`user_version = 3` unchanged) + `APP_SETTINGS_ALLOWLIST` in `backupService.ts` | No SQLite migration needed; old backups missing `app_language` preserve local setting; invalid values are rejected safely. |
| **BL-DEC-06** | iOS Permission Localization | `expo.locales` (`./locales/{vi,en}.json`) + `CFBundleAllowMixedLocalizations: true` in `app.json` | Verified in `@expo/config-types@57` (`ExpoConfig.d.ts:179`) & `@expo/config-plugins/build/ios/Locales.js`; Android permissions remain OS-controlled. |
