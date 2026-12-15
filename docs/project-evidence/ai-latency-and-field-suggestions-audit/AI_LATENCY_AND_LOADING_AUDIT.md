# DaiDai 2.0 — AI Latency, Model Fallback & Loading State Root-Cause Audit

- **Audit Date:** 2026-12-15
- **Audited Code Branch & Commit:** `fix/cloud-audio-benchmark-and-privacy-corrections` @ `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994`
- **Documentation Branch:** `docs/ai-latency-and-field-suggestions-audit` *(branched from `docs/course-submission-functional-test-pass` @ `9f1f8383edf943fdd983e902c3bd25b6b9fbbc51`)*
- **Audit Mode:** **Root-Cause Investigation Only** (no application source code, prompts, schemas, or tests modified)

---

## 1. Executive Summary

Following Product Owner (PO) physical iPhone screenshots on cellular (4G) connectivity showing:
1. **Fields tab (`Information Technology`):** Alert *"All returned term suggestions failed validation."*
2. **Fields tab (`Daily Life & Conversation`):** Persistent `"Loading..."` / `"Finding key industry terms..."` spinner

We audited the entire AI invocation, model-routing, validation, loading-lifecycle, and network-precheck pipeline in `0bf3b16`, alongside controlled, non-destructive live HTTP diagnostic probes using the PO-provided runtime key (all credential material kept strictly transient in memory and omitted from every artifact).

### Core Findings

1. **The PO's Gemini credential itself is NOT the blocker:** `GET https://generativelanguage.googleapis.com/v1beta/models?pageSize=100` using header `x-goog-api-key` succeeded with **HTTP 200 in 132 ms**, listing **70 total models**, **51 `generateContent`-capable models**, and **9/9 catalog match** against `AUTHORITATIVE_DEFAULT_MODELS` (`api.ts:317-327`).
2. **Why `suggestTerms()` hangs 14–29+ seconds and looks stuck on `"Loading..."` / `"Finding key industry terms..."`:**
   - `suggestTerms()` (`api.ts:3983-4049`) calls `callGemini()` **without any `taskProfile` or `thinkingLevel`**.
   - As a result, it uses the generic defaults in `callGemini()` (`api.ts:955-958`, `1034-1039`): all **9 models** in `MODEL_POOL`, `thinkingLevel: undefined` (omitted `thinkingConfig`), `requestTimeoutMs = 14,000 ms`, `totalBudgetMs = 25,000 ms`, and `maxAttempts = 6`.
   - **Live probe proof:** Primary model `gemini-3.5-flash-lite` exhibited severe HTTP **503 UNAVAILABLE** volatility (*"This model is currently experiencing high demand"*) at **736–1620 ms** across repeated runs. Whenever `gemini-3.5-flash-lite` (or `gemini-flash-lite-latest`) returns 503 and fallback reaches **any** non-lite Flash/Hydrogen model (`gemini-3.6-flash`, `gemini-4-hydrogen`, `gemini-3.5-flash`, `gemini-3.8-flash`, `gemini-3.7-flash`, `gemini-flash-latest`) with `thinkingConfig` omitted, **all 6 non-lite models hung past the 14,000 ms per-attempt timeout (`AbortError`)**! By contrast, sending `thinkingLevel: 'minimal'` on `gemini-3.6-flash` completed in **3,514 ms** (HTTP 200, 14/14 valid terms, 0 thoughts tokens).
   - Combined with synchronous pre-spinner `await ensureOnline()`, cold `/models` capability discovery (`up to 2,500 ms`), sequential `14,000 ms` timeouts up to the `25,000 ms` budget, zero abort/cancellation on tab or chip switches in `FieldScreen.tsx`, and zero local cache for field suggestions, users on 4G experience 15–30s+ spinners.
3. **Why `"All returned term suggestions failed validation."` (`SUGGEST_TERMS_ALL_INVALID`) triggers structurally:**
   - `FieldScreen.tsx:136` requests **14 terms** (`count = 14`), while `suggestTerms()` (`api.ts:4001`) passes `maxTokens = 1000` (clamped by `callGemini()` to `1024`, `api.ts:1162`). Even with zero thinking tokens, 14 IT terms consume **763–824 output tokens** (~75–80% of `1024`).
   - When a model emits partial/truncated JSON (repaired by `repairTruncatedJson()` into incomplete term object(s) missing `tw_traditional`/`pinyin`) OR emits CJK/Hanzi inside `pinyin` (`TERM_ITEM_SCHEMA` in `api.ts:618-627` has no field description forbidding Hanzi in `pinyin`), `validateVocabTerm()` (`validators.ts:11-26`) rejects every item, leaving `r.terms.length > 0 && validTerms.length === 0`, which throws `SUGGEST_TERMS_ALL_INVALID`.
   - `diagnostics.ts` then obscures the root cause: `suggestTerms` is rewritten to `'unknown'`, `valid_terms:N` is stripped, `SUGGEST_TERMS_ALL_INVALID` is missing from `ALLOWLISTED_ERROR_CODES`, and per-term validation errors (`missing_original_term`, `missing_tw_traditional`, `invalid_pinyin_type`, `invalid_vi_type`) are never recorded.
