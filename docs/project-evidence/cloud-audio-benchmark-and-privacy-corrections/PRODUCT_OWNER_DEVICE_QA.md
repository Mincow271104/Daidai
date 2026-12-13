# DaiDai 2.0 — Product Owner Physical-Device QA Checklist (Corrections Baseline)

- **Target Code Commit:** `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994` (`fix/cloud-audio-benchmark-and-privacy-corrections`)
- **Native Builds on `0bf3b16`:** `NOT RUN`
- **Device QA Status:** **`NOT RUN`** *(must be executed by Product Owner on physical iOS/Android devices after building `0bf3b16`)*

| ID | Check | Expected Outcome | Status |
|---|---|---|---|
| `QA-CORR-01` | Fresh Cloud Audio Disclosure (`v1`) | First tap on mic across all 5 surfaces shows modal once; accept persists `2026-12-13.v1` | `NOT RUN` |
| `QA-CORR-02` | Settings Privacy Review | Opening disclosure from Settings does not freeze iOS modal or start mic | `NOT RUN` |
| `QA-CORR-03` | Diagnostics Copy Report | Copy Diagnostics shows allowlisted error codes/counters only; zero transcripts/URIs/keys | `NOT RUN` |
| `QA-CORR-04` | Session Switch / Unmount Cancel | Switching conversation session mid-turn cancels foreground & Pass 2 without stale append | `NOT RUN` |
| `QA-CORR-05` | Consented 30+ Sample A/B Benchmark | Live `--live --manifest ...` run + human rubric review (`HUMAN_REVIEW_RUBRIC_TEMPLATE.md`) | `BLOCKED — PRODUCT OWNER INPUT REQUIRED` |
