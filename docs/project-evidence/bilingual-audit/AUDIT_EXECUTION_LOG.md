# DaiDai 2.0 — Phase 1 Bilingual Audit Execution Log

Factual record of all repository inspections, AST/regex scans, baseline verifications, and uninspected areas during Phase 1 (`2026-12-10`). **Zero source code edits, zero prompt edits, zero schema edits, and zero live Gemini calls were performed.**

---

## 1. Baseline & Safety Commands

| Check | Exact Command | Observed Output Summary |
|---|---|---|
| Branch & HEAD check | `git branch --show-current; git rev-parse HEAD; git rev-parse origin/fix/gemini-model-fallback; git rev-parse origin/docs/gemini-model-audit-evidence; git status --short` | Code branch `fix/gemini-model-fallback` @ `b8b2c6cba5d9619d24b35122bb2bc4ad6f619a1a`; Evidence base `docs/gemini-model-audit-evidence` @ `72046d6d0367f97d74f95af578b47ff79793c96c`; untracked `FINAL_PROJECT_PROPOSAL.md` preserved cleanly |
| Full file enumeration | `Get-ChildItem -Recurse -File -Exclude node_modules,.git,ios,android` | Enumerated `App.tsx`, `app.json`, 6 screens, 16 components, 5 constants, 6 database modules, 16 services, 4 stores, 10 utils, 1 hook, `server/gpu_server.py`, `cloudflare-worker/src/index.ts`, `scripts/run-ai-eval.ts`, `eval/taiwan_cases.json`, and all `tests/` |
| Evidence branch setup | `git checkout -b docs/bilingual-readiness-audit origin/docs/gemini-model-audit-evidence` | Created clean documentation-only branch `docs/bilingual-readiness-audit` without touching `fix/gemini-model-fallback` |

---

## 2. Static Source Inspection Commands Run

1. **UI AST Export, Modal, Alert & String Count Scan** (`typescript` Compiler API across `App.tsx`, `src/screens/*.tsx`, `src/components/*.tsx`, `src/constants/*.ts`):
   - Verified 23 React UI files and 5 constant modules (`viStrings` vs `enStrings`, exported symbols, `Alert.alert` call counts, child modals).
   - Confirmed exact line references across all 6 screens and 16 components (`ConversationScreen`, `AiChatScreen`, `HomeScreen`, `VocabScreen`, `QuestScreen`, `FieldScreen`, `ApiKeySettingsModal`, `AnalyticsBackupModal`, `DialogueModal`, `QuestCard`, `ConfirmCard`, `WordContextModal`, `FlashCard`, `SpeakPractice`, `NativeFeedbackModal`, `TopicPickerModal`, `MoveTopicModal`, `FieldPickerModal`, `OfflineNotice`, `VoiceButton`, `ClickableSentence`, `Mascot`).
2. **Services, Database, Store, Utils, Hooks Scan** (`typescript` Compiler API across all 37 `.ts` modules in `src/services/`, `src/database/`, `src/store/`, `src/utils/`, `src/hooks/`):
   - Discovered non-UI Vietnamese dependencies in `api.ts` (`338` Vietnamese strings), `offlineQuiz.ts` (`45`), `aiChatUi.ts` (`20`), `similarity.ts` (`19`), `backupService.ts` (`13`), `notifications.ts` (`10`), `conversationContext.ts` (`10`), `repository.ts` (`6`), `dialogueSummary.ts` (`5`), `quotaTracker.ts`, `network.ts` (`2`), `useRecorder.ts` (`2`), and `analyticsRepo.ts` (`1`).
3. **`api.ts` Prompt & `callGemini` Tracer** (`node` script inspecting all exported functions, schemas, and `callGemini` call sites):
   - Located and mapped all `15` `callGemini` invocations across `transcribeSpeech`, `analyzeText`, `processAudio`, `analyzeChunks`, `explainWordInContext`, `classifyTopicForContent`, `sendAiChatMessage` (Flash + Pass 1 + Pass 2), `translateInstantFirstPass`, `analyzeBackgroundSecondPass`, `translateConversationTurn` (STT + Turn), `generateFullDialogueScenario`, `generateDialogueTurn`, `generateQuests`, and `suggestTerms`.
4. **Targeted Direct File Reads (`read_file`):**
   - Read `fields.ts`, `topics.ts`, `phrases.ts`, `offlinePhrases.ts` (`L1-45`), `scenarios.ts` (`L1-100`), `types/index.ts` (`L1-100`), `cloudflare-worker/src/index.ts` (`L1-100`), `server/gpu_server.py` (`L1-100` + targeted regex), `database/schema.ts`, `database/migrations.ts` (`L1-100`), `services/backupService.ts` (`L1-120`), `services/notifications.ts`, `screens/ConversationScreen.tsx` (`L40-100`), `services/api.ts` (key slices), and `DialogueModal.tsx` (`.vi`/`.en` regex) + `scripts/run-ai-eval.ts` + `package.json`.
