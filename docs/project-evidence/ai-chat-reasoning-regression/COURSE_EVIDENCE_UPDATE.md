# DaiDai 2.0 — Course Submission Evidence Update (AI Chat Reasoning Regression Fix)

- **Date:** `2026-12-16` (Asia/Taipei)
- **Project Framing:** Academic Course Prototype *(due before Dec 21, 2026 23:59 Taipei; not publicly released)*
- **Latest Verified Code Commit:** `fix/ai-chat-reasoning-output-regression` @ [`fbc30f3bae85e19a590c702c534aa58d9c3050a7`](https://github.com/Mincow271104/Daidai/commit/fbc30f3bae85e19a590c702c534aa58d9c3050a7)
- **Ubuntu CI Run:** [`49696281963`](https://github.com/Mincow271104/Daidai/actions/runs/49696281963) (`completed / success`, `1m27s`, `156/156` unique automated assertions)
- **iOS Unsigned IPA Run:** [`49696529889`](https://github.com/Mincow271104/Daidai/actions/runs/49696529889) (`completed / success`, `7m52s`, `daidai.ipa` SHA-256 `544D9A360E644B887E6F07EAAF142C0209BA71A9630D3CDF5CCF77D8CF7E5C59`)

## 1. Useful Evidence for the English Course Presentation PDF

- **Iterative Debugging & Engineering Rigor:** Demonstrates a complete closed feedback loop: physical iPhone 4G testing on `bbe9109` revealed a Reasoning regression (`raw prose + misleading partial warning`) -> verified against `0bf3b16` and `bbe9109` -> fixed root cause in `fbc30f3` with structured learner-safe Pass 1 drafts, shared normalization, and accurate error-category UI notices -> verified with `R-01..R-16` (`156/156` unique automated checks), CI `49696281963`, and unsigned IPA `49696529889`.
- **Disclosed Limitations:** Automated tests use mocked fetch/fake clocks/`node:sqlite`; no live Gemini probe ran in this pass (`GEMINI_API_KEY` absent locally); workstation broadband does not prove 4G/LTE cellular latency; and physical iPhone QA (`PO-RSN-01..08` + `PO-AI-FIX-01..13`), screenshots (`SHOT-01..10`), and `<= 3 min` YouTube video remain pending Product Owner execution.
