# DaiDai 2.0 — Package 1: App Foundation & Core Fixes
## Implementation Task for Gemini Hydrogen 4 (Antigravity Agent)

You are the primary implementation engineer for DaiDai 2.0.

Your task is to **implement Package 1 directly in the existing repository**, not merely review the code or produce another implementation plan.

The goal is to stabilize the existing application, fix the important user-facing bugs identified during the architecture audit, and prepare a reliable Android APK build without introducing unnecessary architectural changes.

Work within the existing project. Preserve its current architecture and existing user data.

---

# 1. Project Context

DaiDai is an existing Taiwanese Mandarin learning application built with:

- React Native
- Expo SDK 57
- TypeScript
- React Navigation v7
- Zustand
- SQLite (`expo-sqlite`)
- Gemini AI services
- Optional local FastAPI + Faster-Whisper speech server

The app currently has six main tabs:

1. Conversation
2. AI Chat
3. Home
4. Vocabulary
5. Quests
6. Field

The current project already contains substantial functionality. This is an upgrade of an existing application, NOT a new application.

The current architecture must be preserved.

Important existing modules include:

- `App.tsx`
- `src/screens/ConversationScreen.tsx`
- `src/screens/AiChatScreen.tsx`
- `src/screens/FieldScreen.tsx`
- `src/components/FieldPickerModal.tsx`
- `src/components/WordContextModal.tsx`
- `src/database/repository.ts`
- `src/database/schema.ts`
- `src/services/notifications.ts`
- `src/services/api.ts`
- `server/gpu_server.py`
- `AGENTS.md`
- `SETUP.md`
- `app.json`
- `package.json`
- `.github/workflows/build-ios.yml`

These are starting references, not an exhaustive list. Inspect the actual repository and trace dependencies before editing.

The previous audit reported:

- `npx tsc --noEmit` passed.
- `npx expo-doctor` reported 18/21 checks passing.
- Reported Expo issues included splash configuration, missing `expo-font` and `expo-asset`, and SDK patch-version mismatches.
- An Android EAS APK build profile was not yet established.
- Several application bugs were identified in Conversation, AI Chat, Field selection, and notifications.

**Verify every finding against the current code before changing it. Do not blindly trust old audit line numbers or assume that the repository has not changed.**

---

# 2. Strict Scope Boundaries

## This package includes

- Expo compatibility and configuration fixes.
- Android APK build configuration.
- Preservation of the existing iOS build workflow.
- Application startup and Field Store initialization.
- Field selection fixes.
- Conversation message counting and background-analysis persistence.
- AI Chat vocabulary-saving fixes.
- WordContextModal field selection.
- AI Chat session-loading effect fix.
- Notification navigation and scheduled notification-time settings.
- Necessary documentation updates.

## This package does NOT include

Do not implement the following in Package 1:

- SecureStore migration or API-key security redesign.
- Gemini `x-goog-api-key` header migration.
- BYOK architecture redesign.
- Git history rewriting or secret cleanup.
- Local GPU Bearer-token authentication.
- New SQLite schema or `PRAGMA user_version` migration framework.
- `phrase_role` database migration or persistence.
- `distractors_json` or `normalized_key` schema additions.
- FSRS rating redesign.
- Offline quiz engine redesign.
- Analytics dashboard.
- Backup and restore.
- Pronunciation history.
- New two-turn conversation context or polite/casual register features.
- Roleplay expansion.
- Advanced AI model refactoring or Taiwan Guardrails redesign.

These belong to later packages.

**Important dependency rule:** Package 1 may fix existing AI Chat vocabulary-saving behavior using the current database schema and existing repository methods. However, any feature that requires a new database column, especially `phrase_role`, must wait for Package 3.

Do not make ad-hoc database schema modifications to bypass this boundary.

---

# 3. Pre-Implementation Safety Check

Before modifying anything:

1. Confirm the repository root and current branch.
2. Run `git status`.
3. Inspect existing modified, staged, and untracked files.
4. Identify user changes that must be preserved.
5. Read the current `AGENTS.md`, `SETUP.md`, `package.json`, lockfile, Expo configuration, and relevant source code.
6. Locate and review the available architecture/audit reports, especially the DaiDai 2.0 Round 3 blueprint and original upgrade plan, if they exist in the workspace.

Do not:

- Reset the repository.
- Run destructive cleanup commands.
- Delete user-created files.
- Overwrite unrelated user changes.
- Rewrite Git history.
- Force-push.
- Create commits or push changes unless explicitly requested.

Never print API key values, credentials, private tokens, or secret environment variables in your report or terminal summaries.

If unrelated local modifications exist, preserve them and avoid including them in your implementation.

---

# 4. Implementation Workstream A — Expo Foundation & Android APK

## A1. Verify and fix Expo compatibility