5. **Formatting & Hardcoded Pool Grep Checks (`Select-String`):**
   - Located all `toLocaleDateString` / `toLocaleTimeString` / `toLocaleString` / `Intl.DateTimeFormat` calls across `src/`.
   - Confirmed `0` duplicate `gemini-` model pools outside `src/services/api.ts`.

---

## 3. Automated Test Baseline Referenced (From Unmodified `b8b2c6c`)

Prior to creating `docs/bilingual-readiness-audit` (with zero code edits afterward on `b8b2c6cba5d9619d24b35122bb2bc4ad6f619a1a`):
- `npm test` (Package 2 `8/8`, Package 3 `7/7`, Package 4 `4/4`, Package 5 `4/4`, Stage E SIT `9/9`, UX-P1 `3/3`, Gemini Fallback `7/7`): **ALL PASS (`42/42`)**
- `npx tsc --noEmit`: exit `0`
- `npx expo-doctor`: `21/21 checks passed`
- `npx expo config --type public`: exit `0`
- `npx expo install --check`: `Dependencies are up to date`

---

## 4. Explicitly Uninspected / Out-of-Scope Areas

- **Historical prebaked scenarios beyond `SCENARIOS` lines 1–100:** `scenarios.ts` (`562` lines) was sampled (`L1-100`) plus summarized via AST string counts (`169` vi / `75` en); remaining individual prebaked turns (`L101-562`) should be checked line-by-line during Stage B2 authoring to verify which scenarios still lack `character_en` / `en` / `explanation_en`.
- **Same for `offlinePhrases.ts` (`L46-535`):** Interface enforces `vi` and `en` on every `OfflinePhrase` entry (`535` lines); TypeScript compilation already guarantees presence of `en` on all items, though English phrasing polish should be reviewed in Stage B2.
- **Native Build & Physical-Device Runtime UI:** Not executed in Phase 1 per read-only audit rules (`NOT TESTED`).
## 5. Phase 2 Preflight Verification Commands (`2026-12-10`)

- **Baseline & Safety Check:** Verified `fix/gemini-model-fallback` @ `b8b2c6cba5d9619d24b35122bb2bc4ad6f619a1a`, `docs/bilingual-readiness-audit` @ `69eb8037e01f778ee4ff4844ce026efa9385b445`, and untracked `FINAL_PROJECT_PROPOSAL.md` preserved untouched.
- **Startup, Migrations & Backup Inspection:** Read `App.tsx` (`L1-105`), `src/database/migrations.ts` (`L215-381`), and `src/services/backupService.ts` (`L640-690`), plus `Select-String` across `src/` for `onboarding_done`, `SplashScreen`, `app_settings`. Confirmed `PRAGMA user_version === 0 && !hadAppSettingsTable` as the deterministic fresh-install discriminator without relying on learning-data row counts.
- **Stack & Expo SDK Inspection:** Verified `expo@57.0.34` (`node_modules/expo/package.json`), `react-native@0.86.3` (`node_modules/react-native/package.json`), `node_modules/@expo/config-types/build/ExpoConfig.d.ts:179-183` (`locales?: ...`), and `node_modules/@expo/config-plugins/build/ios/Locales.js` (`withLocales`, `setLocalesAsync`).
- **Official Documentation Web Search:** Queried `docs.expo.dev/guides/localization` (`locales` + `CFBundleAllowMixedLocalizations` + `InfoPlist.strings`) and Hermes ECMA-402 `Intl.DateTimeFormat().resolvedOptions().locale` behavior; native iOS/Android Hermes runtime behavior remains **unverified until physical-device/simulator testing in B1/B4**.

## 6. Final Fresh-Install Detection Verification (`2026-12-10`)

- **SQLite Table & Migration Audit (`src/database/migrations.ts:26-381`, `src/database/schema.ts:7-41`):** Verified all 15 app-owned tables (`14` in `BASELINE_TABLES_SQL` + `pronunciation_attempts` in `migrateV1ToV2`), `PRAGMA user_version` (`0 -> 1 -> 2 -> 3`), and `git log --oneline -n 5 -- src/database/migrations.ts src/database/schema.ts`.
- **Discriminator Audit Outcome:** Rejected `preMigrationUserVersion === 0 && !hadAppSettingsTable` due to false positives on legacy `user_version = 0` DBs without `app_settings`, partial/corrupt DBs, and recreated DBs.

