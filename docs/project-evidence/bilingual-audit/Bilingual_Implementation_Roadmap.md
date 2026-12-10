# DaiDai 2.0 — Bilingual Implementation Roadmap *(Planned — Awaiting B1 Authorization)*

> **Status:** **Stage B1 IMPLEMENTED & UNIT/STATIC VERIFIED** (`feature/bilingual-b1-foundation` @ `44bc782`); **B2–B4 remain PLANNED / DEFERRED** awaiting PO authorization.

1. **Stage B1 — Localization Foundation, Persistence, Settings & iOS Locales *(Foundation Implemented; Settings UI & iOS `app.json` Locales Deferred to B2)*:**
   - Implemented `src/i18n/{types,locale}.ts`, `src/store/localeStore.ts`, isolated Option D startup hydration (`src/utils/appBootstrap.ts` + `App.tsx`), `backupService.ts` `app_language` allowlist + concurrent awaited post-restore sync & user-visible fallback status (`src/utils/backupRestoreFlow.ts`, `AnalyticsBackupModal.tsx`, `QuestScreen.tsx`), and `tests/bilingual_b1_foundation_test.mjs` (`7/7` PASS + full `npm test` + `tsc` + `expo-doctor` `21/21`).
   - *Deferred to B2:* Visible Settings toggle (`ApiKeySettingsModal`), `app.json` `locales` (`vi`, `en`), and formatting helpers.
2. **Stage B2 — Complete UI and Content-Catalog Localization:**
   - Migrate all 6 tabs, 16 components, `FIELDS`, `DEFAULT_TOPICS`, `PHRASES`, `SCENARIOS` / `DialogueModal` (`.en` + `.vi` quality review), `SpeakPractice`/`similarity.ts`, and `analyticsRepo`/`repository` UI strings.
   - *Gate:* Zero unintended Vietnamese in `en` mode or English in `vi` mode; PO UI walkthrough across both locales.
3. **Stage B3 — AI Prompts, Output Contracts, Cache & Concurrency:**
   - Wire `appLanguage` across all 15 `callGemini` workflows (`api.ts`, `conversationContext.ts`), fix `resolvePhraseRole()` (`aiChatUi.ts`) for English, isolate `ai_cache` keys by locale, and enforce invocation-time locale snapshots across multi-step/Pass 1 -> Pass 2 flows.
   - *Gate:* `BL-05`–`BL-07` mocked tests for both `vi` and `en` + `zh-TW` invariant verification.
4. **Stage B4 — Bilingual Regression, Native Builds & PO Device Verification:**
   - Run full `npm test` + bilingual suite, build Android APK & iOS IPA, verify `InfoPlist.strings` and physical-device switching / UI wrapping / cold restart / backup restore.