4. **System-wide latency hazards across other AI screens:**
   - The same missing `taskProfile` / missing `thinkingLevel` bug affects `explainWordInContext()`, `classifyTopicForContent()`, `analyzeChunks()`, `generateFullDialogueScenario()`, `generateDialogueTurn()`, and `generateQuests()`.
   - Even `sendAiChatMessage()` defines `GEMINI_TASK_PROFILES.AI_CHAT` (`api.ts:412-418`) without ever referencing it anywhere in `src/`, and **Reasoning Mode** runs 2 sequential `callGemini()` calls (`medium` + `high` thinking, generic `25,000 ms` budget each = **up to 50,000 ms** worst-case wall time).
   - `FieldScreen.tsx`, `WordContextModal.tsx`, `DialogueModal.tsx`, `HomeScreen.tsx` paste-submit, and `AiChatScreen.tsx` lack `AbortController` cancellation on navigation/chip switch.

---

## 2. Diagnostic Probe Results (Workstation -> Google Gemini REST API)

All live checks below were executed on `2026-12-15` against `https://generativelanguage.googleapis.com/v1beta` from the development workstation using the PO-supplied key in memory only (`x-goog-api-key` header). **Workstation latency reflects wired/local broadband RTT (~132 ms `/models` RTT) and MUST NOT be conflated with physical iPhone 4G radio latency**, which adds higher TCP/TLS handshake and payload round-trip overhead.

### 2.1 Key & Model Capability Discovery

| Check | Endpoint | HTTP Status | Latency (ms) | Observed Result |
|---|---|---|---|---|
| Capability listing | `GET /v1beta/models?pageSize=100` | `200` | `132 ms` | `70` models listed; `51` support `generateContent`; **9/9** `AUTHORITATIVE_DEFAULT_MODELS` present |

### 2.2 `suggestTerms` Model Pool Sweep (IT Prompt, `count=14`, `maxOutputTokens=1024`, `thinkingConfig` Omitted — Exact App Defaults)

| Order in Pool | Model ID | `thinkingLevel` | Status / Error | Latency (ms) | Output / `usageMetadata` | Validation Outcome |
|---|---|---|---|---|---|---|
| 1 | `gemini-3.5-flash-lite` | `OMITTED` | `200` *(volatile: `503` at 1620/1231/736 ms in parallel/adjacent probes)* | `4676 ms` *(when 200)* | `prompt: 73`, `candidates: 824`, `total: 897` | `14/14` valid |
| 2 | `gemini-flash-lite-latest` | `OMITTED` | `200` | `2855 ms` | `prompt: 73`, `candidates: 810`, `total: 883` | `14/14` valid |
| 3 | `gemini-3.6-flash` | `OMITTED` | **`AbortError` (timeout)** | **`14008 ms`** | Timed out at exact `callGemini` 14s cap | Failed (`timeout`) |
| 4 | `gemini-4-hydrogen` | `OMITTED` | **`AbortError` (timeout)** | **`14005 ms`** | Timed out at exact `callGemini` 14s cap | Failed (`timeout`) |
| 5 | `gemini-3.5-flash` | `OMITTED` | **`AbortError` (timeout)** | **`14012 ms`** | Timed out at exact `callGemini` 14s cap | Failed (`timeout`) |
| 6 | `gemini-3.1-flash-lite` | `OMITTED` | `200` | `2282 ms` | `prompt: 73`, `candidates: 763`, `total: 836` | `14/14` valid |
| 7 | `gemini-3.8-flash` | `OMITTED` | **`AbortError` (timeout)** | **`14003 ms`** | Timed out at exact `callGemini` 14s cap | Failed (`timeout`) |
| 8 | `gemini-3.7-flash` | `OMITTED` | **`AbortError` (timeout)** | **`14005 ms`** | Timed out at exact `callGemini` 14s cap | Failed (`timeout`) |
| 9 | `gemini-flash-latest` | `OMITTED` | **`AbortError` (timeout)** | **`14002 ms`** | Timed out at exact `callGemini` 14s cap | Failed (`timeout`) |

### 2.3 Controlled Comparison: Explicit `thinkingLevel` vs `OMITTED` (`maxOutputTokens=1024`)

