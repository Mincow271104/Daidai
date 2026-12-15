# DaiDai 2.0 — Root-Cause Analysis: Field Term Suggestions Validation Failure (`SUGGEST_TERMS_ALL_INVALID`)

- **Audited Commit:** `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994` (`fix/cloud-audio-benchmark-and-privacy-corrections`)
- **Reported User Symptom:** On iOS (4G) under **Fields -> Information Technology**, the screen displays an Alert: *"All returned term suggestions failed validation."*

---

## 1. Exact Code Execution Chain

| Step | File & Lines | Exact Symbol / String | Behavior |
|---|---|---|---|
| 1 | `src/i18n/en.ts:324` (`vi.ts:318`) | `services.suggestTermsAllInvalid` | Exact string: `'All returned term suggestions failed validation.'` |
| 2 | `src/screens/FieldScreen.tsx:136` | `loadSuggestions(fieldKey)` | Calls `suggestTerms(fieldKey, excludeWords, 14, fObj.prompt || fObj.label, requestLang)`. |
| 3 | `src/services/api.ts:3983-4004` | `suggestTerms(...)` | Calls `callGemini<{ terms: AITerm[] }>([...], { terms: ARRAY(TERM_ITEM_SCHEMA) }, 1000, undefined, { lang: reqLang })`. **No `taskProfile` and no `thinkingLevel` supplied.** |
| 4 | `src/services/api.ts:955-958, 1157-1171` | `callGemini(...)` | Falls back to generic `MODEL_POOL` (`9` models), `requestTimeoutMs = 14_000`, `totalBudgetMs = 25_000`, `maxAttempts = 6`, `thinkingLevel = undefined` (no `thinkingConfig` in body), and `maxOutputTokens = Math.max(1024, 1000) = 1024`. |
| 5 | `src/services/api.ts:827-920` | `cleanAndParseJson()` -> `repairTruncatedJson()` | If Gemini hits `MAX_TOKENS` or truncates JSON before completion, `repairTruncatedJson()` closes open strings/braces/brackets syntactically—even leaving half-written item objects inside `terms`. |
| 6 | `src/services/api.ts:4011-4024` | Term loop + `validateVocabTerm()` | Loops `for (const rawTerm of r.terms)` and runs `validateVocabTerm(rawTerm)` (`src/services/validators.ts:11-26`) **before** any cleanup/normalization. |
| 7 | `src/services/api.ts:4041-4046` | Throw `SUGGEST_TERMS_ALL_INVALID` | Whenever `r.terms.length > 0 && validTerms.length === 0`, throws `taggedError(..., 'SUGGEST_TERMS_ALL_INVALID')`. |
| 8 | `src/screens/FieldScreen.tsx:165-168` | `catch (e)` | If `latestRequestedFieldRef.current === fieldKey`, shows `Alert.alert(t('field.loadFail'), e?.message || ...)`. `e.message` equals `'All returned term suggestions failed validation.'`. |

---

## 2. Exact Validator Conditions (`src/services/validators.ts:11-26`)

`validateVocabTerm(term)` rejects a term (`valid: false`) if **any** of these 5 checks fails:
1. `!term || typeof term !== 'object'` -> `term_must_be_object`
2. `typeof t.original_term !== 'string' || !t.original_term.trim()` -> `missing_original_term`
3. `typeof t.tw_traditional !== 'string' || !t.tw_traditional.trim()` -> `missing_tw_traditional`
4. `typeof t.pinyin !== 'string' || /[\u4e00-\u9fa5]/.test(t.pinyin)` -> `invalid_pinyin_type`
5. `t.vi !== undefined && typeof t.vi !== 'string'` -> `invalid_vi_type`

---

## 3. Structural Root Causes Explaining How `validTerms.length === 0` Happens in IT

### Root Cause 1 — Omitted `thinkingConfig` + Tight `maxTokens = 1000` (`1024`) for `14` IT Terms
- **Observed live token baseline (no thinking):** When returning 14 valid IT terms cleanly (`gemini-3.5-flash-lite` = `824` candidate tokens, `gemini-flash-lite-latest` = `810`, `gemini-3.6-flash` w/ `thinkingLevel: 'minimal'` = `799`, `gemini-3.1-flash-lite` = `763`), 14 IT terms **already consume 74.5%–80.5% of the `1024` `maxOutputTokens` ceiling** with zero thinking overhead.
- **Interaction with omitted `thinkingLevel`:** Because `suggestTerms()` (`api.ts:3994-4004`) passes neither `taskProfile` nor `thinkingLevel`, thinking-enabled models run default dynamic thinking. On mobile networks or slightly more verbose prompts (like Information Technology with `excludeWords`), any model that starts thinking consumes time (>14s timeouts observed across all 6 non-lite models in live probing) or tokens within/against the tight output cap.
- **Silent failure amplification via `repairTruncatedJson()`:** If truncation occurs early (for example while still inside `terms[0]`, or leaving only partially populated item keys `{ "original_term": "Cloud..." }` missing `tw_traditional` and `pinyin`), `repairTruncatedJson()` converts invalid/truncated JSON into `{ terms: [ { original_term: "..." } ] }` (`r.terms.length === 1`). That bypasses `cleanAndParseJson()` error fallback (never retries another model!) and immediately hits `r.terms.length > 0 && validTerms.length === 0` -> **`SUGGEST_TERMS_ALL_INVALID`**.

