# DaiDai 2.0 — Bilingual Implementation Roadmap *(Planned — Awaiting B1 Authorization)*

> **Status:** **PROPOSED / PLANNED** — Option D architecture approved; B1–B4 implementation NOT yet authorized.

1. **Stage B1 — Localization Foundation, Persistence, Settings & iOS Locales:**
   - Implement `src/i18n/`, `src/store/localeStore.ts`, Option D saved-preference/`'vi'`-fallback hydration in `App.tsx` (no OS locale detection), Settings toggle (`ApiKeySettingsModal`), `backupService.ts` allowlist, formatting helpers, and `app.json` `locales` (`vi`, `en`).
   - *Gate:* Option D & backup tests (`BL-01`–`BL-04`, `BL-08`–`BL-09`) + `tsc` + `expo-doctor` + PO approval.
2. **Stage B2 — Complete UI and Content-Catalog Localization:**
   - Migrate all 6 tabs, 16 components, `FIELDS`, `DEFAULT_TOPICS`, `PHRASES`, `SCENARIOS` / `DialogueModal` (`.en` + `.vi` quality review), `SpeakPractice`/`similarity.ts`, and `analyticsRepo`/`repository` UI strings.
   - *Gate:* Zero unintended Vietnamese in `en` mode or English in `vi` mode; PO UI walkthrough across both locales.
3. **Stage B3 — AI Prompts, Output Contracts, Cache & Concurrency:**
   - Wire `appLanguage` across all 15 `callGemini` workflows (`api.ts`, `conversationContext.ts`), fix `resolvePhraseRole()` (`aiChatUi.ts`) for English, isolate `ai_cache` keys by locale, and enforce invocation-time locale snapshots across multi-step/Pass 1 -> Pass 2 flows.
   - *Gate:* `BL-05`–`BL-07` mocked tests for both `vi` and `en` + `zh-TW` invariant verification.
4. **Stage B4 — Bilingual Regression, Native Builds & PO Device Verification:**
   - Run full `npm test` + bilingual suite, build Android APK & iOS IPA, verify `InfoPlist.strings` and physical-device switching / UI wrapping / cold restart / backup restore.
