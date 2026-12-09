# DaiDai 2.0 — Package 1 Implementation & Finalization Report

**Public Academic Baseline:** [FINAL_PROJECT_PROPOSAL_PUBLIC.md](../final-submission/FINAL_PROJECT_PROPOSAL_PUBLIC.md) (§2.1, §2.2, §3.1–3.3, §3.6, §4)  
**Proposal Traceability:** [Proposal_Traceability.md](../final-submission/Proposal_Traceability.md)  
**Code Branch:** `feature/package-1-app-foundation` (base: `master` @ `5c997ad`)  
**Code Commits:**
- Initial implementation: [`3f17d47863966525941994e2098b9271938dffb8`](https://github.com/Mincow271104/Daidai/commit/3f17d47863966525941994e2098b9271938dffb8)
- Review corrections: [`4cee4f708c010545de86f3014242cd4405723ad0`](https://github.com/Mincow271104/Daidai/commit/4cee4f708c010545de86f3014242cd4405723ad0)
- EAS project linkage (`mincow`): [`55d3c8c75b16c4664b58c9c01fcdfdcb7536c5e8`](https://github.com/Mincow271104/Daidai/commit/55d3c8c75b16c4664b58c9c01fcdfdcb7536c5e8)
- iOS CI runner update (`macos-26`): [`0362adc81f8895ffbf9e2cbbc38215ed2095c251`](https://github.com/Mincow271104/Daidai/commit/0362adc81f8895ffbf9e2cbbc38215ed2095c251)

**Acceptance Status:** `FUNCTIONAL IPHONE TESTS PASSED — POLISH & FINAL ANDROID APK DEFERRED UNTIL PACKAGES 1–5 COMPLETE` (not yet approved for merging into `master`)

---

## 1. Change Record (Problem, Approach, Files, Decisions, Outcome, Risks)

### A. Expo SDK 57 Compatibility & Android/EAS Foundation
- **Problem Addressed:** `npx expo-doctor` reported 3 failures (invalid root `splash` schema, missing `expo-font` and `expo-asset`, SDK 57 patch mismatches), `userInterfaceStyle` was `"dark"` despite light pastel UI, and no Android APK `eas.json` or EAS project linkage existed.
- **Technical Approach & Rationale:** Used `npx expo install` to align SDK 57 patch versions without upgrading major SDK; migrated `splash` to `expo-splash-screen` plugin; added `eas.json` with `preview` (`android.buildType: "apk"`); linked `@mincow/daidai-app` (`d309e291-361a-4d69-9e15-6360e2ee6c76`) under account `mincow`.
- **Files Changed:** `app.json`, `package.json`, `package-lock.json`, `eas.json`.
- **Outcome:** `npx expo-doctor` 21/21 PASS, `npx expo config --type public` PASS. Queued Android build `796fc3e6-8e96-4893-ab7e-03c65bdc811c` cancellation **PASS** (`CANCEL_EXIT=0`); final Android APK build **DEFERRED** until post-iPhone owner approval.

### B. iOS IPA Workflow Recovery (`macos-26` Runner)
- **Problem Addressed:** GitHub Actions run `48328727625` on `55d3c8c` ended with `conclusion: cancelled` (`steps: []`) and runner annotation `The configuration 'macos-14-arm64-us-default' is not supported` because `macos-14` is deprecated.
- **Technical Approach & Rationale:** Applied the owner's minimal `.github/workflows/build-ios.yml` update to `runs-on: macos-26` with `/Applications/Xcode.app` selection and Swift >= 6.2 verification (`0362adc`), preserving Expo Prebuild, CocoaPods, unsigned `Release-iphoneos` Xcode build, `daidai.ipa` packaging, and artifact upload.
- **Files Changed:** `.github/workflows/build-ios.yml`.
- **Outcome:** Run [`48330225188`](https://github.com/Mincow271104/Daidai/actions/runs/48330225188) completed **PASS** in 8m25s on `macos-26` (`GitHub Actions 1000000132`), using **Xcode 26.6 (`17F113`)** and **Swift 6.3**, producing `daidai-ipa` (Artifact ID `16300217097`, `13,389,977` bytes, containing `daidai.ipa`, expires `2026-12-23T15:10:46Z`).
- **Risks & Limitations:** Owner-reported physical iPhone Sideloadly testing (`T-P1-07`, Run `48330225188` / Artifact `16300217097`) confirmed all 11 functional scenarios are satisfactory. Minor product/UX polish items were noted and explicitly deferred (not yet itemized) to a consolidated polish session after Packages 1–5, before the final Android APK build.

### C. Startup Field Store Hydration & Custom Fields in Picker
- **Files Changed:** `App.tsx`, `src/components/FieldPickerModal.tsx`.
- **Outcome:** Awaited `useFieldStore.getState().load()` after `initDatabase()`; loaded `getUserCustomFields()` in `FieldPickerModal`. Static typecheck **PASS**; runtime **NOT TESTED**.

### D. Conversation Turn Count & Pass 2 Persistence
- **Files Changed:** `src/database/repository.ts`, `src/screens/ConversationScreen.tsx`.
- **Outcome:** Single `createOrUpdateConversationSession` call inside `insertConversationMessage`; Pass 2 analysis (`chunks`, `terms`, `natural_note`) persisted via `updateConversationMessageAnalysis`. Static typecheck **PASS**; runtime **NOT TESTED**.

### E. AI Chat Vocabulary Saving, Scope Deduplication & Session Loading
- **Files Changed:** `src/database/repository.ts`, `src/screens/AiChatScreen.tsx`.
- **Outcome:** `termExists()` supports optional `scope` via `COALESCE(scope, 'domain') = ?`; `AiChatScreen` passes `'communication'`, keeps `topic: 'other'` explicit fallback (no `topic` field in `AiChatMessage`/`AiChatMetadata`), binds `WordContextModal` to `useFieldStore`, and fixes `loadSessions` loop. Static typecheck **PASS**; runtime **NOT TESTED**.

### F. Notification Tap Navigation, `quest_time`, Docs & Dead-Code Cleanup
- **Files Changed:** `App.tsx`, `src/services/notifications.ts`, `AGENTS.md`, `SETUP.md`, deleted `src/utils/speechScorer.ts` (and untracked local `dist_test/`).
- **Outcome:** Explicit mapping (`evening_quest`/`streak_saver` → `Quests`, `morning_phrase` → `Vocab`, `quota_warning` → `Home`; `null` for `'test'`/unknown/malformed), `getSetting('quest_time')` parsed with `20:30` fallback. Static checks **PASS**; runtime **NOT TESTED**.
