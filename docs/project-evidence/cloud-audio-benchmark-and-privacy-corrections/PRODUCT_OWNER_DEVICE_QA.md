# DaiDai 2.0 — Course Prototype Device Verification Record

- **Target Code Commit:** `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994` (`fix/cloud-audio-benchmark-and-privacy-corrections`)
- **Latest-Commit Native Builds (`0bf3b16`):** `NOT RUN`
- **Latest-Commit Physical-Device QA (`0bf3b16`):** `NOT RUN`
- **Course Impact:** Automated CI (`49110636834`) verifies code/contracts, but does not substitute for a native build or physical-device test. Executing the checklist below is recommended if feasible for genuine screenshots and live course demo recording.

> *Historical Provenance Note:* Earlier iOS IPA (`49096326976`) and Android APK (`5384d5f6-1eff-44ce-ac68-5774d748e3af`) builds were produced on older parent commit `bed102854868e85db5848960a01b25f7e67d4bc9` and do **not** verify `0bf3b16`.

## Practical Course-Demonstration Verification Checklist (For Product Owner)

| ID | Check | Scope | Expected Outcome | Status |
|---|---|---|---|---|
| `QA-CORR-01` | Versioned Cloud Audio Disclosure (`2026-12-13.v1`) | Course Demo | First mic tap on Home/Conversation/AI Chat/SpeakPractice/Feedback shows modal once; cancel aborts; accept persists | `NOT RUN` |
| `QA-CORR-02` | Settings Privacy Review | Course Demo | Opening disclosure from Settings does not freeze iOS modal or start mic | `NOT RUN` |
| `QA-CORR-03` | Diagnostics Copy Report | Course Demo | Copy Diagnostics shows allowlisted codes/counters only; zero transcripts, URIs, or API keys | `NOT RUN` |
| `QA-CORR-04` | Session Switch / Unmount Cancel | Course Demo | Switching conversation session mid-turn aborts active turn & Pass 2 without stale append | `NOT RUN` |
| `QA-CORR-05` | Optional Consented Human Audio A/B Benchmark | Optional Quality Validation | Local `--live` run + `HUMAN_REVIEW_RUBRIC_TEMPLATE.md` scoring before any One-Call consideration | `NOT RUN` |
