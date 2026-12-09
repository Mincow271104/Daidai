# DaiDai 2.0 — Package 1 Implementation & Finalization Report

**Academic Baseline:** `FINAL_PROJECT_PROPOSAL.md` (§2.1, §2.2, §3.1–3.3, §3.6, §4)  
**Proposal Traceability:** [Proposal_Traceability.md](../final-submission/Proposal_Traceability.md)  
**Code Branch:** `feature/package-1-app-foundation` (base: `master` @ `5c997ad`)  
**Code Commits:**
- Initial implementation: [`3f17d47863966525941994e2098b9271938dffb8`](https://github.com/Mincow271104/Daidai/commit/3f17d47863966525941994e2098b9271938dffb8)
- Review corrections: [`4cee4f708c010545de86f3014242cd4405723ad0`](https://github.com/Mincow271104/Daidai/commit/4cee4f708c010545de86f3014242cd4405723ad0)
- EAS project linkage (`mincow`): [`55d3c8c75b16c4664b58c9c01fcdfdcb7536c5e8`](https://github.com/Mincow271104/Daidai/commit/55d3c8c75b16c4664b58c9c01fcdfdcb7536c5e8)

**Acceptance Status:** `AWAITING OWNER IPHONE TESTING & FINAL ANDROID APK APPROVAL` (not yet approved for merging into `master`)

---

## 1. Change Record (Problem, Approach, Files, Decisions, Outcome, Risks)

### A. Expo SDK 57 Compatibility & Android/EAS Foundation
- **Problem Addressed:** `npx expo-doctor` reported 3 failures (invalid root `splash` schema, missing `expo-font` and `expo-asset`, SDK 57 patch mismatches), `userInterfaceStyle` was `"dark"` despite light pastel UI, and no Android APK `eas.json` or EAS project linkage existed.
- **Technical Approach & Rationale:** Used `npx expo install` to align SDK 57 patch versions without upgrading major SDK; migrated `splash` to `expo-splash-screen` plugin; added `eas.json` with `preview` (`android.buildType: "apk"`); linked `@mincow/daidai-app` (`d309e291-361a-4d69-9e15-6360e2ee6c76`) under account `mincow`.
- **Files Changed:** `app.json`, `package.json`, `package-lock.json`, `eas.json`.
- **Outcome:** `npx expo-doctor` 21/21 PASS, `npx expo config --type public` PASS. Queued Android build `796fc3e6-8e96-4893-ab7e-03c65bdc811c` cancelled per owner's reordered workflow; final Android APK build deferred until post-iPhone approval.
- **Risks & Limitations:** Cloud iOS IPA workflow (`.github/workflows/build-ios.yml` Run `48328727625`) is **BLOCKED** because the branch copy still specifies `runs-on: macos-14` (owner's uncommitted local `macos-26` fix was preserved outside the code branch).

### B. Startup Field Store Hydration & Custom Fields in Picker
- **Problem Addressed:** `useFieldStore.load()` only ran when visiting `FieldScreen`, causing dependent screens to default to `'daily'`, and `FieldPickerModal` only listed static `FIELDS`.
- **Technical Approach & Rationale:** Awaited `useFieldStore.getState().load()` inside `App.tsx` startup after `initDatabase()`; loaded `getUserCustomFields()` when `FieldPickerModal` opens. Preserved Zustand architecture.
- **Files Changed:** `App.tsx`, `src/components/FieldPickerModal.tsx`.
- **Outcome:** Compiled cleanly (`tsc --noEmit` Exit 0). Runtime hydration and custom field switching remain **NOT TESTED** on device.

### C. Conversation Turn Count & Pass 2 Persistence
- **Problem Addressed:** `ConversationScreen.tsx` called `createOrUpdateConversationSession` after `insertConversationMessage` (which already called it), doubling `turn_count`; Pass 2 analysis (`chunks`, `terms`, `natural_note`) stayed in React state only.
- **Technical Approach & Rationale:** Kept `createOrUpdateConversationSession` as the single source of truth inside `insertConversationMessage` (passing `sessionPreview`), and added `updateConversationMessageAnalysis` writing to existing `conversation_messages` columns (no schema migration).
- **Files Changed:** `src/database/repository.ts`, `src/screens/ConversationScreen.tsx`.
- **Outcome:** Compiled cleanly. Runtime SQLite persistence across app restart remains **NOT TESTED** on device.

### D. AI Chat Vocabulary Saving, Scope Deduplication & Session Loading
- **Problem Addressed:** `handleSaveToVocab` omitted `scope`, `kind`, `topic`, `vi`, and duplicate checking; `termExists()` ignored `scope` (blocking `communication` saves when identical terms existed in `domain`); `WordContextModal` hardcoded `fieldKey="it"`; `loadSessions` depended on `[currentSession]`.
- **Technical Approach & Rationale:** Updated `termExists()` with optional `scope` filter using `COALESCE(scope, 'domain') = ?` (preserving legacy `NULL` rows as `'domain'` and keeping existing callers unchanged); passed `'communication'` from `AiChatScreen.tsx`; verified `AiChatMessage`/`AiChatMetadata` lack a `topic` field so `topic: 'other'` is kept as an explicit fallback without inventing classifications; bound `WordContextModal` to `useFieldStore((s) => s.field)`; removed `currentSession` from `loadSessions` dependencies. Deferred `phrase_role` DB column to Package 3.
- **Files Changed:** `src/database/repository.ts`, `src/screens/AiChatScreen.tsx`.
- **Outcome:** Compiled cleanly. Runtime deduplication and session switching remain **NOT TESTED** on device.

### E. Notification Tap Navigation & `quest_time` Preference
- **Problem Addressed:** Notification tap listener only logged to console, `resolveNotificationRoute()` fell back to `'Home'` for unknown types, and `scheduleEveningQuest` hardcoded `20:30`.
- **Technical Approach & Rationale:** Added `createNavigationContainerRef()`, cold-start `getLastNotificationResponseAsync()`, ID deduplication, and explicit mapping (`evening_quest`/`streak_saver` → `Quests`, `morning_phrase` → `Vocab`, `quota_warning` → `Home`, `null` for `'test'`/unknown/malformed payloads); parsed `getSetting('quest_time')` safely with `20:30` fallback.
- **Files Changed:** `App.tsx`, `src/services/notifications.ts`.
- **Outcome:** Compiled cleanly. Runtime foreground/background/cold-start notification taps remain **NOT TESTED** on device.

### F. Documentation & Verified Dead-Code Cleanup
- **Files Changed:** Updated `AGENTS.md` and `SETUP.md` to match React Navigation v7 and current BYOK/optional GPU setup; deleted committed `src/utils/speechScorer.ts` (zero references) and removed untracked local `dist_test/`; removed unused `translateConversationTurn` import in `ConversationScreen.tsx`.
