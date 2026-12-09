# Package 1 Prompt — App Foundation & Core Fixes

> **Note:** Preserved from the Package 1 implementation request issued to Gemini Hydrogen 4.

## Summary of Assigned Scope & Boundaries

- **Included in Package 1:**
  - Expo SDK 57 compatibility and `app.json` configuration fixes (`npx expo-doctor`).
  - Android APK build configuration (`eas.json` with `preview` APK profile) while preserving `.github/workflows/build-ios.yml`.
  - Application startup `useFieldStore` hydration (`App.tsx`) and custom fields in `FieldPickerModal.tsx`.
  - Conversation `turn_count` deduplication and background Pass 2 persistence using existing `conversation_messages` columns.
  - AI Chat `handleSaveToVocab()` metadata (`scope`, `kind`, `topic`, `vi`) and duplicate prevention, `WordContextModal` active field (`useFieldStore`), and `loadSessions` effect dependency fix.
  - Notification tap navigation (`NavigationContainer` ref, foreground/background/cold-start, payload validation, deduplication) and `quest_time` setting in `scheduleEveningQuest`.
  - `AGENTS.md` and `SETUP.md` updates, plus removal of verified unused dead code (`src/utils/speechScorer.ts`, `dist_test/`, unused `translateConversationTurn` import).
- **Explicitly Excluded (Deferred to Packages 2–5):**
  - `expo-secure-store`, `x-goog-api-key` header, `.env` key-path removal, local GPU Bearer auth (Package 2).
  - `PRAGMA user_version` migrations, `phrase_role` DB column, `distractors_json`, `normalized_key`, FSRS rating redesign (Package 3).
  - Speech preset benchmarking, 2-turn conversation context, roleplay expansion (Package 4).
  - Analytics dashboard, backup/restore, pronunciation history (Package 5).
