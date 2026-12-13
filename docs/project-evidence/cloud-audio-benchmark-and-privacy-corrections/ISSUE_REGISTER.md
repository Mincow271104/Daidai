# DaiDai 2.0 — Corrections Issue Register

| Issue ID | Severity | Finding | Resolution & Verification | Status |
|---|---|---|---|---|
| `CORR-01` | `P1` | `sanitizeErrorForLog()` kept arbitrary `Error.message` after regex redaction | Replaced with strict allowlist (`ALLOWLISTED_ERROR_CODES` / `NAMES` / `HTTP_NNN`), dropping arbitrary text (`UNKNOWN_ERROR`); sentinel tests pass (`10/10`) | `FIXED — AUTOMATED` |
| `CORR-02` | `P1` | Home benchmark validator fell back to `items.length >= 0` & didn't score `referenceTw`/`highRiskTags` | Implemented `validateAnalysisResult()` & `validateConversationTranslationContract()`, reference metrics w/ `null` when absent, and high-risk critical-fail summary | `FIXED — AUTOMATED` (`MOCKED CONTRACT PASS`) |
| `CORR-03` | `P1` | `executionOrder` ambiguous & `controlled_cloud` still hit `OFFLINE_PHRASES` | Replaced with `pairOrder` + `executionPosition`; added `cacheMode` + `bypassLocalShortcuts` for controlled isolation | `FIXED — AUTOMATED` (`MOCKED CONTRACT PASS`) |
| `CORR-04` | `P1` | Unversioned boolean disclosure & unmount pending-promise risk | Added `CLOUD_AUDIO_DISCLOSURE_VERSION = '2026-12-13.v1'`, safe migration, and `createCloudAudioDisclosureController` unmount cleanup | `FIXED — AUTOMATED` |
| `CORR-05` | `P1` | Post-audio-prep deadline check & session-switch abort gaps | Added `assertTurnNotExpiredOrAborted()` pre/post prep and session-switch abort in `ConversationScreen.tsx` | `FIXED — AUTOMATED` (`MOCKED CONTRACT PASS`) |
| `CORR-06` | `P0` | Google Gemini API Terms consumer/18+/regional Paid restrictions | Re-verified `2026-12-13`; release gate remains blocked pending authoritative clarification | `BLOCKED` |
| `CORR-07` | `P1` | Live 30+ sample human audio corpus & human rubric review | Waiting on Product Owner consented corpus + `GEMINI_API_KEY` | `BLOCKED` |
| `CORR-08` | `P2` | Native builds & physical-device QA on `0bf3b16` | Not executed in this corrective pass | `NOT RUN` |
