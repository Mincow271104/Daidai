# DaiDai 2.0 — AI Diagnostics, Privacy Allowlist & Failure Codes (`AI-AUD-03`)

- **Fixed Commit:** [`bbe91095b837626d1a3a1f9a72cda1995efeff8f`](https://github.com/Mincow271104/Daidai/commit/bbe91095b837626d1a3a1f9a72cda1995efeff8f)
- **Primary Modules:** `src/services/diagnostics.ts`, `src/services/api.ts`, `tests/ai_latency_field_reliability_test.mjs` (`T-REL-10`)

---

## 1. Root Cause Recap (`0bf3b16`)

Previously, `suggestTerms()` logged diagnostics using literal `'suggestTerms'` as `model` (sanitized to `'unknown'`), `status: 200`, `latencyMs: 0`, omitted `usageMetadata`, and used dynamic strings stripped by `diagnostics.ts` (`SUGGEST_TERMS_INVALID` and `SUGGEST_TERMS_ALL_INVALID` both became `'UNKNOWN_ERROR'`, and `valid_terms:N` / field validation failure counts were discarded).

---

## 2. Implemented Strict Allowlist Extensions (`src/services/diagnostics.ts`)

All extensions retain the `CORR-01` fail-closed design—free-form `Error.message`, user prompts, transcripts, translations, URIs, and API keys remain strictly dropped or scrubbed:

1. **Explicit Task Taxonomy (`DiagnosticTask`):** Added `field_term_suggestions`, `word_context`, `topic_classification`, `chunk_analysis`, `dialogue_generation`, `quest_generation`, `ai_chat_flash`, and `ai_chat_reasoning` alongside existing speech/translation labels.
2. **Validation Stage Timing (`DiagnosticStageSpans`):** Added optional `parse_validation_ms` alongside `network_rtt_ms`, `discovery_ms`, `json_parse_ms`, etc.
3. **Allowlisted Error Codes & Categories:**
   - Error codes: `SUGGEST_TERMS_INVALID`, `SUGGEST_TERMS_ALL_INVALID`, `MAX_TOKENS_TRUNCATION` *(explicitly added to `ALLOWLISTED_ERROR_CODES`)*.
   - Error categories: `max_tokens_truncation`, `truncation_recovery` *(added to `DiagnosticErrorCategory`)*.
4. **Bounded Validation Telemetry Tokens (`sanitizeWarningToken`):** Preserves ONLY structural regex-matched summary tags:
   - `valid_terms:\d+`
   - `dropped_invalid_terms:\d+`
   - `validation_err_[a-z0-9_]+:\d+` (e.g., `validation_err_invalid_pinyin_type:3`)
   - `finish_reason:[a-z0-9_]+` (e.g., `finish_reason:max_tokens`, `finish_reason:stop`)
   - `recovery:[a-z0-9_]+`
   - `partial_reasoning:true`
5. **Real Model, HTTP Status, Latency & Token Attribution (`suggestTerms` via `callGeminiWithMeta()`):** Diagnostics for `field_term_suggestions` now report the actual selected Gemini model ID, HTTP status (`200`, `429`, `503`), measured latency, `parse_validation_ms`, and `usageMetadata` token counts (`promptTokenCount`, `candidatesTokenCount`, `thoughtsTokenCount`, `totalTokenCount`).

---

## 3. Automated Sentinel Privacy Verification (`T-REL-10`)

`tests/ai_latency_field_reliability_test.mjs` (`T-REL-10`) exercises adversarial error objects and diagnostic entries containing:
- Synthetic Gemini key strings (`AIza...`), query-string keys (`?key=...`), bearer tokens
- Prompts, spoken Chinese transcripts, English/Vietnamese translations, `file://` audio URIs, and raw nested Gemini JSON errors

Confirmed **`PASS`**: `sanitizeErrorForLog()`, `appendDiagnostic()`, `formatDiagnosticsReport()`, `runAllDiagnostics`, and `PersistentModelCapabilityStore` (`cap_models:v1:<sha256>`) leave **0%** of sensitive tokens or free-text payloads in logs, formatted Clipboard diagnostics, or SQLite `ai_cache`.