Inspect:

- `package.json`
- The package lockfile
- `app.json` or `app.config.*`
- Installed Expo SDK versions
- Current Expo Doctor results

Resolve the actual Expo Doctor issues.

Previously reported issues include:

- Splash-screen configuration using an outdated or invalid schema.
- Missing `expo-font`.
- Missing `expo-asset`.
- Expo SDK patch-version mismatches.

Use SDK-compatible package versions. Prefer `npx expo install` for Expo-managed dependencies.

Requirements:

- Keep the existing Expo SDK major version.
- Do not upgrade the project to a different Expo SDK.
- Do not blindly upgrade React Native, TypeScript, or unrelated packages.
- Do not install duplicate or unnecessary dependencies.
- Preserve existing app identifiers and application configuration.
- Correct the splash-screen setup using the supported Expo configuration.
- Verify `userInterfaceStyle` and other configuration values against the actual application design.
- Keep the current application behavior and navigation structure.

Do not suppress Expo Doctor warnings simply to make the output look clean.

If a warning is genuinely external, platform-dependent, or unrelated to this package, document it accurately.

## A2. Establish Android APK build configuration

Inspect the current EAS configuration.

Create or update `eas.json` as needed.

Requirements:

- Provide a working `preview` build profile.
- The Android preview artifact must be an installable `.apk`, not merely an Android App Bundle `.aab`.
- Preserve the existing Android package identifier.
- Preserve current versioning unless a necessary change is identified.
- Do not introduce unnecessary native configuration.
- Do not add embedded API keys or other secrets.
- Avoid disrupting the existing iOS configuration.

Use the existing project setup rather than replacing it with a new build architecture.

## A3. Preserve iOS build workflow

Inspect:

`.github/workflows/build-ios.yml`

Ensure that Package 1 changes do not break the existing iOS build workflow.

Only modify the workflow if an actual compatibility issue requires it.

Do not replace the entire workflow without a clear technical reason.

## A4. Validate build configuration

Run the checks that can be performed in the available environment.

At minimum:

- Expo configuration validation.
- `npx expo-doctor`.
- `npx tsc --noEmit`.
- Android prebuild/config validation where appropriate.
- EAS Android preview build if the environment has the necessary EAS authentication and build permissions.

Do not claim an APK was successfully built unless the actual build completed successfully.

If EAS authentication, account permissions, or remote build access is unavailable, configure the project correctly and report the exact remaining blocker.

---

# 5. Implementation Workstream B — Application Startup & Field Store

## B1. Initialize Field Store correctly

Previous audit findings indicate that `fieldStore.load()` is called only after the user visits FieldScreen.

This can cause the application to use the default `daily` field before the user's saved field settings are loaded.

Fix the startup process so that:

- The Field Store is initialized during application startup.
- Saved field settings are available before dependent screens use them.
- Database initialization and store hydration happen in a safe order.
- Initialization is not unnecessarily repeated.
- No race condition allows a screen to overwrite saved values with defaults.
- Existing loading states and navigation behavior remain correct.

Do not redesign Zustand or replace the state-management architecture.

## B2. Fix custom fields in FieldPickerModal

Inspect:

`src/components/FieldPickerModal.tsx`

Ensure that user-created custom fields are included in the field selection list.

Requirements:

- Existing built-in fields continue to work.
- Custom fields appear correctly.
- Selecting a custom field updates the intended store and dependent screens.
- Existing selected-field behavior remains unchanged.
- Do not hardcode a fixed list that excludes future custom fields.

Test switching between a built-in field and a custom field.

---

# 6. Implementation Workstream C — Conversation Core Bug Fixes

## C1. Fix duplicate `turn_count` increments

Previous inspection indicated:

- `insertConversationMessage()` already calls `createOrUpdateConversationSession()`.
- `ConversationScreen` may also call `createOrUpdateConversationSession()` for the same message.

Trace the complete message insertion flow before editing.

The required result:

**Each successfully inserted conversation message must increment the session turn count exactly once.**

Choose one clear source of truth for this operation.

Preserve:

- New conversation creation.
- Existing conversation continuation.
- Correct session association.
- Message ordering.
- Existing history behavior.

Do not simply remove a call without understanding whether it also handles other required session behavior.

Add a regression test if the current testing infrastructure supports it. Otherwise, provide a reproducible verification procedure.

## C2. Persist background Pass 2 analysis

The current background analysis may store the following information only in React component state:

- `chunks`
- `terms`
- `natural_note`

This can cause results to disappear after navigating away or restarting the app.

Fix the existing flow so that successful background analysis is written to the corresponding `conversation_messages` record.

Requirements:

- Update the correct message using its existing message ID.
- Persist all supported analysis fields.
- Do not accidentally update another message in the same conversation.
- Do not overwrite the original message text.
- Handle background-analysis failures gracefully.
- Keep the existing first-pass translation experience responsive.
- Preserve current message rendering.

