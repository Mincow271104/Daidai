# DaiDai 2.0 — End-to-End Deadline & Cancellation Review

- **Code Commit SHA:** `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994`
- **Modified Modules:** `src/services/api.ts`, `src/services/geminiTransport.ts`, `src/services/modelCapabilities.ts`, `src/screens/HomeScreen.tsx`, `src/screens/ConversationScreen.tsx`
- **Verification Status:** **`MOCKED CONTRACT PASS`** (deterministic fake-clock/fake-fetch tests; does not measure real network latency)

## 1. Deadline Semantics

- **Audio-processing deadline:** Covers from the moment processing starts on the stopped recording until foreground result display or terminal error (microphone recording duration itself is NOT part of this budget).
- **Model-call budget (`GEMINI_TASK_PROFILES`):**
  - `AUDIO_STT`: `timeoutMs: 12_000`, `totalBudgetMs: 18_000`, `maxAttempts: 4`
  - `AUDIO_TO_TRANSLATION`: `timeoutMs: 14_000`, `totalBudgetMs: 22_000`, `maxAttempts: 4`
  - `TEXT_TRANSLATION`: `timeoutMs: 11_000`, `totalBudgetMs: 16_000`, `maxAttempts: 4`
  - `BACKGROUND_ENRICHMENT`: `timeoutMs: 11_000`, `totalBudgetMs: 14_000`, `maxAttempts: 3` (separate lower-priority background pass)
  - `AI_CHAT`: `timeoutMs: 14_000`, `totalBudgetMs: 25_000`, `maxAttempts: 5`

## 2. Covered Stages, Cancellation & Known Limitations

- `assertTurnNotExpiredOrAborted()` checks `signal?.aborted` and `deadlineAtMs` **before and after** `ensureGeminiKeysInitialized()` and `audioUriToBase64()` so synchronous/FS encoding cannot launch a stale Gemini request after expiry.
- Shared `deadlineAtMs` and `AbortSignal` propagate through `/models` discovery, each `generateContent` attempt, 400 retry-without-thinking, model fallback, key rotation (without resetting clock), and 429 `Retry-After` waits.
- `ConversationScreen.tsx` aborts both `activeTurnAbortRef` and `activePass2AbortRef` on unmount, new turn, `handleSelectSession`, `handleStartNewSession`, and active `handleDeleteSession`.
- **Known Limitation:** Synchronous Base64 conversion in `expo-file-system/legacy` cannot be aborted mid-read; instead, the deadline is enforced immediately before and after preparation.