## 7. Option D Architecture Finalization (Documentation-Only Reconciliation)

- **Approved Direction Reconciled:** Updated `FIRST_INSTALL_AND_UPGRADE_DETECTION.md`, `BILINGUAL_ARCHITECTURE_PROPOSAL.md`, `BILINGUAL_TEST_PLAN.md`, `Bilingual_Architecture_Decisions.md`, `Bilingual_Implementation_Roadmap.md`, `Bilingual_Migration_and_Compatibility_Strategy.md`, `OS_LOCALE_DETECTION_VERIFICATION.md` (marked excluded/historical), and `Project_Evidence_Index.md` to reflect **Option D** (`if valid persisted app_language exists -> use it; else -> 'vi'`, with **zero OS-locale auto-detection** and **zero SQLite/SecureStore first-install heuristics**).
- **Authorization Boundary:** Option D architecture is approved; **B1 implementation remains unauthorized** pending explicit PO command.
## 8. Package B1 Implementation & Verification (`feature/bilingual-b1-foundation` @ `44bc782` over `7cf45c7` / `eafa5bb`)

- **Code Implemented:** `src/i18n/types.ts`, `src/i18n/locale.ts`, `src/store/localeStore.ts` (`markDbInitFailure`), `src/utils/appBootstrap.ts` (`runAppBootstrap`), `src/utils/backupRestoreFlow.ts` (`runBackupRestoreWithSync`, `runQuestPostRestoreSync`, `formatBackupRestoreAlert`, `PostRestoreLocaleResult`), `App.tsx` (isolated startup hydration gate), `src/services/backupService.ts` (`app_language` allowlist + `isValidRestorableSetting`), `src/components/AnalyticsBackupModal.tsx` (async-capable `onBackupRestored` + partial-success locale warning presentation), `src/screens/QuestScreen.tsx` (returning `runQuestPostRestoreSync()`), `tests/sit/helpers.mjs`, `tests/bilingual_b1_foundation_test.mjs`, `tests/run_all_tests.mjs`.
- **Verified Commands (Exit 0):** `node --test tests/bilingual_b1_foundation_test.mjs` (`7/7` PASS including F1 result propagation + partial-success warning, F2 concurrent refresh/locale hydration ordering, P1 startup isolation, P2 awaited sync, and valid-checksummed invalid `app_language: 'fr'` backup test), `npm run test:sit:01` (`1/1`), `npm run test:sit:06` (`2/2`), `npm test` (Package 2 `8/8`, Package 3 `7/7`, Package 4 `4/4`, Package 5 `4/4`, Stage E SIT `9/9`, UX-P1 `3/3`, Gemini Fallback `7/7`, Bilingual B1 `7/7`), `npx tsc --noEmit` (`0` errors), `npx expo-doctor` (`21/21`), `npx expo config --type public` (exit `0`), `npx expo install --check`, `git diff --check`, and secret scan (`SECRET_SCAN_CLEAN=0`).
- **Deferred:** Physical-device tests, native builds, live Gemini calls, and B2–B4 remain unexecuted.
## 9. Package B2 Implementation & Verification (`feature/bilingual-b2-ui-localization` @ `776a167`)

- **Code Implemented:** Typed `vi`/`en` dictionaries (`src/i18n/{vi,en,index,runtime}.ts`), explicit `vi-VN`/`en-US` formatting (`src/i18n/format.ts`), App Language selector + notification sync (`src/components/ApiKeySettingsModal.tsx`, `src/utils/localeSettingsFlow.ts`), `App.tsx` 6 tab labels, all 6 screens (`HomeScreen`, `VocabScreen`, `FieldScreen`, `QuestScreen`, `AiChatScreen`, `ConversationScreen`), all 16 reusable components, static catalogs (`fields.ts`, `topics.ts`, `phrases.ts`, `scenarios.ts`), app-facing services/hooks/repos (`notifications.ts`, `quotaTracker.ts`, `backupService.ts`, `backupRestoreFlow.ts`, `network.ts`, `useRecorder.ts`, `analyticsRepo.ts`, `similarity.ts`, `dialogueSummary.ts`), iOS `app.json` `locales`, and `tests/bilingual_b2_ui_test.mjs`.
- **Verified Commands (Exit 0):** `node --test tests/bilingual_b2_ui_test.mjs` (`9/9`), `node --test tests/bilingual_b1_foundation_test.mjs` (`7/7`), `npm run test:sit:01` (`1/1`), `npm run test:sit:06` (`2/2`), `npm test` (ALL PASS), `python tests/test_gpu_auth.py` (`7/7`), `python tests/test_gpu_server_concurrency.py` (`4/4`), `npx tsc --noEmit` (`0` errors), `npx expo-doctor` (`21/21`), `npx expo config --type public`, `npx expo install --check`, `git diff --check`, and secret scan.
- **Deferred:** B3 AI prompt/output/cache localization, B4 native IPA/APK builds, and physical-device QA remain unexecuted.
## 10. Package B2 Final Hardening (`fix/bilingual-b2-final-hardening` @ `3969932`)

