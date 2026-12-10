# DaiDai 2.0 — Full App Audit (Bilingual Readiness: `vi` + `en`)

- **Audited Code Baseline:** `fix/gemini-model-fallback` @ [`b8b2c6cba5d9619d24b35122bb2bc4ad6f619a1a`](https://github.com/Mincow271104/Daidai/commit/b8b2c6cba5d9619d24b35122bb2bc4ad6f619a1a) *(contains UX-P1 `e16ab08` + Gemini Free-Tier Fallback Hardening `b8b2c6c`)*
- **Evidence Branch:** `docs/bilingual-readiness-audit` *(branched from `docs/gemini-model-audit-evidence` @ `72046d6d0367f97d74f95af578b47ff79793c96c`)*
- **Audit Scope & PO Decision:** Phase 1 Read-Only Audit under **Option A** (`App Language = vi | en` controls both UI language and DaiDai-authored AI instructions/explanations, while keeping Target Learning Language `zh-TW` separate and never mutating persisted learning data).
- **Methodology:** AST-assisted static inspection (`typescript` Compiler API) + targeted source reads + text/regex searches across `App.tsx`, `app.json`, `src/screens/` (6), `src/components/` (16), `src/constants/` (5), `src/services/` (16), `src/database/` (6), `src/store/` (4), `src/utils/` (10), `src/hooks/` (1), `server/gpu_server.py`, `cloudflare-worker/src/index.ts`, `scripts/run-ai-eval.ts`, and `tests/`.

---

## 1. Entry Point, Navigation & Six-Tab Architecture

- **`index.ts` -> `App.tsx` (`App`):**
  - Renders `<SafeAreaProvider>` -> `<OfflineNotice />` -> `<NavigationContainer>` -> `<Tab.Navigator>` (`initialRouteName` defaults to first `Tab.Screen`: `Conversation`).
  - Bottom tabs (6 fixed routes in exact order):
    1. `Conversation` (`ConversationScreen`, `tabBarLabel: 'Hội thoại'`)
    2. `AiChat` (`AiChatScreen`, `tabBarLabel: 'Trợ lý AI'`)
    3. `Home` (`HomeScreen`, `tabBarLabel: 'Học tập'`)
    4. `Vocab` (`VocabScreen`, `tabBarLabel: 'Kho từ'`)
    5. `Quests` (`QuestScreen`, `tabBarLabel: 'Bài tập'`)
    6. `Field` (`FieldScreen`, `tabBarLabel: 'Ngành nghề'`)
  - Notification deep linking uses `resolveNotificationRoute()` (`src/utils/notificationRouting.ts`) mapped to `'Quests'`, `'Vocab'`, and `'Home'`.
  - **Verification status:** Architecture & tab order inspected in source; physical-device UI rendering remains `NOT TESTED` in Phase 1.

---

## 2. Screen & Component Inventory (23 UI Files)

| Module | Exported Symbol(s) | Parent / Navigation Entry | Modals / Child Components Used | User-Visible Text Source & Language Assumptions | Coverage & Device Need |
|---|---|---|---|---|---|
| `App.tsx` | `App` | App root (`index.ts`) | `OfflineNotice`, `Tab.Navigator` | Hardcoded Vietnamese `tabBarLabel`s (`L138`–`L203`); `'dark'` status bar | Covered by `SIT-01`; no locale switch test |
| `src/screens/ConversationScreen.tsx` | `ConversationScreen` | Tab 1 (`Conversation`) | `FieldPickerModal`, `Modal` (history), `WordContextModal`, `NativeFeedbackModal`, `ApiKeySettingsModal`, `ClickableSentence` | Hardcoded Vietnamese UI + `formatSessionTime()` (`Hôm nay HH:MM` / `DD/MM HH:MM`); displays both `translation_vi` & `translation_en` | Covered by `SIT-04` (logic); UI layout in `en` untested |
| `src/screens/AiChatScreen.tsx` | `AiChatScreen` | Tab 2 (`AiChat`) | `Modal` (session drawer), `WordContextModal`, `ClickableSentence` | Hardcoded Vietnamese UI (`L192` `'Hội thoại mới'`, mode toggles, feedback form) + `toLocaleDateString('vi-VN')` (`L982`) | Covered by `SIT-04`/`package3` (service); UI untested |
| `src/screens/HomeScreen.tsx` | `HomeScreen` | Tab 3 (`Home`) | `Mascot`, `ConfirmCard`, `FlashCard`, `FieldPickerModal`, `ApiKeySettingsModal`, `WordContextModal` | Hardcoded Vietnamese alerts/onboarding/CTA hints; renders `getRandomPhrase(state)` (Vietnamese-only) | Covered by `UX-P1` source check; UI untested |
| `src/screens/VocabScreen.tsx` | `VocabScreen` | Tab 4 (`Vocab`) | `FlashCard`, `TopicPickerModal`, `MoveTopicModal`, `ApiKeySettingsModal` | Hardcoded Vietnamese filter chips (`Tất cả`, `Chưa đến hạn`, `Cần ôn tập`), topic CRUD alerts | Covered by `package3`; UI untested |
| `src/screens/QuestScreen.tsx` | `QuestScreen` | Tab 5 (`Quests`) | `Mascot`, `QuestCard`, `DialogueModal`, `ApiKeySettingsModal`, `AnalyticsBackupModal` | Hardcoded Vietnamese streak, due counters, `Giao tiếp`/`Chuyên ngành` scope tabs, quiz intro | Covered by `SIT-03`; UI untested |
| `src/screens/FieldScreen.tsx` | `FieldScreen` | Tab 6 (`Field`) | `Modal` (add custom field), `ApiKeySettingsModal` | Hardcoded Vietnamese headers, `FIELDS` labels, custom field validation alerts | Covered by `SIT-07`; UI untested |
| `src/components/AnalyticsBackupModal.tsx` | `AnalyticsBackupModal` | Modal from `QuestScreen` | `Modal` | Hardcoded Vietnamese KPI labels, backup export/restore `Alert.alert`s | Covered by `package5` & `SIT-06`; UI untested |
| `src/components/ApiKeySettingsModal.tsx` | `ApiKeySettingsModal` | Gear icon (`Home`, `Conversation`, `Vocab`, `Quests`, `Field`) | `Modal` | Hardcoded Vietnamese BYOK instructions, key test status messages, GPU config, read-only `quest_time`, diagnostics | Covered by `UX-P1` (`quest_time`) & `SIT-02`; UI untested |
| `src/components/ClickableSentence.tsx` | `ClickableSentence` | Nested in `Home`, `Conversation`, `AiChat`, `FlashCard`, `ConfirmCard` | `null` | Hardcoded `'Tra nghĩa'` (`L511`) tooltip button + accessibility hints | Contrast verified in `UX-P1`; `en` width untested |
| `src/components/ConfirmCard.tsx` | `ConfirmCard` | Nested in `HomeScreen` | `WordContextModal`, `TopicPickerModal` | Hardcoded Vietnamese headings (`Xác nhận nội dung...`, `Tiếng Anh:`, `Tiếng Việt:`, `Lưu vào kho`) | Covered by `UX-P1` source check; UI untested |
| `src/components/DialogueModal.tsx` | `DialogueModal` | Modal from `QuestScreen` | `Modal` | Hardcoded Vietnamese scenario UI; turns store both `character_vi`/`character_en` & `opt.vi`/`opt.en`, but JSX renders `.vi` only (`L516`, `L569`, `L667`) | Covered by `package4`; `en` rendering untested |
| `src/components/FieldPickerModal.tsx` | `FieldPickerModal` | Modal from `HomeScreen`, `ConversationScreen` | `Modal` | Hardcoded Vietnamese title/subtitle (`Chọn lĩnh vực chuyên ngành`) + `FIELDS` labels | `UX-P1` indirect; untested |
| `src/components/FlashCard.tsx` | `FlashCard` | Nested in `HomeScreen`, `VocabScreen` | `WordContextModal` | Hardcoded Vietnamese (`Từ tra cứu`, `Hội thoại`, `Phát âm`, `Luyện nói`) + displays `item.vi` | Covered by `UX-P1`; untested |
| `src/components/Mascot.tsx` | `Mascot` | Nested in `HomeScreen`, `QuestScreen` | Visual SVG/image only | `0` strings directly (`App.tsx`/`HomeScreen` pass `phrases.ts` strings) | Visual only |
| `src/components/MoveTopicModal.tsx` | `MoveTopicModal` | Modal from `VocabScreen` | `Modal` | Hardcoded Vietnamese move/create topic alerts & scope tabs | Untested in UI |
| `src/components/NativeFeedbackModal.tsx` | `NativeFeedbackModal` | Modal from `ConversationScreen` | `Modal` | Hardcoded Vietnamese quick-reason chips (`L32`–`L35`) & mic alerts | Covered by `package5` relevance; UI untested |
| `src/components/OfflineNotice.tsx` | `OfflineNotice` | Root banner in `App.tsx` | None | Hardcoded Vietnamese offline & restored strings (`L53`–`L54`) | Covered by `UX-P1` padding test |
| `src/components/QuestCard.tsx` | `QuestCard` | Nested in `QuestScreen` | None | Hardcoded Vietnamese quest-type badges (`L208`–`L219`) & streamlined FSRS rating bar (`Hard` / `Good` / `Easy` labels localized in Vietnamese) | Covered by `package3`; UI untested |
| `src/components/SpeakPractice.tsx` | `SpeakPractice` | Nested in `FlashCard` / modal | None | Hardcoded Vietnamese mic feedback + `toLocaleString()` (`L432`) + `similarity.ts` labels | Covered by `package5` history; UI untested |
| `src/components/TopicPickerModal.tsx` | `TopicPickerModal` | Modal from `ConfirmCard`, `WordContextModal`, `VocabScreen` | `Modal` | Hardcoded Vietnamese create/delete topic alerts & AI auto-suggest label | Untested in UI |
| `src/components/VoiceButton.tsx` | `VoiceButton` | Nested in `HomeScreen`, `ConversationScreen` | None | Hardcoded `'✕ Hủy / Nói lại'` (`L148`), `'Chạm để nói'` (`L152`) | Emerald `#10B981` checked in `UX-P1` |
| `src/components/WordContextModal.tsx` | `WordContextModal` | Modal from `ClickableSentence` callers | `Modal`, `TopicPickerModal` | Hardcoded Vietnamese context explanation labels (`Nghĩa trong câu này`, `Nghĩa thông thường:`) + reads `vi_in_context` / `en_in_context` | `UX-P1` field fix covered by `package1`; UI untested |

---

## 3. Constants, Services, Database, Backends & Tests Overview

- **Constants (`src/constants/`):**
  - `fields.ts`: 11 built-in `FIELDS` have Vietnamese `label` (`Đời sống & Giao tiếp`, etc.) and English `prompt` (`daily life...`, `information technology...`). User custom fields live in `app_settings` (`user_custom_fields`).
  - `topics.ts`: 9 `DEFAULT_TOPICS` have Vietnamese `label` (`Khác`, `Công sở`, etc.), seeded into SQLite `user_topics` on migration!
  - `phrases.ts`: `PHRASES` mascot messages are 100% Vietnamese (`'Sư phụ ơi...'`).
  - `offlinePhrases.ts`: `OFFLINE_PHRASES` ALREADY contains both `vi` and `en` fields alongside `tw`, `pinyin`, and bilingual `keywords`!
  - `scenarios.ts`: `SCENARIOS` ALREADY includes `character_en` / `en` on multiple turns, though `title`, `character_name`, `user_role_name`, and `explanation` are Vietnamese-only.
- **Database & Backup (`src/database/`, `src/services/backupService.ts`):**
  - Schema `user_version = 3` (`LATEST_SCHEMA_VERSION = 3` in `src/database/migrations.ts`). Key/value `app_settings` table requires **no schema migration** to persist `app_language = 'vi' | 'en'`.
  - `backupService.ts` enforces `APP_SETTINGS_ALLOWLIST` + `isValidRestorableSetting()` — adding `'app_language'` to the allowlist requires no bump to `BACKUP_FORMAT_VERSION` (`1`) or `SUPPORTED_BACKUP_SCHEMA_VERSIONS` (`[3]`).
- **Backends (`server/gpu_server.py`, `cloudflare-worker/src/index.ts`):**
  - `cloudflare-worker/src/index.ts`: Dormant prototype (explicitly inactive in BYOK architecture); Vietnamese system prompt + error JSON.
  - `server/gpu_server.py`: Whisper STT + `OpenCC` (`s2twp`). Auth HTTP `401` errors are English (`Unauthorized: ...`); one model-not-loaded JSON fallback (`L320`) is Vietnamese. `FIELD_PROMPTS` is multilingual keyword hints (language-neutral).
- **Platform Config (`app.json`):**
  - `ios.infoPlist.NSMicrophoneUsageDescription` and `NSCameraUsageDescription` are single-language Vietnamese strings; Android permissions rely on OS strings.

---

## 4. Key Audit Findings & Coverage Gaps

1. **Pervasive Service-Layer Vietnamese Coupling:** Not only UI screens/components, but `api.ts` (error throws + all 15 AI prompts + schemas), `notifications.ts` (push copy + Android channel name `'Hạn mức API Key'`), `backupService.ts` (validation errors), `analyticsRepo.ts` (`L247`), `repository.ts` (`L729`, `L1211`, `L1355`, `L1426`), `aiChatUi.ts` (`phrase_role` Vietnamese keyword heuristics), `dialogueSummary.ts`, and `similarity.ts` (`Chuẩn`/`Gần đúng`/`Thử lại`) contain hardcoded Vietnamese user-facing strings or parsing heuristics.
2. **Pre-Existing Bilingual Assets Reduce Migration Risk:** `offlinePhrases.ts`, `WORD_CONTEXT_SCHEMA` (`vi_in_context`/`en_in_context`), `CONVERSATION_TURN_SCHEMA` (`translation_vi`/`translation_en`), `INSTANT_TRANSLATION_SCHEMA`, and `scenarios.ts` (`character_en`/`en`) already carry English fields that are simply ignored by current UI rendering.
3. **Existing Test Coverage:** `npm test` (42 tests/checks across Package 2–5, Stage E SIT, UX-P1, and Gemini Fallback) has **0 tests** for runtime locale switching (`vi` <-> `en`), English AI prompt selection, `app_language` persistence/backup, or narrow-screen English text wrapping.
4. **Known Limitations:** Static AST/regex audit on Windows host; zero live Gemini calls executed; zero iOS/Android physical-device or simulator screenshots captured.