### Root Cause 2 — `TERM_ITEM_SCHEMA` Lacks `pinyin` Constraint Description & Validator Runs Pre-Cleanup
- Compare `AI_CHAT_RESPONSE_SCHEMA` (`api.ts:2550-2555`) and `pass2Schema` (`api.ts:2710-2713`), which explicitly include a strict schema `description` forbidding Hanzi characters in `pinyin`, against `TERM_ITEM_SCHEMA` (`api.ts:618-627`):
  - `pinyin: { type: 'STRING' }` has **no `description`**.
  - `validateVocabTerm()` rejects the entire term with `invalid_pinyin_type` if `/[\u4e00-\u9fa5]/` matches **anywhere** in `t.pinyin` (e.g., if a model emits `"yún duān (雲端)"` or Mandarin annotations for bilingual IT acronyms like `API`, `CI/CD`, `DNS`).
  - Furthermore, unlike `sendAiChatMessage()` (`api.ts:2631-2637`, which checks/handles Hanzi in Pinyin safely when appropriate or logs schema mismatch cleanly), `suggestTerms()` runs `validateVocabTerm(rawTerm)` **before** any normalization or trimming (`api.ts:4012-4019`), and has **no fallback retry** if 100% of items fail validation.

### Root Cause 3 — Diagnostics Blindness Hides Why Items Were Rejected
Look at `api.ts:4026-4040` and `src/services/diagnostics.ts:122-189, 335-340`:
1. `suggestTerms()` logs `model: 'suggestTerms'`, which fails `SAFE_MODEL_ID_RE` (`diagnostics.ts:189`) and is overwritten to `'unknown'`.
2. It logs `latencyMs: 0` and omits `usageMetadata` (leaving no trace of `thoughtsTokenCount` / `candidatesTokenCount` or `finishReason: MAX_TOKENS`).
3. It appends ``valid_terms:${validTerms.length}`` (`api.ts:4037`), which is stripped by `diagnostics.ts:339` because only `ALLOWLISTED_GUARDRAIL_WARNINGS` and `/^dropped_invalid_terms:\d+$/` survive sanitization.
4. `SUGGEST_TERMS_INVALID` and `SUGGEST_TERMS_ALL_INVALID` are absent from `ALLOWLISTED_ERROR_CODES` (`diagnostics.ts:122-150`), causing `sanitizeErrorForLog()` to collapse them to `'UNKNOWN_ERROR'`.
5. Specific per-term validator error codes (`missing_original_term`, `missing_tw_traditional`, `invalid_pinyin_type`, `invalid_vi_type`) are discarded inside the `suggestTerms()` loop (`api.ts:4012-4016`).

### Root Cause 4 — Defective `excludeWords` Construction (`FieldScreen.tsx:114-136`, `api.ts:3993`)
- `FieldScreen.tsx:114` calls `await getAllVocabulary()` **with no `scope` argument**. That loads **all** rows from both `domain` and `communication` tables, mapping every row into JS objects on every field load.
- `FieldScreen.tsx:127-135` pushes saved `vocabulary` items first (`original_term` and `tw_traditional` = 2 strings per saved item), and only **afterward** appends `prevBatchTermsRef.current` (which also grows unboundedly across Refresh clicks on the same field).
- `suggestTerms()` then executes `exclude.slice(0, 80)` (`api.ts:3993`). Once a user has saved ~40 total items (including unrelated long `communication` sentences!), **all 80 slots are occupied by historical DB sentences**, completely truncating `prevBatchTermsRef.current` and bloating the prompt with non-domain text.

---

## 4. Distinction: Proven vs Inferred Behavior
- **Verified in source & live tests:**
  - Every line of `suggestTerms()`, `TERM_ITEM_SCHEMA`, `validateVocabTerm()`, `repairTruncatedJson()`, `diagnostics.ts` allowlists, and `FieldScreen.tsx` `excludeWords` logic.
  - High token footprint (`763–824` candidate tokens for 14 IT terms out of `1024` ceiling) verified in live probes.
- **Note on non-reproduction in single workstation probe:** During our `2026-12-15` workstation test window, models that returned HTTP 200 (`gemini-3.5-flash-lite`, `gemini-flash-lite-latest`, `gemini-3.1-flash-lite`, and `gemini-3.6-flash` with `minimal`) returned `14/14` valid terms, while all 6 non-lite models under `OMITTED` thinking timed out at 14s and could not reach JSON completion. Because `diagnostics.ts` discards both `validateVocabTerm` reason codes and `finishReason` on `0bf3b16`, the exact triggering model + sub-failure reason on the PO's iPhone cannot be post-hoc reconstructed from existing logs—confirming why closing diagnostics observability (`AI-AUD-03`) is essential alongside fixing thinking budget, `maxOutputTokens`, and truncation safety.
