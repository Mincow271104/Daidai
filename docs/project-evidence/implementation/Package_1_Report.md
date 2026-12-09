# DaiDai 2.0 — Package 1 Implementation Report

**Code Branch:** `feature/package-1-app-foundation`  
**Code Commit SHA:** `3f17d47863966525941994e2098b9271938dffb8`  
**Commit URL:** https://github.com/Mincow271104/Daidai/commit/3f17d47863966525941994e2098b9271938dffb8

---

## 1. Implementation Summary

Package 1 stabilized the existing `daidai-app/` codebase without altering the React Navigation v7 six-tab architecture, SQLite schema, or unrelated local changes:

- **Expo SDK 57 & Android Build Setup:** Installed missing peer modules (`expo-font`, `expo-asset`, `expo-splash-screen`), aligned SDK 57 patch versions (`expo`, `expo-network`, `expo-notifications`, `expo-sqlite`), moved `splash` into the `expo-splash-screen` plugin in `app.json`, set `userInterfaceStyle` to `"light"`, and created `eas.json` with an Android `preview` `.apk` profile.
- **Startup & Field Selection:** Hydrated `useFieldStore.getState().load()` during startup setup in `App.tsx` after `initDatabase()`, and updated `FieldPickerModal.tsx` to load `getUserCustomFields()` when opened.
- **Conversation Reliability:** Fixed double `turn_count` increments by keeping `createOrUpdateConversationSession` inside `insertConversationMessage` (passing `sessionPreview`), and persisted Pass 2 analysis (`chunks`, `terms`, `natural_note`) via `updateConversationMessageAnalysis` using existing DB columns.
- **AI Chat & Vocabulary Fixes:** Fixed `loadSessions` loop in `AiChatScreen.tsx` by removing `currentSession` from dependencies (`setCurrentSession((prev) => prev ?? list[0])`), updated `handleSaveToVocab` to deduplicate via `termExists()` and save `scope: 'communication'`, `kind`, `vi`, `category`, and `topic: 'other'`, and bound `WordContextModal` `fieldKey` to `useFieldStore((s) => s.field)`.
- **Notifications:** Added `createNavigationContainerRef()` routing (`evening_quest`/`streak_saver` → `Quests`, `morning_phrase` → `Vocab`, `quota_warning` → `Home`, fallback → `Home`), cold-start `getLastNotificationResponseAsync()` handling, notification ID deduplication, and `getSetting('quest_time')` parsing in `scheduleEveningQuest`.
- **Docs & Dead-Code Cleanup:** Updated `AGENTS.md` and `SETUP.md`; removed verified unused `src/utils/speechScorer.ts`, `dist_test/`, and unused `translateConversationTurn` import in `ConversationScreen.tsx`.

## 2. Files Changed in Code Commit (`3f17d47`)

- Modified: `AGENTS.md`, `App.tsx`, `SETUP.md`, `app.json`, `package.json`, `package-lock.json`, `src/components/FieldPickerModal.tsx`, `src/database/repository.ts`, `src/screens/AiChatScreen.tsx`, `src/screens/ConversationScreen.tsx`, `src/services/notifications.ts`
- Added: `eas.json`
- Deleted: `src/utils/speechScorer.ts` (and untracked `dist_test/` removed locally)
- Intentionally Excluded (Pre-existing): `.github/workflows/build-ios.yml`, `FINAL_PROJECT_PROPOSAL.md`, stale staged `scripts/patch-expo-swift.js`

## 3. Verification Performed vs. Pending

- **Verified (Static):** `npx tsc --noEmit` (Exit 0), `npx expo-doctor` (21/21 passed, Exit 0), `npx expo config --type public` (Exit 0).
- **Blocked:** Cloud Android `.apk` build (`eas build --platform android --profile preview --non-interactive` exited 1 because EAS Project ID is not yet initialized via `eas init`).
- **Pending:** Physical Android/iOS device regression testing for all runtime UI, SQLite persistence, and notification tap flows.

## 4. Deferred Work

- `phrase_role` DB column/persistence, `PRAGMA user_version` migrations, `distractors_json`, `normalized_key`, FSRS rating redesign (Package 3).
- `expo-secure-store`, `x-goog-api-key`, `.env` key fallback removal, local GPU Bearer auth (Package 2).
- Unused `generateSituationalPhrases` / `generateDialogueTurn` in `src/services/api.ts` retained to keep Package 1 out of AI service refactoring.

## 5. Package Completion Status

- **Expo Foundation, Bug Fixes, Docs & Cleanup:** Implemented and statically verified; pending EAS Project ID initialization and physical-device runtime verification.
