# DaiDai 2.0 — Package B3 Final Hardening Demo & Evidence Checklist

- **Hardening Code Branch & Commit SHA:** `fix/bilingual-b3-final-hardening` @ [`d27d47ad9cecb9d8209dff7cab937058d4866849`](https://github.com/Mincow271104/Daidai/commit/d27d47ad9cecb9d8209dff7cab937058d4866849)
- **GitHub Actions CI Run:** [`49082709519`](https://github.com/Mincow271104/Daidai/actions/runs/49082709519) (`completed / success`)
- **Stage B4 Execution & Device Checklist:** [B4_BILINGUAL_REGRESSION_AND_NATIVE_VALIDATION_REPORT.md](./B4_BILINGUAL_REGRESSION_AND_NATIVE_VALIDATION_REPORT.md), [B4_PRODUCT_OWNER_DEVICE_QA_CHECKLIST.md](./B4_PRODUCT_OWNER_DEVICE_QA_CHECKLIST.md) *(manual screenshot captures below remain `PENDING PO DEVICE ACTION` until supplied by the Product Owner)*

---

## 1. Automated Evidence Captured Now

| Evidence Item | Status | Exact Reference |
|---|---|---|
| Phase A hardening diff (9 paths) & code commit | **CAPTURED** | `fix/bilingual-b3-final-hardening` @ `d27d47a` ([B3_FINAL_HARDENING_IMPLEMENTATION_REPORT.md](./B3_FINAL_HARDENING_IMPLEMENTATION_REPORT.md)) |
| Independent Phase A code review approval | **CAPTURED** | Accepted before Phase B (`d27d47ad9cecb9d8209dff7cab937058d4866849`) |
| Focused SQLite + helper suite (`H1-01`–`H1-03`, `H2-01`–`H2-02`, `5/5` PASS) | **CAPTURED** | `tests/bilingual_b3_final_hardening_test.mjs` (`T-B3H-01` in [B3_FINAL_HARDENING_TEST_REPORT.md](./B3_FINAL_HARDENING_TEST_REPORT.md)) |
| Full `npm test`, `tsc --noEmit`, Python GPU (`7/7` + `4/4`), `expo-doctor` (`21/21`), Ubuntu CI `49082709519` | **CAPTURED** | `T-B3H-02`–`T-B3H-14` in [B3_FINAL_HARDENING_TEST_REPORT.md](./B3_FINAL_HARDENING_TEST_REPORT.md) |

---

## 2. Genuine Device / Live-AI Shots Pending B4 Walkthrough

**Policy:** Never fabricate screenshots, synthetic device frames, fake logs, or simulated Gemini replies. All items below remain **`PENDING (B4 — REQUIRES REAL DEVICE / LIVE RUN)`** until captured by the Product Owner on real hardware:

| Pending Artifact ID | Exact App Flow & Verification Purpose | Status |
|---|---|---|
| `B3H_H1_legacy_wordcontext_en.png` | Open `WordContextModal` in English mode on a saved legacy Vietnamese entry (`頻寬` with `"Băng thông"`): verifies `頻寬` + `pín kuān` + *"No English gloss is stored for this legacy entry yet."*, zero Vietnamese text under English headings, omitted *General meaning* card, and active `Deep AI Analysis` button. | **`PENDING (B4)`** |
| `B3H_H1_deep_ai_en.png` | Tap `Deep AI Analysis` on the same entry in English mode: captures real Gemini prompt/output display with genuine English context, general meaning, and example sentence alongside `zh-TW` / Pinyin. | **`PENDING (B4)`** |
| `B3H_H2_unaccented_vi_quiz_en.png` | Start an English-mode quiz on legacy unaccented Vietnamese (`"Xin chao"` / `"Duong pho"`) vs valid English (`"bandwidth"` / `"Go"`): confirms `"Xin chao"` / `"Duong pho"` never appear as English prompts while safe `listen_to_tw`/`self_check` cards work cleanly with FSRS buttons. | **`PENDING (B4)`** |
| `B3H_vi_regression_sanity.png` | Switch back to `Tiếng Việt`: verify local-first Word Context shows Vietnamese gloss cleanly and Vietnamese quizzes still include `tw_to_vi` where applicable. | **`PENDING (B4)`** |
