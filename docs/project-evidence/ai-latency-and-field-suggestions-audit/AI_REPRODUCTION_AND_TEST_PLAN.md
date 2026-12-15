# DaiDai 2.0 — Privacy-Safe Reproduction Methodology & Verification Plan

- **Audited Commit:** `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994` (`fix/cloud-audio-benchmark-and-privacy-corrections`)
- **Constraint Compliance:** Read-only diagnostic probing only; **zero** edits to application code or automated test files; **zero** API keys, key substrings, raw model payloads, user vocabulary, or prompts stored in any file or log.

---

## 1. Non-Destructive Live Diagnostic Methodology Used (`2026-12-15`)

To diagnose the PO's key and the `suggestTerms()` behavior safely without committing any secrets or leaving diagnostic scripts on disk:

1. **Key Handling:** Passed the PO-supplied key strictly via an ephemeral in-memory shell/environment variable for the duration of one `node` child invocation, immediately deleting the variable from `process.env` at process startup and clearing the temporary shell variable immediately on exit.
2. **Step 1 — Capability & Key Validity Check:**
   - Request: `GET https://generativelanguage.googleapis.com/v1beta/models?pageSize=100` with `x-goog-api-key` header (identical path to `modelCapabilities.ts:98-108` and `testGeminiApiKey()` in `api.ts:225-234`).
   - Logged **only**: HTTP status, millisecond latency, model counts, and exact intersection with `AUTHORITATIVE_DEFAULT_MODELS` (`api.ts:317-327`).
3. **Step 2 — Pool Sweep Matching `suggestTerms()` Request Shape:**
   - Built the exact `generationConfig` sent by `callGemini()` when `suggestTerms()` omits `thinkingLevel` (`maxOutputTokens: 1024`, `responseSchema: { terms: ARRAY(TERM_ITEM_SCHEMA) }`, `count = 14`, `14,000 ms` per-model `AbortController`).
   - Evaluated `cleanAndParseJson()` + `repairTruncatedJson()` + exact `validateVocabTerm()` predicates (`missing_original_term`, `missing_tw_traditional`, `invalid_pinyin_type`, `invalid_vi_type`).
   - Logged **only**: model ID, `thinkingLevel` flag, HTTP status / error name, latency ms, `usageMetadata` token counters, `finishReason`, total parsed terms, valid term count, and aggregate rejection reason counts.
4. **Step 3 — Controlled Variable Test (`thinkingLevel: 'minimal'` / `'low'` vs `OMITTED`):**
   - Verified latency drop on `gemini-3.6-flash` from **`14,008 ms` (`AbortError`)** down to **`3,514 ms` (HTTP 200, 14/14 valid terms)** when `thinkingLevel: 'minimal'` is set.

---

## 2. Recommended Automated Test Matrix (For a Future Approved Fix PR Only)

> **Status:** `NOT IMPLEMENTED IN THIS AUDIT PASS` — because this audit is strictly investigation-only, the following unit/integration tests should be required before accepting any future fix PR:

| Test ID | Target Module | Scenario | Expected Verification Assertion |
|---|---|---|---|
| `T-AI-FIX-01` | `api.ts` (`suggestTerms`) | `suggestTerms()` called without explicit profile | Uses bounded task profile with explicit `thinkingLevel` (`minimal`/`low` via `resolveSupportedThinkingLevel`), `requestTimeoutMs <= 11s`, short `flash-lite`-prioritized pool, and `maxOutputTokens >= 2048` (or scaled by `count`) so `14` IT terms never truncate at `1024`. |
| `T-AI-FIX-02` | `api.ts` + `validators.ts` | Mock Gemini returns `MAX_TOKENS` truncated JSON repaired into incomplete `terms[0]` OR Hanzi inside `pinyin` | Does **not** immediately fail the user when truncated/malformed; either falls back / retries cleanly or surfaces exact allowlisted sub-reason diagnostics. |
| `T-AI-FIX-03` | `diagnostics.ts` + `api.ts` | `suggestTerms()` encounters partial or total `validateVocabTerm` rejection | `diagnostics.ts` preserves actual model ID, real HTTP status/latency/`usageMetadata`, `valid_terms` count, `SUGGEST_TERMS_ALL_INVALID` / `SUGGEST_TERMS_INVALID` codes, and field-level rejection reason tags (with zero raw text/secrets). |
| `T-AI-FIX-04` | `api.ts` (`classifyGemini429` & cooldowns) | A fallback model hits transient 429 quota copy containing *"plan and billing"* or hits a `14s` `AbortError` timeout | Timeout triggers `markModelCooldown(model)` (`60s`) so subsequent requests skip the hung model; distinguish true billing-disabled (`billing_or_tier`) from generic quota-exceeded copy so healthy models (`gemini-3.1-flash-lite`) are still tried. |
| `T-AI-FIX-05` | `FieldScreen.tsx` | Rapid field transitions (`Daily -> IT -> Daily`) and tab unmount/blur mid-flight | Previous request's `AbortController` aborts cleanly; stale responses never clear `loading` or overwrite newer state (verified via monotonic `requestIdRef`). |
| `T-AI-FIX-06` | `FieldScreen.tsx` | Initial tab hydration while on `Home` vs switching to `Fields` + failed load retry | Does not burn Gemini quota in background while tab is unfocused (or shows cached/idle state until focused), and re-allows retry after error. |
| `T-AI-FIX-07` | `FieldScreen.tsx` + `repository.ts` | Building `excludeWords` when user has 50+ saved `communication` sentences + `domain` terms | Uses scoped `getAllVocabulary('domain')` (or SQL query) and prioritizes `prevBatchTermsRef` / active-field terms instead of letting `communication` rows crowd out the 80-item slice. |
| `T-AI-FIX-08` | `WordContextModal.tsx` | User opens word A, closes/opens word B rapidly before `explainWordInContext` finishes | Request A is aborted cleanly and cannot overwrite word B's `data`, `selectedTopic`, or `isLoading`. |
