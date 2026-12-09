# DaiDai 2.0 — Package 1 Implementation Report

**Code Branch:** `feature/package-1-app-foundation`  
**Base Commit (`master`):** `5c997ad` (`Update build-ios.yml`)  
**Initial Package 1 Commit SHA:** `3f17d47863966525941994e2098b9271938dffb8`  
**Latest Review-Correction Commit SHA:** `4cee4f708c010545de86f3014242cd4405723ad0`  
**Latest Commit URL:** https://github.com/Mincow271104/Daidai/commit/4cee4f708c010545de86f3014242cd4405723ad0  
**Review Status:** `REVIEW CORRECTIONS PUSHED — AWAITING OWNER AND CHATGPT RE-REVIEW` (not yet approved for merging)

---

## 1. Implementation Summary

Package 1 stabilized the existing `daidai-app/` codebase without altering the React Navigation v7 six-tab architecture, SQLite schema, or unrelated local changes:

- **Expo SDK 57 & Android Build Setup:** Installed missing peer modules (`expo-font`, `expo-asset`, `expo-splash-screen`), aligned SDK 57 patch versions (`expo`, `expo-network`, `expo-notifications`, `expo-sqlite`), moved `splash` into the `expo-splash-screen` plugin in `app.json`, set `userInterfaceStyle` to `"light"`, and created `eas.json` with an Android `preview` `.apk` profile.
- **Startup & Field Selection:** Hydrated `useFieldStore.getState().load()` during startup setup in `App.tsx` after `initDatabase()`, and updated `FieldPickerModal.tsx` to load `getUserCustomFields()` when opened.
- **Conversation Reliability:** Fixed double `turn_count` increments by keeping `createOrUpdateConversationSession` inside `insertConversationMessage` (passing `sessionPreview`), and persisted Pass 2 analysis (`chunks`, `terms`, `natural_note`) via `updateConversationMessageAnalysis` using existing DB columns.
- **AI Chat & Vocabulary Fixes:** Fixed `loadSessions` loop in `AiChatScreen.tsx` by removing `currentSession` from dependencies (`setCurrentSession((prev) => prev ?? list[0])`), updated `handleSaveToVocab` to deduplicate via `termExists()` and save `scope: 'communication'`, `kind`, `vi`, `category`, and `topic: 'other'`, and bound `WordContextModal` `fieldKey` to `useFieldStore((s) => s.field)`.
- **Notifications:** Added `createNavigationContainerRef()` routing (`evening_quest`/`streak_saver` → `Quests`, `morning_phrase` → `Vocab`, `quota_warning` → `Home`), cold-start `getLastNotificationResponseAsync()` handling, notification ID deduplication, and `getSetting('quest_time')` parsing in `scheduleEveningQuest`.
- **Docs & Dead-Code Cleanup:** Updated `AGENTS.md` and `SETUP.md`; removed `src/utils/speechScorer.ts` in Git and removed the untracked local `dist_test/` directory; removed the unused `translateConversationTurn` import in `ConversationScreen.tsx`.

---

## 2. Code Review Findings & Resolution (`4cee4f7`)

| Finding | Issue Identified | Resolution | Status |
|---|---|---|---|
| **Finding A** | `termExists()` ignored `scope`, risking false duplicate blocks between `domain` and `communication`. | Added optional `scope?: 'domain' \| 'communication'` parameter to `termExists()` in `src/database/repository.ts` using `COALESCE(scope, 'domain') = ?` (preserving legacy `NULL` rows as `'domain'` and keeping all existing callers unchanged); updated `AiChatScreen.tsx` `handleSaveToVocab` to pass `'communication'`. | Fixed & Typechecked |
| **Finding B** | `resolveNotificationRoute()` in `App.tsx` fell back to `'Home'` for unknown string notification types. | Enumerated actual scheduled types in `src/services/notifications.ts` (`evening_quest`, `streak_saver`, `morning_phrase`, `quota_warning`, `test`). Mapped the four navigation types explicitly and changed `resolveNotificationRoute()` to return `null` for `'test'` and any unknown/malformed payloads. | Fixed & Typechecked |
| **Finding C** | `handleSaveToVocab()` assigned `topic: 'other'` to saved AI Chat items. | Inspected `AiChatMessage` and `AiChatMetadata` in `src/types/index.ts`; neither carries a `topic` or `category` field. Retained `topic: 'other'` as the explicit fallback without fabricating classifications or adding extra AI calls. | Verified & Documented |

---

## 3. Files Changed Across Package 1 Commits (`3f17d47` + `4cee4f7`)

- **Modified:** `AGENTS.md`, `App.tsx`, `SETUP.md`, `app.json`, `package.json`, `package-lock.json`, `src/components/FieldPickerModal.tsx`, `src/database/repository.ts`, `src/screens/AiChatScreen.tsx`, `src/screens/ConversationScreen.tsx`, `src/services/notifications.ts`
- **Added:** `eas.json`
- **Deleted (committed):** `src/utils/speechScorer.ts`
- **Local Untracked Cleanup (not committed):** `dist_test/`
- **Intentionally Excluded (Pre-existing local changes):** uncommitted edits to `.github/workflows/build-ios.yml`, untracked `FINAL_PROJECT_PROPOSAL.md`, and stale index entries for `scripts/patch-expo-swift.js`.

---

## 4. Verification Performed vs. Pending

- **Verified (Static):** `npx tsc --noEmit` (Exit 0) and `npx expo-doctor` (21/21 passed, Exit 0) re-run after `4cee4f7` corrections; `npx expo config --type public` (Exit 0) verified after `3f17d47`.
- **Blocked:** Cloud Android `.apk` build (`eas build --platform android --profile preview --non-interactive` exited 1 because EAS Project ID is not yet initialized via `eas init`).
- **Pending:** Physical Android/iOS device regression testing for all runtime UI, SQLite persistence, and notification tap flows. TypeScript compilation alone does not verify runtime SQLite queries or React Native navigation behavior.

---

## 5. Deferred Work

- `phrase_role` DB column/persistence, `PRAGMA user_version` migrations, `distractors_json`, `normalized_key`, FSRS rating redesign (Package 3).
- `expo-secure-store`, `x-goog-api-key`, `.env` key fallback removal, local GPU Bearer auth (Package 2).
- Unused `generateSituationalPhrases` / `generateDialogueTurn` in `src/services/api.ts` retained to keep Package 1 out of AI service refactoring.

---

## 6. Package Completion Status

- **Status:** `REVIEW CORRECTIONS PUSHED — AWAITING OWNER AND CHATGPT RE-REVIEW`
- **Not Approved for Merge:** Pending owner/advisor re-review, `eas init` + Android APK build, and physical-device regression verification.
