# DaiDai 2.0 — Sanitized Diagnostics Security Review

- **Code Commit SHA:** `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994`
- **Primary Files:** `src/services/diagnostics.ts`, `src/services/api.ts`, `src/screens/AiChatScreen.tsx`, `src/screens/ConversationScreen.tsx`, `scripts/run-ai-eval.ts`
- **Verification Status:** **`AUTOMATED TEST PASS`** (`MOCKED CONTRACT PASS` — static + adversarial sentinel tests; not a live penetration test)

## 1. Threat Model & Why Regex Redaction Was Insufficient

Pattern-based regex redaction on arbitrary `Error.message` strings cannot reliably detect or strip embedded user speech transcripts, translations, prompt fragments, or provider payload excerpts. Under the corrected design:

- `sanitizeErrorForLog(err)` in `src/services/diagnostics.ts` uses a **strict allowlist** (`ALLOWLISTED_ERROR_CODES`, `ALLOWLISTED_ERROR_NAMES`, numeric `HTTP_NNN` status codes).
- Any unrecognized `Error.message`, arbitrary thrown string, or nested object is **dropped completely** and normalized to `'UNKNOWN_ERROR'`.
- `appendDiagnostic()` enforces strict allowlists on `task`, `model` (`SAFE_MODEL_ID_RE`), `turnId` (`SAFE_TURN_ID_RE`), `cacheSource`, `backgroundPass`, `sttSource`, `guardrailWarnings` (`ALLOWLISTED_GUARDRAIL_WARNINGS` + `dropped_invalid_terms:<N>`), and `errorCategory`.

## 2. Adversarial Sentinel Verification (`Corrections §B5`)

Verified in `tests/cloud_only_audio_optimization_test.mjs`:
- Injected `PRIVATE_PROMPT_SENTINEL_*`, `PRIVATE_TRANSCRIPT_SENTINEL_*`, `PRIVATE_TRANSLATION_SENTINEL_*`, `PRIVATE_AUDIO_URI_SENTINEL_*`, `PRIVATE_API_SECRET_SENTINEL_*`, `AIza...`, `Bearer ...`, plain strings, and nested `{ message, nested }` objects.
- Confirmed `sanitizeErrorForLog()` returns `'UNKNOWN_ERROR'` for arbitrary messages/strings/objects while preserving `DEADLINE_EXCEEDED:HTTP_504` when structured codes exist.
- Confirmed `appendDiagnostic()`, `getDiagnostics()`, `formatDiagnosticsReport()`, and captured `console.log`/`warn`/`error` streams contain zero sentinel strings.

## 3. Repository Console Audit & Remaining Scope

- Audited `console.*` across `src/` and `scripts/`; sanitized voice/AI catch logs in `api.ts`, `AiChatScreen.tsx`, `ConversationScreen.tsx`, `SpeakPractice.tsx`, `NativeFeedbackModal.tsx`, `repository.ts`, and `run-ai-eval.ts`.
- Non-AI UI/utility catch blocks (e.g., `FieldPickerModal`, `MoveTopicModal`, `speak.ts`) log React/Expo UI errors only and are not in the speech/Gemini data path.