**Database restriction:** Use existing columns and repository capabilities only. Do not add new columns or perform ad-hoc schema migrations.

The architecture blueprint expects these analysis fields to be available through the current or legacy-compatible database structure.

If the actual database does not support a required field, do not silently introduce a schema change. Report the dependency for Package 3 instead.

---

# 7. Implementation Workstream D — AI Chat & Vocabulary Saving

## D1. Fix handleSaveToVocab()

Inspect:

`src/screens/AiChatScreen.tsx`

Trace the full flow from the AI Chat UI to the repository insertion method.

The existing audit identified that vocabulary saved from AI Chat may omit important metadata:

- `scope`
- `kind`
- `topic`
- `vi`

Fix the flow using the current database schema and existing repository APIs.

Requirements:

- Save the intended vocabulary text.
- Preserve its Vietnamese meaning when that meaning is available in the current data.
- Save the appropriate scope and kind.
- Preserve the relevant topic or field context.
- Avoid creating duplicate vocabulary records using existing deduplication logic.
- Keep the saved record compatible with existing VocabScreen and other vocabulary features.
- Do not fabricate a Vietnamese translation or metadata that the source content does not provide.
- Do not create a new global unique index.
- Do not add `normalized_key` in this package.

The Round 3 architecture expects AI Chat vocabulary to use the appropriate communication-related scope. Verify the application's current scope conventions and apply the intended value consistently rather than inventing a new scope.

## D2. Defer phrase_role schema work

The current design reserves `phrase_role` persistence for Package 3.

Do not:

- Add a `phrase_role` column now.
- Perform a one-off database migration.
- Store role information in an unrelated existing column.
- Break existing AI Chat message saving just because role persistence is deferred.

Keep the current behavior compatible until the proper migration is implemented.

## D3. Fix WordContextModal field selection

Inspect:

`src/components/WordContextModal.tsx`

Previous inspection found that it hardcodes:

`fieldKey="it"`

This may cause vocabulary context or explanations to use the wrong language field.

Fix it so that the field key comes from the actual active language or vocabulary context.

Requirements:

- No inappropriate hardcoded field key.
- Preserve current modal behavior.
- Work correctly when the user changes their active field.
- Maintain compatibility with existing vocabulary entries.
- Do not redesign the modal.

## D4. Fix AI Chat loadSessions effect behavior

Inspect the session-loading logic in `AiChatScreen.tsx`.

The current effect may run repeatedly because of unstable dependencies or state updates.

Fix the actual cause.

Requirements:

- Sessions load at the appropriate time.
- No infinite or unnecessary repeated loading loop.
- Avoid stale closures.
- Avoid hiding legitimate dependency changes merely to silence React warnings.
- Preserve session switching and chat history.
- Preserve current UI behavior.

Do not rewrite the entire AI Chat screen.

---

# 8. Implementation Workstream E — Notifications

## E1. Notification tap navigation

Inspect:

- `App.tsx`
- `src/services/notifications.ts`
- Existing React Navigation configuration
- Notification payload construction and handling

Previously, tapping a notification may only produce a console log instead of navigating.

Implement proper navigation through the existing navigation architecture.

Requirements:

- Tapping a notification should open its intended existing destination.
- Handle notifications received when the application is already running.
- Handle the application being opened from a notification when it was in the background.
- Handle cold-start notification launch where supported.
- Validate notification payloads before navigating.
- Avoid navigating before the navigation container is ready.
- Avoid duplicate navigation caused by receiving the same notification more than once.
- Use existing screen names and route structures.
- Do not create unnecessary screens or redesign navigation.

If a notification type has no existing destination, use a sensible existing fallback and document the behavior.

## E2. Respect the user's quest_time setting

The current notification scheduling logic may use a hardcoded 20:30 time.

Change this so that it reads the existing `quest_time` setting from the current settings storage.

Requirements:

- Respect the saved user preference.
- Use the existing application default if no preference is stored.
- Handle invalid or missing values safely.
- Keep existing scheduling behavior otherwise.
- Do not add a new settings table or database migration.

Test that changing the saved quest time changes the scheduled notification time.

---

# 9. Documentation & Limited Cleanup

## A. Update AGENTS.md

Ensure the development instructions reflect the actual current architecture:

- React Navigation v7.
- Existing Expo SDK and package setup.
- Existing navigation structure.
- Current source-code conventions.

Remove or correct instructions that refer to outdated navigation or architecture.

Do not turn this into a complete documentation rewrite.

## B. Update SETUP.md

Document the actual current setup for:

- Installing project dependencies.
- Starting the Expo application.
- Relevant Expo compatibility requirements.
- Building an Android preview APK.
- Existing optional local GPU speech-server setup.

