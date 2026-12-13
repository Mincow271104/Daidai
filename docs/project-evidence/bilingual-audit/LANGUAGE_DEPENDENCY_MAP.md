# DaiDai 2.0 — Language Dependency Map

Cross-layer dependency trace showing how language currently flows (or is implicitly coupled to Vietnamese) across UI, state, AI pipelines, persistence, notifications, formatting, and backends in `fix/gemini-model-fallback` (`b8b2c6cba5d9619d24b35122bb2bc4ad6f619a1a`).

> **Stage B3 Implementation Note (`feature/bilingual-b3-ai-localization` @ `6259b61`):** Couplings #1 (`ai_cache` key isolation -> `b3:v1:<lang>:*`), #2 (`aiChatUi.ts` `resolvePhraseRole()` EN+VI indicators), #3 (invocation-time `snapshotLang()` / `requestLang` passed through Pass 1 -> Pass 2), #4 (`api.ts` `taggedError()` localized messages + preserved `API Key` alert trigger), and #6 (English-safe quiz routing in `offlineQuiz.ts` / `generateQuests` / `generateSentenceQuests` / `QuestCard.tsx` without mutating legacy `vocabulary.vi`) have been **resolved and automated-verified in Package B3**. Sections below preserve the original Phase 1 discovery map for architectural traceability alongside [B3_IMPLEMENTATION_REPORT.md](./B3_IMPLEMENTATION_REPORT.md) and [B3_CACHE_LOCALIZATION_MATRIX.md](./B3_CACHE_LOCALIZATION_MATRIX.md).

---

## 1. End-to-End Flow Trace & Language Coupling Points

```text
[UI Action / Screen]
  ├── App.tsx (tabBarLabel='Hội thoại', etc.) & OfflineNotice.tsx (Vietnamese banner)
  ├── Screens (Home / Conversation / AiChat / Vocab / Quests / Field)
  │     └── Hidden coupling: hardcoded Vietnamese labels, filters ('Cần ôn tập'), dates ('vi-VN', 'Hôm nay HH:MM')
  ▼
[Zustand Stores & Hooks]
  ├── fieldStore.ts (caches 'field' key only; getField() maps key -> Vietnamese FIELDS.label)
  ├── vocabularyStore.ts, mascotStore.ts, scrollLockStore.ts (no locale state today)
  └── useRecorder.ts (hardcoded Vietnamese mic permission Alert L183-184)
  ▼
[AI / Service Pipeline (src/services/api.ts)]
  ├── BYOK Auth & Routing (secureKeys.ts -> x-goog-api-key -> modelCapabilities.ts -> geminiTransport.ts) [Language-neutral]
  ├── Model Pool, Fallback, 429 & Cooldown (api.ts) [Logic neutral; ALL user-facing Error throws are Vietnamese strings!]
  ├── Local GPU Whisper (gpuDiscovery.ts -> gpu_server.py) [STT language-neutral; L320 error JSON is Vietnamese]
  ├── Prompt Builders (api.ts + conversationContext.ts) [Inject Vietnamese system rules + field.prompt]
  ├── AI Cache (ai_cache in SQLite / repository.ts) [⚠️ CRITICAL: cache keys do NOT include appLanguage!]
  ├── Parsers & Guardrails (validators.ts, guardrails.ts, aiChatUi.ts)
  │     └── ⚠️ HIDDEN COUPLING: aiChatUi.ts resolvePhraseRole() inspects Vietnamese phrases!
  ▼
[Persistence & Backup (SQLite v3 + backupService.ts)]
  ├── app_settings (key/value) -> stores 'field', 'quest_time', 'ai_chat_mode', etc. (NO 'app_language' key yet)
  ├── APP_SETTINGS_ALLOWLIST (backupService.ts) -> would drop unknown 'app_language' unless allowlisted!
  ├── Seeds (migrations.ts) -> user_topics.label & offline_phrases seeded once; OFFLINE_PHRASES already has en + vi!
  └── User Data (vocabulary, conversation_messages, ai_chat_messages, quest_history) -> NEVER mutate on locale switch
  ▼
[Notifications & Deep Links]
  ├── notifications.ts -> Vietnamese titles/bodies + random/due vocab embedded AT SCHEDULE TIME
  ├── quotaTracker.ts -> Vietnamese quota warning push title/body
  └── notificationRouting.ts -> Route keys ('Quests', 'Vocab', 'Home') [Language-neutral]
```

---

## 2. Hidden Vietnamese Couplings & Silent Failure Modes Discovered

