# DaiDai 2.0 — Final Architecture Blueprint (Round 3 Consolidated)

## 1. Architecture Overview

DaiDai 2.0 is an upgrade of the existing Taiwanese Mandarin learning mobile application (`daidai-app/`) built with:
- **Framework:** React Native + Expo SDK 57 + TypeScript
- **Navigation:** React Navigation v7 (`@react-navigation/bottom-tabs`) with six tabs: `Conversation`, `AiChat`, `Home`, `Vocab`, `Quests`, `Field`
- **State Management:** Zustand (`fieldStore`, `scrollLockStore`)
- **Local Persistence:** SQLite (`expo-sqlite`) with FSRS scheduling (`ts-fsrs`)
- **AI Backend:** Direct Gemini BYOK (Bring Your Own Key) as the primary transport; `cloudflare-worker/` retained as a dormant prototype
- **Optional Speech Server:** Local/LAN/tunnel FastAPI + Faster-Whisper server (`server/gpu_server.py`)

## 2. Main Modules

- `App.tsx` — Database initialization, store hydration, notification permissions/sync, notification tap navigation, and 6-tab `NavigationContainer`.
- `src/screens/` — `ConversationScreen`, `AiChatScreen`, `HomeScreen`, `VocabScreen`, `QuestScreen`, `FieldScreen`.
- `src/components/` — Reusable UI modals and components (`FieldPickerModal`, `WordContextModal`, `ClickableSentence`, `NativeFeedbackModal`, `ApiKeySettingsModal`, `OfflineNotice`).
- `src/services/` — `api.ts` (Gemini & speech transport), `notifications.ts` (smart reminders), `network.ts` (connectivity listener).
- `src/database/` — `schema.ts` (SQLite schema & seed data), `repository.ts` (CRUD, FSRS, sessions, settings, custom fields).
- `src/store/` — `fieldStore.ts`, `scrollLockStore.ts`.
- `server/gpu_server.py` — Optional Python FastAPI + Faster-Whisper transcription server.

## 3. AI Request Flow

1. User triggers translation, AI chat, word lookup, or quest generation from a screen.
2. Connectivity is checked via `ensureOnline()`.
3. Requests go directly from the client to the Gemini API using the user's BYOK key (to be migrated to `expo-secure-store` + `x-goog-api-key` header in Package 2).
4. Structured JSON responses are parsed and persisted to SQLite (`vocabulary`, `conversation_messages`, `ai_chat_messages`, `fsrs_state`).

## 4. Speech Processing Flow

1. Audio is recorded via `useRecorder` (`expo-audio`).
2. If an optional local GPU server URL is configured and reachable, audio is sent to `server/gpu_server.py` for Faster-Whisper transcription (Bearer authentication planned in Package 2 for remote/LAN/tunnel access).
3. Otherwise, audio is sent to Gemini for transcription/translation.

## 5. Conversation Flow

1. **Pass 1 (Instant):** Audio/text is transcribed and translated (`spoken_text`, `translation_tw`, `translation_vi`, `translation_en`, `pinyin`, initial `chunks`) and saved via `insertConversationMessage` (which updates the session `turn_count` once).
2. **Pass 2 (Background):** `analyzeBackgroundSecondPass` extracts deeper `chunks`, `terms`, and `natural_note`, updating both React state and the existing `conversation_messages` record in SQLite.

## 6. Database & Migration Strategy

- **Package 1:** Uses existing SQLite tables and columns only (no ad-hoc schema changes).
- **Package 3:** Introduces versioned, idempotent `PRAGMA user_version` migrations handling partially upgraded legacy databases, `phrase_role`, `distractors_json`, composite deduplication (`normalized_key` without global unique index), and unified FSRS due-count predicates (`fsrs_state.next_review <= now` OR latest `quest_history.is_correct = 0`).

## 7. Security Model

- **Primary Model:** BYOK (Bring Your Own Key) accepted for this academic project.
- **Package 2 Upgrades (Planned):** Migrate API keys from SQLite to `expo-secure-store` (one entry per key with verified read-back before clearing legacy SQLite keys), use `x-goog-api-key` HTTP header, remove `EXPO_PUBLIC_GEMINI_API_KEY` client fallback, and enforce Bearer authentication on LAN/tunnel connections to `server/gpu_server.py`.
- **Dormant Prototype:** `cloudflare-worker/` remains dormant unless full user auth and abuse protection are added.

## 8. Five Implementation Packages

1. **Package 1 — App Foundation & Core Fixes:** Expo SDK 57 compatibility, Android APK `eas.json`, Field Store startup hydration, custom fields in picker, Conversation `turn_count` & Pass 2 persistence, AI Chat vocab/session/modal fixes, notification navigation & `quest_time`, docs & dead-code cleanup.
2. **Package 2 — Security, BYOK, SecureStore & Local GPU Auth** *(Planned)*
3. **Package 3 — Database Migration, Automated Testing, FSRS & Offline Quiz Engine** *(Planned)*
4. **Package 4 — Speech Processing Reliability, Context-Aware Conversation & Roleplay** *(Planned)*
5. **Package 5 — Learning Analytics, Vocabulary Backup, Pronunciation History & Final Evaluation** *(Planned)*

## 9. Deferred Features

- Multi-user authentication & production backend proxy (`cloudflare-worker/`).
- Automated acoustic tone/pronunciation grading beyond ASR/AI text feedback.
- Unnecessary architectural rewrites (e.g., migrating away from React Navigation v7 or Zustand).
