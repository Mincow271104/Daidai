# DaiDai 2.0 — Privacy & Diagnostics Telemetry Review

- **Code Commit SHA:** `fc118002a950f1c4a9602b97508eb7c4e6f06a33`
- **Primary Files:** `src/services/diagnostics.ts`, `src/services/api.ts`, `src/database/repository.ts`, `src/components/SpeakPractice.tsx`, `src/components/NativeFeedbackModal.tsx`, `src/screens/AiChatScreen.tsx`, `src/screens/ConversationScreen.tsx`, `src/components/ApiKeySettingsModal.tsx`

## 1. Privacy Hardening Implemented

1. **Error Sanitizer (`sanitizeErrorForLog` in `src/services/diagnostics.ts`):**
   - Strips `AIza...` Gemini API keys -> `[REDACTED_KEY]`.
   - Strips `Bearer ...` tokens -> `Bearer [REDACTED]`.
   - Strips query-string credentials (`?key=`, `?token=`, `?auth=`, `?api_key=`) -> `[REDACTED]`.
   - Strips `file://`, `content://`, `http://`, `https://` URIs -> `[REDACTED_URI]`.
   - Strips newlines and bounds output length to prevent raw object/payload dumps.
2. **Removed Content-Bearing Console Logs:**
   - `src/services/api.ts`: Removed transcript text from `[Gemini Cloud STT]` hallucination log; removed `parsed.audit_notes` from `[Reasoning Audit Delta]`; removed `match.tw` and `cached.translation_tw` from `[FastTrack]` cache/phrasebook hit logs; sanitized all `err`/`p1Err`/`parseErr` warnings via `sanitizeErrorForLog()`.
   - `src/database/repository.ts`, `SpeakPractice.tsx`, `NativeFeedbackModal.tsx`, `AiChatScreen.tsx`, `ConversationScreen.tsx`: Wrapped catch-block `console.warn` error arguments with `sanitizeErrorForLog()`.
3. **Opaque Turn Identifier (`generateOpaqueTurnId()`):**
   - Generates random `turn_<hex>` IDs using `crypto.getRandomValues` (with `Math.random` fallback) — never derived from user speech, transcripts, file URIs, or API keys.

## 2. Call Accounting & Diagnostics Fields (`DiagnosticEntry`)

- `turnId`: Opaque random per-turn correlation ID shared across multi-stage turns (`processAudio` Stage 1 + Stage 2).
- `generateContentAttempts` vs. `discoveryRequests`: Strictly separates `POST :generateContent` model calls from `GET /v1beta/models` capability discovery requests.
- `retryCount` vs. `fallbackCount`: Separates same-model retries (e.g., 400 retry-without-thinking) from model/key fallback transitions.
- `cacheHit` & `cacheSource`: `'offline_phrasebook' | 'exact_cache' | 'none'`.
- `backgroundPass`: `'off' | 'skipped_one_call' | 'scheduled' | 'completed' | 'failed' | 'cancelled'`.
- `deadlineBudgetMs` & `deadlineRemainingMs`: Records configured end-to-end budget and remaining time.
- `formatDiagnosticsReport(entries, { platformOs, appVersion })`: Includes `[os=... app=...]` header metadata in exported reports.

## 3. Automated Sentinel Verification

- Test `Hardening §4` in `tests/cloud_only_audio_optimization_test.mjs`: **`PASS`**
- Verified zero occurrences of `PRIVATE_TRANSCRIPT_SENTINEL`, `PRIVATE_TRANSLATION_SENTINEL`, `PRIVATE_AUDIO_URI_SENTINEL`, and `PRIVATE_API_SECRET_SENTINEL` across captured `console.log`/`console.warn`/`console.error`, `getDiagnostics()`, and `formatDiagnosticsReport()`.
