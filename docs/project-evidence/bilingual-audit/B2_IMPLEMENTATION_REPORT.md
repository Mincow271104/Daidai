# DaiDai 2.0 — Package B2 Implementation Report

- **Code Branch & Commit SHA:** `feature/bilingual-b2-ui-localization` @ [`776a16781daa5bd7b4438cab441d243e0fffcde1`](https://github.com/Mincow271104/Daidai/commit/776a16781daa5bd7b4438cab441d243e0fffcde1)
- **Final Hardening Commit SHA:** `fix/bilingual-b2-final-hardening` @ [`3969932ba18c9badd497e24bd10942c8ce3bcc3e`](https://github.com/Mincow271104/Daidai/commit/3969932ba18c9badd497e24bd10942c8ce3bcc3e) *(see [B2_FINAL_HARDENING_REPORT.md](./B2_FINAL_HARDENING_REPORT.md))*
- **Base B1 Commit SHA:** `feature/bilingual-b1-foundation` @ [`44bc782e4cbc5b445f7a73194e3c194d2bae5b9c`](https://github.com/Mincow271104/Daidai/commit/44bc782e4cbc5b445f7a73194e3c194d2bae5b9c)
- **Status:** **IMPLEMENTED & AUTOMATED-VERIFIED** *(B3 AI prompt/cache localization and B4 native IPA/APK builds & physical-device QA remain deferred).*

---

## 1. Problem Context & B2 Objectives

Package B1 established the headless `vi` | `en` App Language state, Option D persistence (`app_settings.app_language`, defaulting conservatively to `'vi'` without OS-locale auto-detection), startup hydration gate, and restore-locale synchronization. Package B2 builds the complete user-facing bilingual experience on top of B1 without mutating Traditional Chinese (`zh-TW`) learning data, Pinyin, user-generated content, or persisted Vietnamese gloss columns.

---

## 2. Architecture & Delivered Work Packages

1. **B2.1 — Typed Bilingual Dictionary & Runtime Decoupling (`src/i18n/vi.ts`, `src/i18n/en.ts`, `src/i18n/index.ts`, `src/i18n/runtime.ts`):**
   - Zero external i18n dependencies added.
   - `vi.ts` defines the canonical nested key shape; `en.ts` is strictly type-checked against `DeepStringRecord<typeof vi>`.
   - `translate()`, `translatePlural()` (explicit `0`, `1`, `2+` handling), `t()`, `tPlural()`, and `useTranslation()` provide centralized interpolation and immediate React re-rendering via `useLocaleStore`.
   - Unknown keys return `[missing:<lang>:<key>]` and never silently fall back to Vietnamese under English mode.
   - `runtime.ts` decouples non-React services (`backupService`, `quotaTracker`, `notifications`, `analyticsRepo`, `similarity`, `dialogueSummary`) from `zustand` so standalone Node security/database test harnesses run without extra mocks.
2. **B2.2 — App Language Selector (`src/components/ApiKeySettingsModal.tsx`, `src/utils/localeSettingsFlow.ts`):**
   - Placed at the top of `ApiKeySettingsModal.tsx` (accessible from 5 of 6 main tabs via the header ⚙️ button) above Auto-Speak, Smart Notifications, and Gemini API Keys.
   - `Tiếng Việt` / `English` segmented selector guarded against rapid concurrent taps (`switchingLang`), persists via `useLocaleStore.getState().setAppLanguage()`, surfaces localized error alerts on persistence failure without falsifying state, and triggers `syncAllSmartNotifications()` via `selectAppLanguageWithSync()` without re-requesting permissions or sending test notifications.
3. **B2.3 & B2.4 — Root Navigation, 6 Main Screens & 16 Reusable Components:**
   - Localized all 6 bottom-tab labels in `App.tsx` while keeping route names unchanged.
   - Localized all 6 screens (`HomeScreen.tsx`, `VocabScreen.tsx`, `FieldScreen.tsx`, `QuestScreen.tsx`, `AiChatScreen.tsx`, `ConversationScreen.tsx`) and all reusable UI components (`ApiKeySettingsModal`, `AnalyticsBackupModal`, `DialogueModal`, `QuestCard`, `ConfirmCard`, `WordContextModal`, `FlashCard`, `SpeakPractice`, `NativeFeedbackModal`, `TopicPickerModal`, `MoveTopicModal`, `FieldPickerModal`, `OfflineNotice`, `VoiceButton`, `ClickableSentence`; `Mascot` renders parent-localized strings).
   - Preserved Traditional Chinese partner prompts (`點擊說話...`, `結束`) on the inverted split-screen partner half in `ConversationScreen.tsx`.
4. **B2.5 — Static Catalog Localization (`src/constants/{fields,topics,phrases,offlinePhrases,scenarios}.ts`):**
   - Built-in field, topic, mascot, and scenario labels resolve by stable key via dictionaries while leaving SQLite IDs, custom fields, custom topics, custom scenarios, `zh-TW`, and Pinyin untouched.
   - `OFFLINE_PHRASES` (`56` entries) all provide both `vi` and `en` alongside invariant `tw`/`pinyin`.
5. **B2.6 — App-Facing Service Errors & Labels:**
   - Localized user-facing messages in `backupService.ts`, `backupRestoreFlow.ts`, `network.ts`, `useRecorder.ts`, `analyticsRepo.ts`, `similarity.ts`, `dialogueSummary.ts`, `notifications.ts`, and `quotaTracker.ts`.
   - Business logic, SHA-256 verification, error classification, and AI prompt/response handling in `api.ts` remain untouched.
6. **B2.7 — Locale-Aware Date & Time Formatting (`src/i18n/format.ts`):**
   - Explicit `APP_LOCALE_TAG` mapping (`vi -> vi-VN`, `en -> en-US`) with `formatTime`, `formatDate`, `formatDateTime`, and `formatRelativeSessionTime` (`Hôm nay HH:MM` / `Today HH:MM`, safe `'—'` fallback on invalid timestamps).
   - Replaced hardcoded `vi-VN` in `AiChatScreen.tsx`, hardcoded `Hôm nay` in `ConversationScreen.tsx`, and OS-dependent `toLocaleString()` in `SpeakPractice.tsx`.
7. **B2.8 — Scheduled Notifications & Android Channel (`src/services/notifications.ts`, `src/services/quotaTracker.ts`):**
   - Localized `evening_quest`, `streak_saver`, `morning_phrase`, `test`, and `quota_warning` titles/bodies plus Android `'quota-warnings'` channel name while preserving dynamic `tw_traditional` and `pinyin`.
   - `syncAllSmartNotifications()` cancels only DaiDai-managed notification types and preserves unrelated notifications.
8. **B2.9 — iOS Permission Localization Config (`app.json`):**
   - Added Expo SDK 57 `expo.locales` entries for `vi` and `en` (`NSMicrophoneUsageDescription`, `NSCameraUsageDescription`).
   - Note: iOS native permission prompt language is controlled by iOS/OS language at native build/runtime rather than DaiDai's runtime App Language selector.

---

## 3. What B2 Does NOT Implement (Deferred)

- **B3 (Deferred):** Gemini system instructions / prompts across all 15 `callGemini` workflows, AI JSON output language contracts, `resolvePhraseRole()` English semantic parsing, `ai_cache` locale key isolation, and invocation-time locale snapshots.
- **B4 (Deferred):** Native iOS IPA / Android APK builds, `InfoPlist.strings` build verification, and physical-device / simulator visual layout & runtime QA.
