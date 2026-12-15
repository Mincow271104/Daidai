# DaiDai 2.0 — Field Loading Race, AbortController Cancellation & Cache Fix (`AI-AUD-05`, `AI-AUD-06`)

- **Fixed Commit:** [`bbe91095b837626d1a3a1f9a72cda1995efeff8f`](https://github.com/Mincow271104/Daidai/commit/bbe91095b837626d1a3a1f9a72cda1995efeff8f)
- **Primary Modules:** `src/services/fieldSuggestionsController.ts`, `src/screens/FieldScreen.tsx`, `src/i18n/en.ts`, `src/i18n/vi.ts`

---

## 1. Root Cause Recap (`0bf3b16`)

1. Switching chips rapidly (`Daily -> IT -> Daily`) left overlapping `suggestTerms()` network calls in flight without `AbortController`, allowing stale completions or timeouts to race.
2. `await ensureOnline()` ran *before* request-tracking guards were registered.
3. `lastLoadedFieldRef` was assigned before `suggestTerms()` succeeded, blocking automatic reload when returning after a transient error.
4. `FieldScreen` lacked suggestion caching (re-fetching Gemini on every tab switch) and fired `suggestTerms()` on initial mount even before the user navigated to the Fields tab.

---

## 2. Implemented Fixes (`bbe9109`)

### 2.1 `FieldSuggestionRequestManager` & Deterministic Request Lifecycle (`AI-AUD-05`)
Created `src/services/fieldSuggestionsController.ts` with pure, testable coordination primitives:
- **`FieldSuggestionRequestManager.beginRequest(reason)`:** Synchronously *before* `await ensureOnline()`, aborts any previously active `AbortController`, creates a fresh `AbortController` + signal, increments the monotonic `requestId`, and exposes `isCurrent(requestId, controller)`.
- **`cancelActive(reason)` & `complete(requestId, controller)`:** Triggered in `FieldScreen` on:
  - Field/chip change
  - Tab blur (`!isFocused`)
  - Component unmount
  - Explicit user tap on the new loading **`Cancel`** button (`field.cancelBtn`)
- **`executeFieldSuggestionLoad()`:** Guarantees in `try/finally` that spinner/loading state clears cleanly once the latest request finishes, throws, or aborts, and updates `lastLoadedFieldKey` **only upon a verified non-empty/valid load**.

### 2.2 Focus Gating, Per-Field/Per-Locale Caching & Non-Destructive Error UX (`AI-AUD-06`)
- **Focus gate:** Auto-load in `FieldScreen.tsx` checks `useIsFocused()`, preventing unnecessary Gemini calls while the user is on other tabs at app startup.
- **15-minute two-tier cache:** Cached per `(fieldKey, lang)` in both fast in-memory map and SQLite `ai_cache` (`TTL = 15 minutes`). Cache entries are explicitly bypassed when tapping **Refresh** (`invalidateFieldSuggestionsCache()`), and individual saved terms are evicted from the cached list upon saving (`removeSavedTermFromFieldCache()`), preserving fresh UI feedback without an extra network round-trip.
- **Non-blocking inline error UX:** Replaced jarring modal `Alert.alert(...)` validation errors with an inline retryable banner (`field.validationRetryMsg`, `field.noNewAfterFilter`, `field.retryBtn`) plus `field.cachedBanner` when serving a valid cached batch.

---

## 3. Automated Proof (`tests/ai_latency_field_reliability_test.mjs`)

- **`T-REL-05`:** Proves unfocused mounts trigger zero Gemini calls, `(fieldKey, lang)` keys isolate `en` vs `vi` caches, 15-min TTL expiry triggers re-fetch, manual Refresh bypasses cache, and saving a term updates/evicts it from cache.
- **`T-REL-06`:** Exercises rapid `Daily -> IT -> Daily` races, slow promise resolution/rejection, pending `ensureOnline()` interruption, explicit `cancel()`, and tab blur/unmount—verifying previous signals abort and `loading` never remains stuck `true`.

Physical-device verification (`PO-AI-FIX-03`, `PO-AI-FIX-04`, `PO-AI-FIX-06`) remains **`PENDING`** in [PRODUCT_OWNER_AI_RETEST_CHECKLIST.md](./PRODUCT_OWNER_AI_RETEST_CHECKLIST.md).