Do not document Package 2 security functionality as already implemented.

Clearly distinguish existing features from future planned features.

## C. Limited dead-code cleanup

Only investigate obvious candidates such as:

- Unused functions in `api.ts`.
- `speechScorer.ts`.
- `dist_test/`.

Before removing anything:

1. Search all imports and references.
2. Check package scripts and build references.
3. Check whether later planned packages depend on the code.
4. Remove only code proven to be unused and safe to remove.

Do not spend excessive time on cosmetic cleanup.

Do not perform broad refactoring just to make the repository look cleaner.

If removal creates risk or consumes unnecessary time, leave the code in place and report it as deferred cleanup.

---

# 10. Engineering Rules

These requirements apply to every workstream.

1. Preserve the existing six-tab application structure.
2. Preserve existing user data and backward compatibility.
3. Make changes incrementally and keep them focused.
4. Reuse existing repository methods and service functions whenever practical.
5. Keep existing public import paths working.
6. Avoid large architectural refactoring.
7. Do not replace an existing feature with a simplified mock implementation.
8. Do not silently remove working features.
9. Do not add new dependencies unless they are actually necessary.
10. Do not implement unrelated enhancements.
11. Do not add new Database schema fields in Package 1.
12. Do not change API authentication or credential storage in Package 1.
13. Do not fabricate test results.
14. Do not hide warnings or failures merely to report a successful build.
15. Do not create a new AI service architecture as part of this package.

If a requested fix reveals an actual dependency on Package 2 or Package 3, implement the independent portion and document the remaining dependency. Do not expand this package automatically.

The goal is a stable, minimal, maintainable implementation—not a complete rewrite.

---

# 11. Verification & Definition of Done

Perform verification after implementation.

## A. Static checks

Run:

- `npx tsc --noEmit`
- `npx expo-doctor`
- Existing lint command if available.
- Existing test command if available.
- Expo configuration validation.

Report the actual exit code and result of every executed command.

Do not claim 21/21 Expo Doctor checks unless the actual result confirms it.

## B. Android build

Establish the EAS preview APK configuration.

Where credentials and build permissions are available, run the Android preview build and verify that the artifact is an installable APK.

If the cloud build cannot run, report precisely why and what configuration work was completed.

## C. iOS regression

Verify that the existing iOS workflow and project configuration remain intact.

Run available local checks and inspect relevant workflow changes.

Do not claim a physical iPhone test was performed unless it actually was.

## D. Functional regression checklist

Verify or provide a reproducible checklist for:

1. App startup and Field Store hydration.
2. Built-in field selection.
3. Custom field selection.
4. Conversation message turn count.
5. Background Pass 2 persistence after leaving and reopening the conversation.
6. AI Chat vocabulary saving.
7. Correct vocabulary metadata.
8. Duplicate prevention.
9. WordContextModal active field selection.
10. AI Chat session loading.
11. Notification navigation.
12. Custom quest notification time.
13. Android application installation and startup.
14. Existing iOS build compatibility.

Clearly distinguish automated verification from manual device verification.

Physical-device testing must not be falsely reported as completed if no device is available.

---

# 12. Final Deliverables

After implementation, provide a structured report containing:

## 1. Implementation Summary

Explain in plain language what was fixed and improved.

## 2. Files Changed

List the modified, added, and deleted files, with a short explanation of each.

## 3. Bug Fix Verification

For each major bug, state:

- What the original problem was.
- What was changed.
- How it was verified.

## 4. Build & Test Results

Provide:

- TypeScript result.
- Expo Doctor result.
- Lint result, if available.
- Test result, if available.
- Android APK build result.
- iOS workflow validation result.

Include actual command outputs or concise logs where useful.

## 5. Remaining Issues

List:

- Anything that could not be completed.
- External blockers.
- Manual device tests still needed.
- Dependencies deliberately deferred to later packages.

## 6. Package 1 Completion Status

Classify each workstream as:

- Completed and verified.
- Implemented but not fully verified.
- Blocked.
- Deferred.

Do not label the entire package complete if critical items remain unverified.

## 7. Recommended Next Step

State whether Package 1 is ready for architectural/code review before Package 2.

Do not automatically start Package 2.

---

# Final Instruction

**Begin implementing Package 1 now.**

Do not stop after producing a plan.

Inspect the repository, preserve existing work, make the in-scope code changes, run the available checks, and provide the final implementation report.

Prioritize the application foundation and critical bug fixes over cosmetic cleanup.

The owner wants DaiDai 2.0 completed efficiently. Avoid unnecessary refactoring, avoid expanding the scope, and do not spend time perfecting minor architectural details that do not materially affect the application.

**Package 1 only. Do not proceed to Package 2 or beyond.**