- **Code Implemented:** `syncAllSmartNotificationsDetailed()` + strict per-type helpers (`src/services/notifications.ts`), `getLanguageChangeAlert()` non-stale alert rendering & truthful failure propagation (`src/utils/localeSettingsFlow.ts`, `src/components/ApiKeySettingsModal.tsx`), `ios.infoPlist.CFBundleAllowMixedLocalizations: true` (`app.json`), `toValidDate()` accepting timestamp `0` (`src/i18n/format.ts`), singleton `mockState.notificationsApi` (`tests/sit/helpers.mjs`), `tests/bilingual_b2_final_hardening_test.mjs`, updated `BL-06` in `tests/bilingual_b2_ui_test.mjs`, and `tests/run_all_tests.mjs`.
- **Verified Commands (Exit 0):** `node --test tests/bilingual_b2_final_hardening_test.mjs` (`5/5`), `node --test tests/bilingual_b2_ui_test.mjs` (`9/9`), `node --test tests/bilingual_b1_foundation_test.mjs` (`7/7`), `npm run test:sit:01` (`1/1`), `npm run test:sit:06` (`2/2`), `npm test` (ALL PASS), `python tests/test_gpu_auth.py` (`7/7`), `python tests/test_gpu_server_concurrency.py` (`4/4`), `npx tsc --noEmit` (`0` errors), `npx expo-doctor` (`21/21`), `npx expo config --type public`, `npx expo install --check`, `git diff --check`, and secret scan. Ubuntu CI Run [`48582803726`](https://github.com/Mincow271104/Daidai/actions/runs/48582803726) `completed / success`.
- **Deferred:** B3 AI prompt/output/cache localization, B4 native IPA/APK builds, and physical-device QA remain unexecuted.
## 11. Package B3 AI Prompt, Output Contract, Cache & In-Flight Locale Consistency (`feature/bilingual-b3-ai-localization` @ `6259b61`)

- **Code Implemented:** Centralized bilingual AI prompt builders + invariant `CHINESE_SPEECH_SYSTEM_INSTRUCTION` (`src/services/aiPrompts.ts`), invocation-time `snapshotLang()` + localized `taggedError()` (`src/services/api.ts`) wired across screens/components (`HomeScreen`, `ConversationScreen`, `AiChatScreen`, `FieldScreen`, `QuestScreen`, `WordContextModal`, `DialogueModal`, `SpeakPractice`, `NativeFeedbackModal`, `ApiKeySettingsModal`), `b3:v1:<lang>:*` locale-isolated `ai_cache` keys + neutral `topic_clf:*` (`src/services/api.ts`, `src/services/conversationContext.ts`), additive English types (`src/types/index.ts`), dual-locale `resolvePhraseRole()` / `getPhraseBadgeInfo()` (`src/utils/aiChatUi.ts`) & `getOptionExplanation()` (`src/utils/dialogueSummary.ts`), English-safe quiz engine (`src/services/offlineQuiz.ts`, `generateQuests`, `generateSentenceQuests`, `QuestCard.tsx`) preserving FSRS + legacy `vocabulary.vi`, B3 i18n keys (`src/i18n/{vi,en}.ts`), and `tests/bilingual_b3_ai_localization_test.mjs` + `tests/run_all_tests.mjs`.
- **Verified Commands (Exit 0):** `node --test tests/bilingual_b3_ai_localization_test.mjs` (`8/8` PASS), `node --test tests/bilingual_b2_final_hardening_test.mjs` (`5/5`), `node --test tests/bilingual_b2_ui_test.mjs` (`9/9`), `node --test tests/bilingual_b1_foundation_test.mjs` (`7/7`), `npm run test:sit:01` (`1/1`), `npm run test:sit:06` (`2/2`), `npm test` (ALL PASS), `python tests/test_gpu_auth.py` (`7/7`), `python tests/test_gpu_server_concurrency.py` (`4/4`), `npx tsc --noEmit` (`0` errors), `npx expo-doctor` (`21/21`), `npx expo config --type public`, `npx expo install --check`, `git diff --check`, and secret scan. Ubuntu CI Run [`49078767260`](https://github.com/Mincow271104/Daidai/actions/runs/49078767260) `completed / success`.
- **Deferred:** Live Gemini smoke eval (`run-ai-eval.ts --live`), B4 native IPA/APK builds, and physical-device QA remain unexecuted.
## 12. Package B3 Final Hardening & Independent PO Code Review (`fix/bilingual-b3-final-hardening` @ `d27d47a`)

- **Review & Hardening Trigger:** Independent Product Owner code review of `6259b61` identified two legacy data-quality edge cases: (H1) local-first `explainWordInContext()` / `WordContextModal` falling back to raw `original_term`/`.vi` under English mode, and (H2) `isUsableEnglishPrompt()` accepting unaccented Vietnamese such as `"Xin chao"` / `"Duong pho"` (`đ`/`d`).
- **Code Implemented (`d27d47ad9cecb9d8209dff7cab937058d4866849`):** `normalizeLatinForComparison()` & `getTrustedLocalEnglishGloss()` + hardened `isUsableEnglishPrompt()` (`src/services/offlineQuiz.ts`), gated local-first lookup (`src/services/api.ts`), `resolveWordContextDisplay()` (`src/utils/wordContextUi.ts` + `src/components/WordContextModal.tsx`), `components.wordContextLegacyNoEnglish` (`src/i18n/{vi,en}.ts`), `tests/sit/helpers.mjs`, `tests/bilingual_b3_final_hardening_test.mjs` (`H1-01`–`H1-03`, `H2-01`–`H2-02` against in-memory `node:sqlite` v3 schema), and `tests/run_all_tests.mjs`.
- **Verified Commands (Exit 0):** `node --test tests/bilingual_b3_final_hardening_test.mjs` (`5/5`), `node --test tests/bilingual_b3_ai_localization_test.mjs` (`8/8`), `node --test tests/bilingual_b2_final_hardening_test.mjs` (`5/5`), `node --test tests/bilingual_b2_ui_test.mjs` (`9/9`), `node --test tests/bilingual_b1_foundation_test.mjs` (`7/7`), `npm test` (ALL PASS), `npx tsc --noEmit` (`0` errors), `python tests/test_gpu_auth.py` (`7/7`), `python tests/test_gpu_server_concurrency.py` (`4/4`), `npx expo-doctor` (`21/21`), `npx expo config --type public`, `git diff --check`, and secret scan. Ubuntu CI Run [`49082709519`](https://github.com/Mincow271104/Daidai/actions/runs/49082709519) `completed / success`.
- **Independent PO Review Gate:** Phase A code review passed on `d27d47a`; Phase B authorized and recorded on `docs/bilingual-readiness-audit` alongside [ENGLISH_PRESENTATION_EVIDENCE_PLAN.md](../final-submission/ENGLISH_PRESENTATION_EVIDENCE_PLAN.md). B4 native builds, live Gemini evals, and physical-device QA remain unexecuted.
## 13. Phase B Evidence Review Correction (Follow-Up to `af8effe`)

- **Corrections Applied:** (1) Replaced stale `Packages 2–5 are PLANNED — NOT YET IMPLEMENTED` wording in `docs/project-evidence/README.md` with accurate reference to existing Packages 1–5 implementation/testing records and per-package verification status; (2) clarified in `ENGLISH_PRESENTATION_EVIDENCE_PLAN.md` the distinction between candidate models in `GEMINI_FREE_TIER_MODEL_CATALOG` (`2026-12-10`), recorded HTTP `200` smoke-test models vs. HTTP `503` smoke-test models, and pending B4 live integration; (3) explicitly listed `tests/bilingual_b3_final_hardening_test.mjs` (`H1-01` through `H2-02`, `5/5 PASS`) inside the `npm test` summary of `B3_TEST_REPORT.md`.
## 14. Final Scope Reframing Correction (Follow-Up to `db8f810`)

- **Refinements Applied:** (1) Updated row `T-B3-07` (`npm test`) directly inside Section 1 of `B3_TEST_REPORT.md` to include `tests/bilingual_b3_final_hardening_test.mjs` (`H1-01` through `H2-02`, `5/5 PASS`) consistently with Section 2; (2) reframed `ENGLISH_PRESENTATION_EVIDENCE_PLAN.md` as `DaiDai 2.0 — Course Submission Requirements & Evidence Record` preserving university submission criteria, grading rubric, verified model/evidence inventory, and pending-capture tracking while removing the self-invented 12-slide outline.