| Model ID | `thinkingLevel` | Lang | HTTP Status | Latency (ms) | Outcome / Diagnostic Note |
|---|---|---|---|---|---|
| `gemini-3.6-flash` | **`minimal`** | `en` | **`200`** | **`3514 ms`** | `prompt: 68`, `candidates: 799` -> **14/14 valid** (vs **14,008 ms timeout** when omitted) |
| `gemini-3.6-flash` | `OMITTED` *(parallel hit)* | `en` | `429` | `108 ms` | Concurrent request tripped quota/rate-limit body mentioning plan/billing |
| `gemini-3.8-flash` | `low` | `en` | `503` | `8171 ms` | High demand UNAVAILABLE after >8s |
| `gemini-4-hydrogen` | `low` | `en` | `503` | `4333 ms` | High demand UNAVAILABLE |
| `gemini-3.5-flash-lite` | `minimal` | `vi` | `503` | `736 ms` | High demand UNAVAILABLE (confirmed recurring transient 503 on primary model) |
| `gemini-3.1-flash-lite` | `minimal` | `vi` | `200` | `1952 ms` | `prompt: 76`, `candidates: 785` -> **14/14 valid** |

> **Critical Insight on `429` Handling (`api.ts:570, 590, 601`):** When `gemini-3.6-flash` (or `gemini-3.5-flash` in follow-up Probe 3 at `129 ms` / `68 ms`) returned HTTP `429` whose error message included *"You exceeded your current quota, please check your plan and billing details..."*, notice that `classifyGemini429()` (`api.ts:570`) classifies any body containing `'billing'` as `billing_or_tier`, which immediately throws `HTTP_429_BILLING` (`nonRetryableGeminiError: true`, `api.ts:1330-1335`)—stopping all remaining fallback models (even when `gemini-3.1-flash-lite` succeeds in `1.95s`!). This makes any RPM/concurrency collision or model-specific 429 on one fallback model abort the entire fallback chain.

---

## 3. Impact on User-Reported Symptoms (Two Screenshots)

1. **Screenshot 1 (`Information Technology` -> `"All returned term suggestions failed validation."`):**
   - Detailed trace in [FIELD_TERM_SUGGESTIONS_VALIDATION_ROOT_CAUSE.md](./FIELD_TERM_SUGGESTIONS_VALIDATION_ROOT_CAUSE.md).
   - Direct code cause: tight `maxTokens = 1000` (`1024`) for `14` complex bilingual IT items + omitted `thinkingConfig` + `repairTruncatedJson()` producing partial term objects + `validateVocabTerm()` running before cleanup with strict CJK-in-Pinyin rejection and zero schema guidance on `pinyin`, compounded by unscoped `excludeWords` (`getAllVocabulary()` filling the 80-item slice with unrelated conversation sentences) and blind diagnostics.
2. **Screenshot 2 (`Daily Life & Conversation` -> `"Loading..."` / `"Finding key industry terms..."` on 4G):**
   - Detailed trace in [FIELD_LOADING_STATE_AND_ASYNC_RACE_REVIEW.md](./FIELD_LOADING_STATE_AND_ASYNC_RACE_REVIEW.md).
   - Direct code cause: missing `taskProfile`/`thinkingLevel` causing fallback into 14s-timeout thinking models (`gemini-3.6-flash`..`gemini-flash-latest`) after `gemini-3.5-flash-lite` 503s, `25,000 ms` un-profiled budget + `2,500 ms` cold `/models` discovery + pre-spinner `ensureOnline()` wait, zero `AbortController`/request-ID cancellation when switching fields (`Daily -> IT` lets two Gemini calls run in parallel!), and zero suggestion cache.

---

## 4. Accompanying Audit Deliverables

1. [FIELD_TERM_SUGGESTIONS_VALIDATION_ROOT_CAUSE.md](./FIELD_TERM_SUGGESTIONS_VALIDATION_ROOT_CAUSE.md)
2. [FIELD_LOADING_STATE_AND_ASYNC_RACE_REVIEW.md](./FIELD_LOADING_STATE_AND_ASYNC_RACE_REVIEW.md)
3. [AI_WORKFLOW_LATENCY_MATRIX.md](./AI_WORKFLOW_LATENCY_MATRIX.md)
4. [AI_REPRODUCTION_AND_TEST_PLAN.md](./AI_REPRODUCTION_AND_TEST_PLAN.md)
5. [PRODUCT_OWNER_AI_RETEST_CHECKLIST.md](./PRODUCT_OWNER_AI_RETEST_CHECKLIST.md)
6. [AI_AUDIT_ISSUE_REGISTER.md](./AI_AUDIT_ISSUE_REGISTER.md)
7. [AI_LATENCY_AUDIT_CHANGELOG.md](./AI_LATENCY_AUDIT_CHANGELOG.md)
