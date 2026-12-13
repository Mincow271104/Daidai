# DaiDai 2.0 — Package B3 Demo & Evidence Checklist

- **Initial Code Branch & Commit:** `feature/bilingual-b3-ai-localization` @ [`6259b61437356c16d62c4fc4da9789fe077d6bb8`](https://github.com/Mincow271104/Daidai/commit/6259b61437356c16d62c4fc4da9789fe077d6bb8)
- **Final Hardening Branch & Commit:** `fix/bilingual-b3-final-hardening` @ [`d27d47ad9cecb9d8209dff7cab937058d4866849`](https://github.com/Mincow271104/Daidai/commit/d27d47ad9cecb9d8209dff7cab937058d4866849)
- **Base B2 Hardening Commit:** `fix/bilingual-b2-final-hardening` @ [`3969932ba18c9badd497e24bd10942c8ce3bcc3e`](https://github.com/Mincow271104/Daidai/commit/3969932ba18c9badd497e24bd10942c8ce3bcc3e)

---

## 1. Automated Evidence Captured Now

| Evidence Item | Status | Reference |
|---|---|---|
| B3 implementation commit & diff (23 files) | **CAPTURED** | `feature/bilingual-b3-ai-localization` @ `6259b61` ([B3_IMPLEMENTATION_REPORT.md](./B3_IMPLEMENTATION_REPORT.md)) |
| Focused B3 suite (`B3-01`–`B3-08`, `8/8` PASS) | **CAPTURED** | `tests/bilingual_b3_ai_localization_test.mjs` (`T-B3-01` in `B3_TEST_REPORT.md`) |
| Reconciled workflow traceability & cache matrices | **CAPTURED** | [B3_AI_WORKFLOW_TRACEABILITY_MATRIX.md](./B3_AI_WORKFLOW_TRACEABILITY_MATRIX.md), [B3_CACHE_LOCALIZATION_MATRIX.md](./B3_CACHE_LOCALIZATION_MATRIX.md) |
| Full `npm test`, Python GPU suites, `tsc`, `expo-doctor` (`21/21`), `expo config`, Ubuntu CI Run [`49078767260`](https://github.com/Mincow271104/Daidai/actions/runs/49078767260) | **CAPTURED** | `T-B3-02`–`T-B3-15` in [B3_TEST_REPORT.md](./B3_TEST_REPORT.md) |
| B3 Final Hardening (`H1` & `H2`, 9 paths, `5/5` focused SQLite + helper suite) & Ubuntu CI Run [`49082709519`](https://github.com/Mincow271104/Daidai/actions/runs/49082709519) | **CAPTURED** | `fix/bilingual-b3-final-hardening` @ `d27d47a` ([B3_FINAL_HARDENING_IMPLEMENTATION_REPORT.md](./B3_FINAL_HARDENING_IMPLEMENTATION_REPORT.md), [B3_FINAL_HARDENING_TEST_REPORT.md](./B3_FINAL_HARDENING_TEST_REPORT.md), [B3_FINAL_HARDENING_DEMO_AND_EVIDENCE_CHECKLIST.md](./B3_FINAL_HARDENING_DEMO_AND_EVIDENCE_CHECKLIST.md)) |

---

## 2. Live AI & Device Evidence Pending B4 / PO Walkthrough

Live Gemini runs (`run-ai-eval.ts --live`), native iOS IPA / Android APK builds, and physical-device QA remain **NOT EXECUTED** in B3 and are scheduled for **Package B4**:

| Suggested Artifact / Check | What It Will Demonstrate | Status |
|---|---|---|
| `B3_live_en_home_wordcontext.png` | Live `analyzeText` + `WordContextModal` in `'en'` mode showing English meaning/notes with invariant `zh-TW` & Pinyin | **`PENDING (B4)`** |
| `B3_live_en_aichat_reasoning.png` | Live Reasoning Pass 1 -> Pass 2 in `'en'` mode showing `Analysis` / `Quote` / `Recommended` English badges | **`PENDING (B4)`** |
| `B3_live_en_conversation_dualpass.png` | Live `ConversationScreen` Pass 1 + Pass 2 in `'en'` mode with register/context chips and `zh-TW` partner display | **`PENDING (B4)`** |
| `B3_live_en_dialogue_and_quests.png` | Live `generateDialogueTurn` + `generateQuests` / offline quiz in `'en'` mode (zero Vietnamese `.vi` question leak) | **`PENDING (B4)`** |
| `B3_en_cache_switch_recording.mp4` | Looking up a phrase in `'vi'`, switching to `'en'`, and repeating lookup to verify `b3:v1:<lang>:` isolation live | **`PENDING (B4)`** |
