# DaiDai 2.0 — Package B1 Demo & Evidence Checklist

- **Code Branch & Commit:** `feature/bilingual-b1-foundation` @ [`44bc782e4cbc5b445f7a73194e3c194d2bae5b9c`](https://github.com/Mincow271104/Daidai/commit/44bc782e4cbc5b445f7a73194e3c194d2bae5b9c)

---

## 1. Evidence Captured Now (B1 Foundation)

| Evidence Item | Status | Location / Reference |
|---|---|---|
| B1 implementation commit & diff | **CAPTURED** | `feature/bilingual-b1-foundation` @ `44bc782` *(final B1 hardening over `7cf45c7` and `eafa5bb`)* |
| Focused B1 test suite (`7/7` PASS) | **CAPTURED** | `tests/bilingual_b1_foundation_test.mjs` (`T-B1-01` in `B1_TEST_REPORT.md`) |
| Full regression suite (`npm test`) & static checks (`tsc`, `expo-doctor`) | **CAPTURED** | `T-B1-04`–`T-B1-09` in `B1_TEST_REPORT.md` |
| Startup hydration & Option D data-flow design | **CAPTURED** | `B1_IMPLEMENTATION_REPORT.md`, `B1_DESIGN_RATIONALE_AND_ACADEMIC_EVIDENCE.md` |

---

## 2. Visual / Device Evidence Pending Later Packages (`B2` / `B4`)

Because B1 is headless foundation work (no visible Settings language toggle or translated UI screens yet), visual screenshots and device videos are **intentionally deferred**:

| Suggested Asset Filename | Target Package | What It Will Prove | Status |
|---|---|---|---|
| `B2_settings_language_toggle.png` | `B2` | Visible `Tiếng Việt` / `English` selector in `ApiKeySettingsModal` | **`PENDING`** |
| `B2_six_tabs_english_layout.png` | `B2` | All 6 tabs, filter chips, and cards rendered cleanly in English without clipping | **`PENDING`** |
| `B3_aichat_english_zh_tw.png` | `B3` | English AI Chat explanation paired with invariant `zh-TW` Traditional Chinese + Pinyin | **`PENDING`** |
| `B4_cold_restart_en_persistence.mp4` | `B4` | Cold-launch in `'en'` with zero Vietnamese-to-English flash | **`PENDING`** |
