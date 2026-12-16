# DaiDai 2.0 — Product Owner iPhone Retest Checklist: AI Chat Reasoning (`fbc30f3` / IPA `49696529889`)

- **Target Code Commit:** [`fbc30f3bae85e19a590c702c534aa58d9c3050a7`](https://github.com/Mincow271104/Daidai/commit/fbc30f3bae85e19a590c702c534aa58d9c3050a7)
- **Target Unsigned IPA:** Run [`49696529889`](https://github.com/Mincow271104/Daidai/actions/runs/49696529889) -> `daidai-ipa` (`daidai.ipa` SHA-256 `544D9A360E644B887E6F07EAAF142C0209BA71A9630D3CDF5CCF77D8CF7E5C59`)
- **Privacy Reminder:** Never include any raw Gemini API key string or fragment in screenshots, notes, or diagnostics exports.

## 1. Test Environment Log *(Owner to Fill)*
- **Device Model & iOS Version:** `____________________________`
- **Network Tested:** `[ ] Wi-Fi   [ ] 4G / LTE`
- **Date & Tester:** `____________________________`

## 2. Reasoning Verification Cases

| ID | Network | Mode & Language | Exact Steps / Query | Expected Behavior (`fbc30f3`) | Result (`PASS`/`FAIL`) | Timing (s) / Notes |
|---|---|---|---|---|---|---|
| **`PO-RSN-01`** | 4G/LTE | **Reasoning** (`VI`) | Ask: *"Tôi muốn kêu họ tránh đường thì nói sao, ngoài ra còn có thể nói bao nhiêu cách"* | Renders structured primary Traditional Chinese phrase card (`recommended`), matching Pinyin + Vietnamese gloss, collapsible **Variations** (`>= 2–3` alternatives), **Key Words**, and **Thought Summary** cleanly—NOT a raw prose blob. | `[ ] PASS  [ ] FAIL` | |
| **`PO-RSN-02`** | Wi-Fi | **Reasoning** (`VI`) | Same query on Wi-Fi -> inspect **Settings -> AI Diagnostics**. | Completes both passes (`partial_reasoning` absent; no grey partial note). | `[ ] PASS  [ ] FAIL` | |
| **`PO-RSN-03`** | 4G/LTE | **Reasoning** (`EN`) | Switch UI to **English** -> ask: *"How do I ask people to step aside in Taiwan, and what other ways exist?"* | Structured English answer, Traditional Chinese card, Pinyin, English variations & glosses. | `[ ] PASS  [ ] FAIL` | |
| **`PO-RSN-04`** | Wi-Fi / 4G | **Reasoning** (`VI`) | Ask a culture question with no spoken phrase: *"Đi đám cưới ở Đài Loan nên mừng bao nhiêu tiền?"* | Clean Vietnamese explanation; no fabricated Chinese phrase card (`Zero Bloat`). | `[ ] PASS  [ ] FAIL` | |
| **`PO-RSN-05`** | Wi-Fi / 4G | **Reasoning** (`VI`) | Ask about a quoted partner line: *"Đối tác nói 我再考慮看看 là có ý gì?"* | Preserves `我再考慮看看` card with **`quote`** badge + objective nuance analysis. | `[ ] PASS  [ ] FAIL` | |
| **`PO-RSN-06`** | Any | **Reasoning** (`VI`) | Send a Reasoning prompt and immediately switch/create a new chat session mid-spinner. | Spinner stops immediately; stale response never leaks into the new session. | `[ ] PASS  [ ] FAIL` | |
| **`PO-RSN-07`** | 4G/LTE | **Flash** (`VI`) | Send *"Nói tránh đường thế nào?"* in **Flash** mode. | Fast single-pass structured card unchanged. | `[ ] PASS  [ ] FAIL` | |
| **`PO-RSN-08`** | 4G/LTE | **Fields Tab Regression Smoke** | Open **Fields -> Daily Life** and **Information Technology** on 4G/LTE. | Confirm `bbe9109` Fields fixes remain intact (`PO-AI-FIX-02/03`). | `[ ] PASS  [ ] FAIL` | |
