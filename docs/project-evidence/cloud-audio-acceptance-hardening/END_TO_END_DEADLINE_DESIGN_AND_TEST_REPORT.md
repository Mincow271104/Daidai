# DaiDai 2.0 — End-to-End Deadline Design & Test Report

- **Code Commit SHA:** `fc118002a950f1c4a9602b97508eb7c4e6f06a33`
- **Modified Modules:** `src/services/modelCapabilities.ts`, `src/services/geminiTransport.ts`, `src/services/api.ts`, `src/screens/HomeScreen.tsx`, `src/screens/ConversationScreen.tsx`
- **Test Suite:** `tests/cloud_only_audio_optimization_test.mjs` (`Hardening §6.3`) — **`PASS (MOCKED)`**

## 1. Architecture & Budget Enforcement

1. **Task-Level Overall Budgets (`GEMINI_TASK_PROFILES` in `src/services/api.ts`):**
   - `AUDIO_STT`: `timeoutMs: 12_000`, `totalBudgetMs: 18_000`, `maxAttempts: 4`
   - `AUDIO_TO_TRANSLATION`: `timeoutMs: 14_000`, `totalBudgetMs: 22_000`, `maxAttempts: 4`
   - `TEXT_TRANSLATION`: `timeoutMs: 11_000`, `totalBudgetMs: 16_000`, `maxAttempts: 4`
   - `BACKGROUND_ENRICHMENT`: `timeoutMs: 11_000`, `totalBudgetMs: 14_000`, `maxAttempts: 3`
   - `AI_CHAT`: `timeoutMs: 14_000`, `totalBudgetMs: 25_000`, `maxAttempts: 5`
2. **Cross-Boundary Propagation:**
   - Shared `deadlineAtMs`, `turnId`, `nowFn`, and external `AbortSignal` flow across `processAudio` (Stage 1 + Stage 2), `getAvailableModelsForKey` (`/models` discovery clamped by `Math.min(2500, remainingBudgetMs())`), `executeGeminiJsonPost` (clamped by `Math.min(requestTimeoutMs, remainingBudgetMs())`), key rotation (preserves remaining budget without resetting timer), 400 thinking-config retry, and 429 `Retry-After` waits (aborted cleanly if wait exceeds remaining budget).
   - `HomeScreen` and `ConversationScreen` wire `AbortController` to cancel active turns (and Background Pass 2 in `ConversationScreen`) on unmount, new turn, or session switch, with listener cleanup in `finally`.

## 2. Deterministic Fake-Clock & Fake-Fetch Test Matrix (`Hardening §6.3`)

| # | Scenario | Expected Result | Status |
|---|---|---|---|
| 1 | Slow `/models` discovery consumes 90% of 5000ms budget | Remaining budget clamps `generateContent` and exits with `DEADLINE_EXCEEDED` | `PASS` |
| 2 | Multi-model 503 chain exhausts overall 4000ms budget | Stops after 2 attempts before 3rd model; throws `DEADLINE_EXCEEDED` | `PASS` |
| 3 | 429 `Retry-After` (`1.5s`) > remaining 500ms budget | Does not sleep past deadline; throws `DEADLINE_EXCEEDED` in <1s wall time | `PASS` |
| 4 | 400 thinking-config error when remaining budget <= 0 | Skips retry-without-thinking (`genCalls === 1`) | `PASS` |
| 5–6 | Two-stage `processAudio` (`AUDIO_STT` + `analyzeText`) within 5000ms | Succeeds and shares one opaque `turnId` across both diagnostic entries | `PASS` |
| 7 | Key rotation from Key 1 to Key 2 after budget exhaustion | Preserves remaining budget; Key 2 `/models` discovery never runs | `PASS` |
| 8–9 | External `AbortSignal` aborts during request | Throws `REQUEST_ABORTED` immediately (`genCalls === 1`); cleans up listener | `PASS` |
| 10 | One-Call `translateAudioTurnOneCall` + accounting + S2T/code-switch | `discoveryRequests=1`, `generateContentAttempts=1`, `backgroundPass=skipped_one_call`, `LINE Pay` preserved | `PASS` |
