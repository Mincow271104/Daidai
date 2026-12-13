# DaiDai 2.0 — End-to-End Deadline & Cancellation Review

- **Code Commit SHA:** `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994`
- **Modified Modules:** `src/services/api.ts`, `src/services/geminiTransport.ts`, `src/services/modelCapabilities.ts`, `src/screens/HomeScreen.tsx`, `src/screens/ConversationScreen.tsx`
- **Technical Validation Status:** `PASS — AUTOMATED / MOCKED` *(deterministic fake-clock and fake-fetch tests; no physical-device or live-network latency tests were run)*

## 1. Deadline Semantics

- **Audio-processing deadline:** Covers from when the app begins processing the stopped recording until the foreground result is ready or a terminal error is shown. **Microphone recording duration itself is NOT part of this budget.**
- **Model-call budget (`GEMINI_TASK_PROFILES`):**
  - `AUDIO_STT`: `timeoutMs: 12_000`, `totalBudgetMs: 18_000`, `maxAttempts: 4`
  - `AUDIO_TO_TRANSLATION`: `timeoutMs: 14_000`, `totalBudgetMs: 22_000`, `maxAttempts: 4`
  - `TEXT_TRANSLATION`: `timeoutMs: 11_000`, `totalBudgetMs: 16_000`, `maxAttempts: 4`
  - `BACKGROUND_ENRICHMENT`: `timeoutMs: 11_000`, `totalBudgetMs: 14_000`, `maxAttempts: 3` *(separate lower-priority background pass)*
  - `AI_CHAT`: `timeoutMs: 14_000`, `totalBudgetMs: 25_000`, `maxAttempts: 5`

## 2. Covered Stages, Cancellation Paths & Honest Limitations

- `assertTurnNotExpiredOrAborted()` checks `signal?.aborted` and `deadlineAtMs` **before and after** `ensureGeminiKeysInitialized()` and `audioUriToBase64()`.
- Shared `deadlineAtMs` and `AbortSignal` propagate through `/models` capability discovery, each `generateContent` attempt, 400 retry-without-thinking, model fallback, key rotation (without resetting clock), and 429 `Retry-After` waits, with timer and listener cleanup in `finally`.
- `ConversationScreen.tsx` aborts both `activeTurnAbortRef` and `activePass2AbortRef` on unmount, new turn, `handleSelectSession`, `handleStartNewSession`, and active `handleDeleteSession`.
- **Known Limitation:** Synchronous Base64 file reading in `expo-file-system/legacy` cannot be instantaneously interrupted mid-call; instead, the deadline check immediately after `audioUriToBase64()` prevents any stale Gemini request from starting.
