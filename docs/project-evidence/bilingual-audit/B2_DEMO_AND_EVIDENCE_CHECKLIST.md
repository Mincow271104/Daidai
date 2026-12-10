# DaiDai 2.0 — Package B2 Demo & Evidence Checklist

- **Code Branch & Commit:** `feature/bilingual-b2-ui-localization` @ [`776a16781daa5bd7b4438cab441d243e0fffcde1`](https://github.com/Mincow271104/Daidai/commit/776a16781daa5bd7b4438cab441d243e0fffcde1)
- **Final Hardening Branch & Commit:** `fix/bilingual-b2-final-hardening` @ [`3969932ba18c9badd497e24bd10942c8ce3bcc3e`](https://github.com/Mincow271104/Daidai/commit/3969932ba18c9badd497e24bd10942c8ce3bcc3e)

---

## 1. Automated Evidence Captured Now

| Evidence Item | Status | Reference |
|---|---|---|
| B2 implementation commit & diff | **CAPTURED** | `feature/bilingual-b2-ui-localization` @ `776a167` |
| Focused B2 suite (`BL-01`–`BL-09`, `9/9` PASS) | **CAPTURED** | `tests/bilingual_b2_ui_test.mjs` (`T-B2-01` in `B2_TEST_REPORT.md`) |
| B2 final hardening commit & diff (`H1`–`H3`) | **CAPTURED** | `fix/bilingual-b2-final-hardening` @ `3969932` ([B2_FINAL_HARDENING_REPORT.md](./B2_FINAL_HARDENING_REPORT.md)) |
| Focused B2 final hardening suite (`H1.1`–`H3`, `5/5` PASS) | **CAPTURED** | `tests/bilingual_b2_final_hardening_test.mjs` (`T-B2H-01` in `B2_FINAL_HARDENING_TEST_REPORT.md`) |
| Full regression suite (`npm test`), Python GPU suites, `tsc`, `expo-doctor` (`21/21`) | **CAPTURED** | `T-B2-02`–`T-B2-12` in `B2_TEST_REPORT.md` & `T-B2H-01`–`T-B2H-13` in `B2_FINAL_HARDENING_TEST_REPORT.md` |

---

## 2. Visual / Device Evidence Pending Native Builds (`B4`)

Physical-device screenshots and screen recordings remain **PENDING** until B4 native IPA/APK builds:

| Suggested Filename | What It Will Prove | Status |
|---|---|---|
| `B2_settings_selector_vi_en.png` | `Ngôn ngữ ứng dụng` / `App Language` selector at top of `ApiKeySettingsModal` in both locales | **`PENDING`** |
| `B2_tabs_home_vocab_en.png` | `Learn` and `Vocab` tabs in English with `zh-TW`, Pinyin, and custom topics preserved | **`PENDING`** |
| `B2_tabs_conversation_aichat_en.png` | `Chat` (incl. split-screen `點擊說話`) and `AI Tutor` tabs in English | **`PENDING`** |
| `B2_tabs_quests_fields_en.png` | `Quests` (FSRS rating bar) and `Fields` (built-in English labels + custom fields) | **`PENDING`** |
| `B2_dialogue_analytics_modals_en.png` | `DialogueModal` and `AnalyticsBackupModal` (incl. partial-success locale warning if triggered) | **`PENDING`** |
| `B2_cold_restart_en_persistence.mp4` | Cold app restart in `en` with zero Vietnamese flash + live `vi -> en -> vi` switching | **`PENDING`** |
