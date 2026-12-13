# DaiDai 2.0 — Cloud Audio Hardening Issue Register

| Issue ID | Severity | Finding | Resolution / Gate Status |
|---|---|---|---|
| `CAH-01` | `P0` | Google Gemini API Terms (Effective March 23, 2026) restrict API to users 18+ for professional/business use (not consumer), require Paid Services in EEA/UK/Switzerland, and prohibit personal info on Unpaid Services. | Bilingual disclosure implemented (`fc11800`); Release Gate remains **`BLOCKED — GOOGLE TERMS / PRODUCT ELIGIBILITY CLARIFICATION REQUIRED`**. |
| `CAH-02` | `P1` | Console logs in `api.ts` and catch blocks could expose transcripts, `audit_notes`, `match.tw`, URIs, or raw error objects. | Fixed in `fc11800` with `sanitizeErrorForLog()` and sentinel tests (`PASS`). |
| `CAH-03` | `P1` | `scripts/benchmark-audio-pipeline.ts --live` was only a preflight stub. | Fixed in `fc11800` (`runExecutableBenchmark`); `MOCKED CONTRACT PASS`, live corpus `BLOCKED — NO APPROVED HUMAN AUDIO CORPUS`. |
| `CAH-04` | `P1` | `callGemini` had per-attempt timeouts without a shared end-to-end `deadlineAtMs` across discovery, key rotation, fallback, 429 waits, or 2-stage calls. | Fixed in `fc11800`; 10 fake-clock/fake-fetch tests `PASS`. |
| `CAH-05` | `P2` | Diagnostics lacked opaque `turnId` correlation and `generateContentAttempts` vs `discoveryRequests` separation. | Fixed in `fc11800` (`diagnostics.ts`). |
