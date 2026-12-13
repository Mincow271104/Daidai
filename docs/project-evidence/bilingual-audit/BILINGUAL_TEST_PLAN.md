# DaiDai 2.0 — Bilingual Verification & Test Plan (`vi` + `en`)

Verification plan designed for future implementation stages (B1–B4). **No tests from this plan were added or executed during Phase 1 (read-only audit).** Mocked transport only — never run live Gemini calls from automated tests.

---

## 1. Automated Unit & Integration Test Matrix (To Implement Later)

| Test ID | Target Scope | Concrete Assertions Required |
|---|---|---|
| `BL-01` | **i18n Dictionary & Parity (`src/i18n/`)** | Every key in `vi` dictionary exists in `en` dictionary and vice versa (100% recursive key parity); zero missing `{{param}}` placeholders; English plural helper handles `0`, `1`, `2+`. |
| `BL-02` | **Option D Locale Default, Persistence & Cold Restart *(Planned)*** | Covers all 14 Option D persistence/fallback cases: (1) new install, OS `en`, no saved pref -> `'vi'`; (2) new install, OS `vi`, no saved pref -> `'vi'`; (3) new install, unsupported OS, no saved pref -> `'vi'`; (4) existing v3, no saved pref -> `'vi'`; (5) existing v3, saved `'en'` -> `'en'`; (6) existing install, saved `'vi'` -> `'vi'`; (7) historical v1/v2 upgrade, no saved pref -> `'vi'`; (8) historical upgrade w/ valid saved pref -> preserve saved value; (9) empty learning tables, no saved pref -> `'vi'`; (10) `user_version = 0` w/ legacy app tables -> `'vi'` (never OS detect); (11) partial/corrupt DB or settings read failure -> safe in-memory `'vi'` (no persistence claim); (12) DB recreated after prior use, no recoverable pref -> `'vi'`; (13) valid `'en'` pref followed by OS locale change -> remain `'en'`; (14) manual language change followed by cold restart -> preserve manually selected value. |
| `BL-03` | **Zero Mutation of User Data *(Planned)*** | Snapshot `vocabulary`, `fsrs_state`, `quest_history`, `conversation_*`, `ai_chat_*`, `user_topics`, `user_custom_fields` before/after `'vi' -> 'en' -> 'vi'` -> byte-for-byte equality; Learning Language (`zh-TW`) remains independent. |
| `BL-04` | **Backup & Restore Compatibility *(Planned)*** | (15) Legacy backup omits `app_language` -> does not erase valid local preference; (16) backup with valid `app_language = 'en'` -> restores per `backupService.ts` semantics + hydrates `useLocaleStore`; (17) backup with invalid value (`'jp'`) -> does not overwrite valid local preference. |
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

---

## B2 Automated Execution Status (`776a167` + Final Hardening `3969932`)

- **Executed & Passed:** `tests/bilingual_b2_ui_test.mjs` (`9/9` PASS), `tests/bilingual_b2_final_hardening_test.mjs` (`5/5` PASS covering `H1.1`–`H1.3` real `syncAllSmartNotificationsDetailed` partial/total failure + non-stale alert language, `H2` `CFBundleAllowMixedLocalizations: true`, and `H3` timestamp `0` contract), plus `tests/bilingual_b1_foundation_test.mjs` (`7/7`), `npm test` (all suites), Python GPU suites (`7/7`, `4/4`), `tsc`, `expo-doctor` (`21/21`), and `expo config --type public`.

## B3 Automated Execution Status (`feature/bilingual-b3-ai-localization` @ `6259b61`)

- **Executed & Passed (`B3_TEST_REPORT.md`):** `tests/bilingual_b3_ai_localization_test.mjs` (`8/8` PASS covering `B3-01`–`B3-08`: `B3-01` all AI workflows in `vi`/`en` + invariant `zh-TW`/Pinyin, `B3-02` backward-compatible parsing & paired `vi`/`en` non-swapping, `B3-03` Reasoning Pass 2 & Conversation Pass 2 mid-flight locale protection, `B3-04` strict `b3:v1:<lang>:*` `ai_cache` isolation + neutral `topic_clf:*`, `B3-05` dual-locale `resolvePhraseRole()` & `getPhraseBadgeInfo()` + `dialogueSummary.ts` suppression of legacy `.vi`, `B3-06` localized API errors preserving `API Key` alert & 429 retry rules, `B3-07` English-mode quiz safety keeping legacy SQLite rows untouched, `B3-08` B1 Option D default `vi` & backup compatibility), plus full `npm test`, `npm run test:sit:01`, `npm run test:sit:06`, Python GPU suites (`7/7`, `4/4`), `tsc`, `expo-doctor` (`21/21`), `expo config --type public`, `expo install --check`, Ubuntu CI Run [`49078767260`](https://github.com/Mincow271104/Daidai/actions/runs/49078767260) (`completed / success`), and secret/diff hygiene.
- **Planned / Deferred (B4):** Live Gemini API calls (`run-ai-eval.ts --live`), native IPA/APK builds, and physical-device QA remain unexecuted.
