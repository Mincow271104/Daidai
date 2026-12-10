# DaiDai 2.0 — Bilingual Implementation Roadmap *(Proposed / Planned)*

> **Status:** **PROPOSED / PLANNED** — no implementation authorized until PO approves Phase 2 plan.

1. **Stage B1 — Localization Foundation, Persistence, Settings & iOS Locales:**
   - Implement `src/i18n/`, `src/store/localeStore.ts`, pre-migration fresh-install vs upgrade gate, `App.tsx` no-flash hydration, Settings toggle (`ApiKeySettingsModal`), `backupService.ts` allowlist, formatting helpers, and `app.json` `locales` (`vi`, `en`).
   - *Gate:* `BL-01`–`BL-04`, `BL-08`–`BL-09` mocked unit tests + `tsc` + `expo-doctor` + PO approval.
2. **Stage B2 — Complete UI & Content-Catalog Localization:**
   - Migrate all 6 tabs, 16 components, `FIELDS`, `DEFAULT_TOPICS`, `PHRASES`, `SCENARIOS` / `DialogueModal` (`.en` + `.vi` quality review), `SpeakPractice`/`similarity.ts`, and `analyticsRepo`/`repository` UI strings.
   - *Gate:* Zero unintended Vietnamese in `en` mode or English in `vi` mode; PO UI walkthrough across both locales.
3. **Stage B3 — AI Prompts, Output Contracts, Cache & Concurrency:**
   - Wire `appLanguage` across all 15 `callGemini` workflows (`api.ts`, `conversationContext.ts`), fix `resolvePhraseRole()` (`aiChatUi.ts`) for English, isolate `ai_cache` keys by locale, and enforce invocation-time locale snapshots across Pass 1 -> Pass 2.
   - *Gate:* `BL-05`–`BL-07` mocked tests for both `vi` and `en` + `zh-TW` invariant verification.
4. **Stage B4 — Bilingual Regression, Native Builds & PO Device Verification:**
   - Run full `npm test` + bilingual suite, build Android APK & iOS IPA, verify `InfoPlist.strings` and physical-device OS locale detection / UI wrapping / cold restart / backup restore.
