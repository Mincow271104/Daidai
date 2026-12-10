# DaiDai 2.0 — Bilingual Implementation Roadmap *(Planned — Awaiting B1 Authorization)*

> **Status:** **Stages B1, B2 & B2 Final Hardening IMPLEMENTED & AUTOMATED-VERIFIED** (`fix/bilingual-b2-final-hardening` @ `3969932` over `776a167`); **B3–B4 remain PLANNED / DEFERRED** awaiting PO authorization.

1. **Stage B1 — Localization Foundation, Persistence, Settings & iOS Locales *(Foundation Implemented; Settings UI & iOS `app.json` Locales Delivered in B2)*:**
   - Implemented `src/i18n/{types,locale}.ts`, `src/store/localeStore.ts`, isolated Option D startup hydration (`src/utils/appBootstrap.ts` + `App.tsx`), `backupService.ts` `app_language` allowlist + concurrent awaited post-restore sync & user-visible fallback status (`src/utils/backupRestoreFlow.ts`, `AnalyticsBackupModal.tsx`, `QuestScreen.tsx`), and `tests/bilingual_b1_foundation_test.mjs` (`7/7` PASS).
2. **Stage B2 — Complete UI and Content-Catalog Localization *(Implemented & Automated-Verified @ `776a167`)*:**
   - Implemented typed `vi`/`en` dictionaries (`src/i18n/{vi,en,index,runtime,format}.ts`), App Language selector (`ApiKeySettingsModal.tsx` + `localeSettingsFlow.ts`), all 6 tabs, 6 screens, 16 components, static catalogs (`fields.ts`, `topics.ts`, `phrases.ts`, `scenarios.ts`), UI services/notifications (`notifications.ts`, `quotaTracker.ts`, `backupService.ts`, `network.ts`, `useRecorder.ts`, `analyticsRepo.ts`, `similarity.ts`, `dialogueSummary.ts`), iOS `app.json` `locales`, and `tests/bilingual_b2_ui_test.mjs` (`9/9` PASS + full `npm test` + Python GPU suites + `tsc` + `expo-doctor` `21/21`).
   - *Deferred to B4:* Physical-device walkthrough & narrow-screen visual layout QA.
3. **Stage B3 — AI Prompts, Output Contracts, Cache & Concurrency:**
   - Wire `appLanguage` across all 15 `callGemini` workflows (`api.ts`, `conversationContext.ts`), fix `resolvePhraseRole()` (`aiChatUi.ts`) for English, isolate `ai_cache` keys by locale, and enforce invocation-time locale snapshots across multi-step/Pass 1 -> Pass 2 flows.
   - *Gate:* `BL-05`–`BL-07` mocked tests for both `vi` and `en` + `zh-TW` invariant verification.
4. **Stage B4 — Bilingual Regression, Native Builds & PO Device Verification:**
   - Run full `npm test` + bilingual suite, build Android APK & iOS IPA, verify `InfoPlist.strings` and physical-device switching / UI wrapping / cold restart / backup restore.
