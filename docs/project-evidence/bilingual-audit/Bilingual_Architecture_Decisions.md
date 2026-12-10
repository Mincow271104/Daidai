# DaiDai 2.0 — Bilingual Architecture Decisions *(Option D Approved — Implementation Pending)*

> **Status:** **Option D + Option A Approved; B1 Foundation Implemented** (`feature/bilingual-b1-foundation` @ `eafa5bb`); **B2–B4 Pending PO Authorization**.

| Decision ID | Topic | Approved / Planned Decision | Rationale & Trade-Off |
|---|---|---|---|
| **BL-DEC-01** | UI i18n Strategy | In-house typed TS dictionaries (`src/i18n/{types,vi,en,index}.ts`) + `src/store/localeStore.ts` *(planned)* | Zero new dependencies; compile-time key parity via `npx tsc --noEmit`; synchronous access for React UI and non-React services. |
| **BL-DEC-02** | App Language & AI Sync (**Option A**) | `AppLanguage = 'vi' | 'en'` controls UI copy and DaiDai-authored AI instructions/explanations | Keeps UI and AI explanations synchronized while leaving Learning Language (`zh-TW`) and persisted learning data independent and untouched. |
| **BL-DEC-03** | First-Install & Default Rule (**Option D**) | `if valid persisted app_language ('vi'\|'en') exists -> use it; else -> 'vi'` | **OS-locale auto-detection is excluded.** Eliminates false-positive risk on legacy/partial/corrupt/recreated DBs. Trade-off: new English-OS users start in `'vi'` and switch once in Settings (or onboarding if added later). |
| **BL-DEC-04** | Persistence & Backup | `app_settings('app_language')` (`user_version = 3` unchanged) + `APP_SETTINGS_ALLOWLIST` in `backupService.ts` *(planned)* | No SQLite migration needed; old backups omitting `app_language` preserve local preference; invalid values are rejected safely. |
| **BL-DEC-05** | iOS Permission Localization | `expo.locales` (`./locales/{vi,en}.json`) + `CFBundleAllowMixedLocalizations: true` in `app.json` *(planned)* | Verified in `@expo/config-types@57` & `@expo/config-plugins/build/ios/Locales.js`; Android permissions remain OS-controlled. |