1. **`ai_cache` Key Collision Across Locales (`src/services/api.ts` + `src/database/repository.ts`):**
   - Cached AI responses (e.g., `explainWordInContext`, `analyzeChunks`, conversation caches) do NOT include `appLanguage` in the cache key. If a user switches `vi` -> `en` and looks up the same word/phrase, a stale `vi`-authored `ai_cache` response would be served instead of `en` unless `appLanguage` is part of transient `ai_cache` keys.
2. **`aiChatUi.ts` `resolvePhraseRole()` Keyword Heuristics (`src/utils/aiChatUi.ts:75-115`):**
   - When Gemini omits `phrase_role` in JSON, `resolvePhraseRole()` falls back to matching Vietnamese substrings (`'không hẳn là sai ngữ pháp'`, `'ít tự nhiên'`, `'chồng chéo'`, `'phân tích vai trò'`). If AI Chat replies in English (`content`), this heuristic silently fails and misclassifies `'analysis'`/`'quote'`/`'recommended'` responses as `'vocab'`.
3. **In-Flight Async Request Locale Race (`ConversationScreen`, `HomeScreen`, `AiChatScreen`):**
   - Pass 1/Pass 2 (`translateInstantFirstPass` -> `analyzeBackgroundSecondPass`) and Reasoning Mode (Pass 1 -> Pass 2) take 1–5s asynchronously. If the user toggles `appLanguage` mid-flight, the request MUST capture `const requestLang = getAppLanguage()` at invocation time so Pass 2 / UI rendering stays consistent with Pass 1 instead of mixing half-`vi`/half-`en` prompts or crashing parser assertions.
4. **Error Throws Coupled Inside `try/catch` (`src/services/api.ts`, `backupService.ts`, `repository.ts`):**
   - Non-retryable `api.ts` error strings (`400`, `401`, `403`, `429`, `503` all-fail, network offline) and `backupService.ts` checksum/JSON errors (`L214`–`L272`) are constructed as final Vietnamese `Error.message` strings directly displayed in `Alert.alert(..., err.message)` across screens.
5. **Hardcoded `'vi-VN'` Date & Time Formatting (`AiChatScreen.tsx:982`, `ConversationScreen.tsx:50-67`):**
   - `AiChatScreen` hardcodes `.toLocaleDateString('vi-VN', ...)`; `ConversationScreen` hardcodes `'Hôm nay HH:MM'` and `DD/MM`; `SpeakPractice.tsx:432` calls `.toLocaleString()` (OS-dependent!).
6. **Hardcoded Vietnamese Meaning Dependencies in Quiz Generators (`api.ts:3223-3552`, `offlineQuiz.ts`):**
   - `generateQuests` (`tw_to_vi`), `generateSentenceQuests`, `DEFAULT_FILLER_META`, `repository.getOtherVietnameseMeanings()`, and `offlineQuiz.ts` assume `.vi` is always the learner's UI language. Legacy `vocabulary` rows only store `vi` and `original_term` (English/Vietnamese input), with no separate persisted `meaning_en` column on `vocabulary`.
7. **Built-in Constants Seeded Into SQLite (`migrations.ts` + `topics.ts` + `fields.ts`):**
   - `DEFAULT_TOPICS` (`key` + Vietnamese `label`) is seeded into SQLite `user_topics`. Rendering topic names via `getTopic(key, lang)` MUST prefer localized label for known `is_default` / built-in keys (`other`, `work`, `daily`, ...) rather than reading stale Vietnamese `label` strings from the DB row, while preserving user-created custom topic names verbatim! Same pattern for `FIELDS` (`daily`, `it`, ...) vs `customFields`.
8. **`notification` Channel & Scheduling Copy (`notifications.ts`):**
   - Scheduled `evening_quest`, `streak_saver`, and `morning_phrase` notifications bake Vietnamese strings into OS pending notifications at scheduling time (`App.tsx` startup + settings updates + quest completion). Switching `appLanguage` requires calling `syncAllSmartNotifications()` so queued notifications update immediately!
   - Android channel name `'Hạn mức API Key'` (`notifications.ts:309`) is set when the channel is created; re-calling `setNotificationChannelAsync` updates the channel display name on Android.
9. **OS-Level Info.plist Permission Strings (`app.json`):**
   - `ios.infoPlist.NSMicrophoneUsageDescription` and `NSCameraUsageDescription` are baked into native iOS builds (`expo prebuild`) and cannot change dynamically at runtime without Expo's `locales` build-time `InfoPlist.strings` configuration.
