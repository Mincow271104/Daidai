# DaiDai 2.0 — Sanitized Diagnostics Security Review

- **Code Commit SHA:** `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994`
- **Primary Files:** `src/services/diagnostics.ts`, `src/services/api.ts`, `src/screens/AiChatScreen.tsx`, `src/screens/ConversationScreen.tsx`, `scripts/run-ai-eval.ts`
- **Technical Validation Status:** `PASS — AUTOMATED / MOCKED` *(static review + mocked adversarial sentinel unit tests; this supports the academic explanation of engineering care and is NOT an external security certification or live penetration test)*

## 1. Threat Model & Allowlist Design

Pattern-based regex redaction on arbitrary `Error.message` strings cannot reliably detect or strip embedded user speech transcripts, translations, prompt fragments, or provider payload excerpts. Under the corrected design:

- `sanitizeErrorForLog(err)` in `src/services/diagnostics.ts` uses a **strict allowlist** (`ALLOWLISTED_ERROR_CODES`, `ALLOWLISTED_ERROR_NAMES`, numeric `HTTP_NNN` status codes).
- Any unrecognized `Error.message`, arbitrary thrown string, or nested object is **dropped completely** and normalized to `'UNKNOWN_ERROR'`.
- `appendDiagnostic()` enforces strict allowlists on `task`, `model` (`SAFE_MODEL_ID_RE`), `turnId` (`SAFE_TURN_ID_RE`), `cacheSource`, `backgroundPass`, `sttSource`, `guardrailWarnings` (`ALLOWLISTED_GUARDRAIL_WARNINGS` + `dropped_invalid_terms:<N>`), and `errorCategory`.

## 2. Adversarial Sentinel Tests Executed (`Corrections §B5`)

- **Test File & Case:** `tests/cloud_only_audio_optimization_test.mjs` (`Hardening §4` and `Corrections §B5`)
- **Injected Inputs:** `PRIVATE_PROMPT_SENTINEL_9911`, `PRIVATE_TRANSCRIPT_SENTINEL_8822`, `PRIVATE_TRANSLATION_SENTINEL_7733`, `PRIVATE_AUDIO_URI_SENTINEL_6644.m4a`, `AIzaSyPRIVATE_API_SECRET_SENTINEL_1234567890`, `Bearer secret_token_123`, plain string rejections, and nested `{ message, nested }` objects.
- **Captured Outputs Checked:** `sanitizeErrorForLog()` return values, `appendDiagnostic()` / `getDiagnostics()`, `formatDiagnosticsReport()`, and captured `console.log` / `console.warn` / `console.error` streams.
- **Observed Result:** Zero sentinel strings survived; `DEADLINE_EXCEEDED:HTTP_504` preserved when structured error metadata was present.

## 3. Repository Console Audit & Honest Limitations

- Audited `console.*` across `src/` and `scripts/`; sanitized voice/AI catch logs in `api.ts`, `AiChatScreen.tsx`, `ConversationScreen.tsx`, `SpeakPractice.tsx`, `NativeFeedbackModal.tsx`, `repository.ts`, and `run-ai-eval.ts`.
- **Limitations:** Non-AI UI/utility catch blocks (e.g., `FieldPickerModal`, `MoveTopicModal`, `speak.ts`) and React Native native crash handlers outside JS `console.*` were not modified or tested on a live device runtime.
