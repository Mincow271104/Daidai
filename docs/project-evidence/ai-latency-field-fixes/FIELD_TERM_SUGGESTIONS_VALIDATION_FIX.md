# DaiDai 2.0 — Field Term Suggestions Validation & Exclusion Fix (`AI-AUD-02`, `AI-AUD-07`)

- **Fixed Commit:** [`bbe91095b837626d1a3a1f9a72cda1995efeff8f`](https://github.com/Mincow271104/Daidai/commit/bbe91095b837626d1a3a1f9a72cda1995efeff8f)
- **Primary Modules:** `src/services/api.ts`, `src/services/validators.ts`, `src/services/aiPrompts.ts`, `src/services/fieldSuggestionsController.ts`, `src/screens/FieldScreen.tsx`

---

## 1. Root Cause Recap (`0bf3b16`)

Product Owner iPhone screenshots showed **Fields -> Information Technology** raising `"All returned term suggestions failed validation."` (`SUGGEST_TERMS_ALL_INVALID`). Code inspection and live token measurements proved three compounding defects:
1. `FieldScreen` requested `count = 14` while `suggestTerms()` passed `maxTokens = 1000` (clamped to `1024`), leaving insufficient headroom once output tokens reached `763–824` (or whenever fallback models emitted thinking tokens). Partial JSON repaired by `repairTruncatedJson()` yielded incomplete `terms[]` objects.
2. `TERM_ITEM_SCHEMA.pinyin` lacked any description forbidding parenthetical Hanzi/CJK annotations (e.g., `"shì fú qì (伺服器)"`), causing `validateVocabTerm()` (`validators.ts`) to reject otherwise valid terms before any cleanup ran.
3. `FieldScreen` passed `getAllVocabulary()` unscoped (`communication` sentences + `domain` terms, two strings per row before `prevBatchTermsRef`) and sliced to 80 items—crowding out recent session batches once saved rows grew.

---

## 2. Implemented Fixes (`bbe9109`)

### 2.1 Output Token Budget & Truncation Handling (`AI-AUD-02`)
- **Output ceiling (`src/services/api.ts`):** When `count >= 10` (such as `FieldScreen`'s `count = 14`), `suggestTerms()` requests `maxTokens = 2048` (still honoring `thinkingLevel: 'minimal'` from `GEMINI_TASK_PROFILES.FIELD_TERM_SUGGESTIONS`).
- **Finish-reason detection (`callGeminiWithMeta`):** Exposes candidate `finishReason` alongside parsed JSON so `suggestTerms()` detects `finishReason === 'MAX_TOKENS'` rather than blindly treating truncated repaired JSON as a healthy complete batch.
- **Zero-valid `MAX_TOKENS` handling:** If truncation (`finishReason === 'MAX_TOKENS'`) leaves `0` valid terms, `suggestTerms()` throws typed `MAX_TOKENS_TRUNCATION` (or retries once within the remaining `deadlineAtMs` budget) rather than misleadingly surfacing a pure schema alert.

### 2.2 Schema Constraint, Deterministic Cleanup & Partial-Batch Preservation (`AI-AUD-02`)
- **Prompt & schema guidance:** Updated `TERM_ITEM_SCHEMA.pinyin.description` (`api.ts`) and `buildSuggestTermsPrompt()` (`aiPrompts.ts`) to require tone-marked Latin Pinyin with zero Hanzi characters inside `pinyin`.
- **Safe deterministic cleanup (`src/services/validators.ts`):** Added `sanitizeParentheticalHanziFromPinyin()` which runs strictly on parenthetical trailing/inline CJK annotations (e.g., `"chā jìn (插進)"` -> `"chā jìn"`) *prior* to `validateVocabTerm()`, while `validateVocabTerm()` remains strict against corrupted Hanzi Pinyin or empty/whitespace Pinyin and keeps Traditional Chinese + English code-switching validation intact.
- **Partial valid batch preservation + single bounded recovery:** `sanitizeAndValidateSuggestedTerms()` validates each term individually and records per-category counts (`validation_err_<reason>:N`, `valid_terms:N`, `dropped_invalid_terms:N`). If `>= 1` valid terms survive (and fewer than half were dropped / not catastrophically broken), valid terms are returned cleanly without discarding the whole batch. If `0` valid terms survive (or severe truncation occurred) and sufficient budget remains inside the single shared deadline, at most **1** bounded format/truncation recovery retry executes before emitting `SUGGEST_TERMS_ALL_INVALID` / `MAX_TOKENS_TRUNCATION` with safe user-facing banner copy (`field.validationRetryMsg`).

### 2.3 Scoped Exclusion List (`AI-AUD-07`)
- Extracted `buildFieldExclusionWords()` in `src/services/fieldSuggestionsController.ts` and wired `FieldScreen.tsx` to query **`getAllVocabulary('domain')`** instead of unscoped `getAllVocabulary()`.
- Ordering priority: (1) `prevBatchTermsRef` (most recent displayed batch, deduped), (2) active `fieldKey` domain terms first, (3) remaining domain terms, strictly capped at `<= 50` entries and `<= 1,200` total characters so Communication Mode chat sentences never pollute Domain suggestions or evict recent batches.

---

## 3. Automated Proof (`tests/ai_latency_field_reliability_test.mjs`)

- **`T-REL-01`:** Confirms `suggestTerms()` uses `FIELD_TERM_SUGGESTIONS` profile, sends `thinkingLevel: 'minimal'`, sets `maxOutputTokens >= 2048` for `count = 14`, and includes the non-Hanzi `pinyin` description in `responseSchema`.
- **`T-REL-02`:** Confirms parenthetical Hanzi inside `pinyin` is safely cleaned, whitespace/empty `pinyin` items are rejected individually, and valid sibling items in a mixed batch are preserved (`valid_terms` + `dropped_invalid_terms`).
- **`T-REL-03`:** Confirms `finishReason === 'MAX_TOKENS'` triggers at most 1 bounded recovery attempt within the shared deadline and fails cleanly with `MAX_TOKENS_TRUNCATION` / `SUGGEST_TERMS_ALL_INVALID` rather than looping.
- **`T-REL-04`:** Confirms `buildFieldExclusionWords()` ignores `communication` rows, preserves recent `prevBatchTermsRef` and active-field terms ahead of other fields, and enforces `<= 50` items / `<= 1,200` chars.

Physical-device verification (`PO-AI-FIX-01`, `PO-AI-FIX-02`, `PO-AI-FIX-05`) remains **`PENDING`** in [PRODUCT_OWNER_AI_RETEST_CHECKLIST.md](./PRODUCT_OWNER_AI_RETEST_CHECKLIST.md).
