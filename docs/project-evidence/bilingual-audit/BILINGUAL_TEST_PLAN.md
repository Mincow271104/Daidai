# DaiDai 2.0 — Bilingual Verification & Test Plan (`vi` + `en`)

Verification plan designed for future implementation stages (B1–B4). **No tests from this plan were added or executed during Phase 1 (read-only audit).** Mocked transport only — never run live Gemini calls from automated tests.

---

## 1. Automated Unit & Integration Test Matrix (To Implement Later)

| Test ID | Target Scope | Concrete Assertions Required |
|---|---|---|
| `BL-01` | **i18n Dictionary & Parity (`src/i18n/`)** | Every key in `vi` dictionary exists in `en` dictionary and vice versa (100% recursive key parity); zero missing `{{param}}` placeholders; English plural helper handles `0`, `1`, `2+`. |
| `BL-02` | **Locale Store, Persistence & Cold Restart** | Covers all 12 install/upgrade scenarios: (1) fresh install + OS `en` -> `'en'`; (2) fresh install + OS `vi` -> `'vi'`; (3) fresh install + unsupported OS `'ja'` -> `'vi'`; (4) existing v3 w/o `app_language` -> `'vi'`; (5) existing v3 w/ `app_language = 'en'` -> `'en'`; (6) historical v1/v2 upgrade -> `'vi'` (or saved pref); (7) `user_version = 0` w/ legacy app tables -> `'vi'` (never OS detect); (8) `user_version = 0` w/o `app_settings` but other app tables -> `'vi'` (never OS detect); (9) existing initialized DB w/ empty `vocabulary`/`conversation_*` -> `'vi'` (or saved pref); (10) partial/corrupt DB or `initDatabase()` failure -> safe `'vi'`; (11) recreated DB w/ surviving SecureStore key -> `'vi'`; (12) manual switch + cold restart -> persists chosen locale ignoring OS locale. |
| `BL-03` | **Zero Mutation of User Data on Locale Switch** | Snapshot `vocabulary`, `fsrs_state`, `quest_history`, `conversation_sessions`, `conversation_messages`, `ai_chat_sessions`, `ai_chat_messages`, `user_topics`, and `user_custom_fields` (row counts, checksums, and text columns) before/after switching `'vi' -> 'en' -> 'vi'` -> exact byte-for-byte equality. |
| `BL-04` | **Backup & Restore Compatibility** | Export includes `'app_language'`; restore rejects invalid `'app_language'` values (`'jp'`) while preserving valid `'en'`/`'vi'` and hydrating `useLocaleStore`; legacy v3 backup without `'app_language'` restores cleanly without error. |
| `BL-05` | **AI Prompt Selection & `zh-TW` Invariant (`api.ts`)** | Mocked `callGemini` captures outbound `system_instruction` and user prompt for all 15 workflows under `'vi'` and `'en'`: verify instruction language matches `appLanguage` while `SYSTEM_INSTRUCTION` / `CHINESE_SPEECH_SYSTEM_INSTRUCTION` / schemas continue enforcing `zh-TW` Traditional Chinese + Pinyin; verify `analyzeText`/`sendAiChatMessage`/`translateInstantFirstPass`/`explainWordInContext` return valid structured outputs in `'en'`. |
| `BL-06` | **In-Flight Locale Race Protection** | Start `translateInstantFirstPass` (or Reasoning Pass 1) under `'vi'`, toggle `appLanguage` to `'en'` before Pass 2 resolves -> Pass 2 executes cleanly under captured `'vi'` without schema mismatch or mixed-locale prompt corruption. |
| `BL-07` | **`ai_cache` Isolation & `aiChatUi` Dual-Locale Parsing** | Same word looked up via `explainWordInContext` in `'vi'` then `'en'` triggers separate cache keys (no stale Vietnamese leak); `resolvePhraseRole()` classifies English `'analysis'`, `'quote'`, `'recommended'`, `'vocab'` replies accurately when `phrase_role` omitted. |
| `BL-08` | **Service Errors & Formatting Parity** | `callGemini` (`400`, `401`, `403`, `429`, `503`, offline) and `backupService` validation errors emit English messages in `'en'` and Vietnamese in `'vi'` with zero raw provider JSON; `formatSessionTime()` & `formatShortDate()` emit `'Today HH:MM'` / `'en-US'` vs `'Hôm nay HH:MM'` / `'vi-VN'`. |
| `BL-09` | **Notifications Across Locale Switch** | Toggling `'vi' -> 'en'` invokes `syncAllSmartNotifications()` and schedules English titles/bodies for `evening_quest`, `streak_saver`, and `morning_phrase`, keeping `tw_traditional` and `pinyin` intact; notification routing (`'Quests'`, `'Vocab'`, `'Home'`) remains unchanged. |
| `BL-10` | **Static Catalogs (`FIELDS`, `DEFAULT_TOPICS`, `SCENARIOS`, `OFFLINE_PHRASES`)** | Built-in `FIELDS` and `DEFAULT_TOPICS` keys resolve to English labels in `'en'` while custom user topics/fields stay verbatim; `OFFLINE_PHRASES` renders `.en` in `'en'` and `.vi` in `'vi'`; `DialogueModal` renders `character_en`/`opt.en` when `'en'`. |

---

## 2. Regression Gates (Required After Every Stage)

- `npm test` (must pass all Package 2–5, Stage E SIT, UX-P1, Gemini Fallback, AND new Bilingual tests with `0` failures)
- `python tests/test_gpu_auth.py` & `python tests/test_gpu_server_concurrency.py`
- `npx tsc --noEmit`
- `npx expo-doctor` (`21/21`)
- `npx expo config --type public`
- `npx expo install --check`
- `git diff --check` & secret scan

---

## 3. Physical-Device & Narrow-Screen Verification Matrix (PO Acceptance — Later)

| Device / Viewport | Checks Required (`vi` and `en`) |
|---|---|
| **Notched / Dynamic Island iPhone (Portrait + Landscape)** | 6 tab bar labels fit without ellipsis clipping (`Chat`, `AI Tutor`, `Learn`, `Vocab`, `Quests`, `Fields`); `OfflineNotice` wraps cleanly; Settings `App Language` toggle persists across force-quit; iOS mic permission prompt matches device/locale config if localized. |
| **Narrow Android Phone (~360dp width)** | `VocabScreen` 3 filter chips (`All`, `Due`, `Not Due`), `QuestCard` FSRS rating bar (`Hard`, `Good`, `Easy`), `ConfirmCard` sentence + meaning + term pills, `DialogueModal` English roleplay options & explanations, and `ApiKeySettingsModal` layout show zero clipping/overlap. |
| **Live Sanity (Optional PO Device Run)** | Send 1 AI Chat question & 1 Conversation turn in `en` mode while learning Traditional Chinese -> verify UI + explanations are natural English, Chinese remains 100% Traditional Taiwanese Mandarin + Pinyin, and previously saved `vi` vocabulary remains untouched. |
