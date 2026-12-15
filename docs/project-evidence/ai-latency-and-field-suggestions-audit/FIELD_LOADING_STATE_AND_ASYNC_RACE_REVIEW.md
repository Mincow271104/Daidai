# DaiDai 2.0 — Field Loading State, Spinner Persistence & Async Race Review

- **Audited Commit:** `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994` (`fix/cloud-audio-benchmark-and-privacy-corrections`)
- **Reported User Symptom:** On iOS (4G) under **Fields -> Daily Life & Conversation**, the UI remains on `"Loading..."` (header badge, `field.loadingShort`) and `"Finding key industry terms..."` (center spinner, `field.loadingTerms`) for an unacceptably long duration.

---

## 1. Complete Lifecycle Trace of `FieldScreen` Loading

### 1.1 Exact UI States (`src/screens/FieldScreen.tsx`)
- Header status text (`L367-378`): shows `t('field.loadingShort')` (`"Loading..."` / `"Đang tải..."`) while `loading === true`; Refresh button (`<Pressable disabled={loading}>`) is **disabled** whenever `loading` is `true`, leaving the user unable to cancel or retry.
- Body card (`L381-395`): when `loading === true`, unconditionally hides existing `suggestions` and renders `<ActivityIndicator>` + `t('field.loadingTerms')` (`"Finding key industry terms..."` / `"Đang tìm thuật ngữ tiêu biểu..."`). Notice there is **no cancel button**, **no elapsed-time feedback**, and **no cached fallback display**.

### 1.2 Exact Timing & Async Waterfall in `loadSuggestions(fieldKey)` (`FieldScreen.tsx:102-177`)

| Phase | Code Location | Timeout / Budget | Behavior & Latency Risk |
|---|---|---|---|
| **0. Re-entry check** | `FieldScreen.tsx:103` | `0 ms` | `if (loadingFieldRef.current === fieldKey) return;` — Blocks duplicate load **only for the exact same `fieldKey`**. Switching `Daily -> IT -> Daily` or `Daily -> IT` allows overlapping concurrent requests! |
| **1. Network pre-check** | `FieldScreen.tsx:105` -> `network.ts:94-106` | Unbounded native + up to `2000 ms` fallback ping | `await ensureOnline()` runs **BEFORE** `latestRequestedFieldRef`, `loadingFieldRef`, or `setLoading(true)` are updated! On spotty 4G where `Network.getNetworkStateAsync()` throws or stalls, `clients3.google.com/generate_204` fallback adds up to `2000 ms`, during which another field tap can race `ensureOnline()`. |
| **2. Refs & spinner on** | `FieldScreen.tsx:107-110` | `0 ms` | Sets `latestRequestedFieldRef.current = fieldKey`, `loadingFieldRef.current = fieldKey`, `setLoading(true)`. |
| **3. Local DB scan** | `FieldScreen.tsx:114-134` | Scales w/ DB size | Calls `await getAllVocabulary()` (unscoped; fetches & parses all `domain` + `communication` rows on every tab/field load) + merges `prevBatchTermsRef`. |
| **4. SecureStore key init** | `api.ts:995` -> `160-174` | Unbounded first-time IPC | First `callGemini()` awaits `ensureGeminiKeysInitialized()` (SecureStore migration + quota ledger SHA-256 init). Subsequent calls reuse memoized `keyInitPromise`. |
| **5. Cold `/models` discovery** | `api.ts:1122-1127` -> `modelCapabilities.ts:96-147` | Up to **`2500 ms`** (`<= remainingBudgetMs()`) | Every cold app launch, expired 10-min TTL, or key update triggers `GET /v1beta/models?pageSize=100` (paginates if `nextPageToken`) **sequentially** before the first `generateContent` HTTP POST. On 4G, DNS + TLS + JSON listing commonly adds `500–2500 ms`. |
| **6. Un-profiled `callGemini` loop** | `api.ts:955-958, 1145-1502` | `14,000 ms` per attempt / **`25,000 ms`** total budget (`maxAttempts: 6`) | Because `suggestTerms()` passes NO `taskProfile` and NO `thinkingLevel`: <br/>- Primary `gemini-3.5-flash-lite` 503 (`~1.2–2.5s` on 4G) -> fallback to `gemini-flash-lite-latest` (if 503 or rate-limited) -> fallback hits `gemini-3.6-flash` (**`14,000 ms` timeout** because `thinkingLevel` omitted!) -> fallback hits `gemini-4-hydrogen` (`~7–9s` until **`25,000 ms` `DEADLINE_EXCEEDED`**)! |
| **7. Multi-key multiplication risk** | `api.ts:1114-1512` | Bounded by `25,000 ms` & `maxAttempts: 6` | Multiple saved keys can trigger additional `/models` discovery (`2,500 ms` cap each) inside the same budget if key #1 hits non-project-wide errors. |

**Observed & Calculated End-to-End Spinner Duration:**
- **Healthy Flash-Lite path:** `~2.3s–4.7s` API + 4G RTT + `/models` discovery -> **`3s–7s`**
- **503 + Omitted-Thinking Fallback Path (proven in live probes):** `~1.5s` (503) + `~14.0s` (`3.6-flash` timeout) + remaining `~9.5s` (`4-hydrogen` until `25,000 ms` deadline) + pre-spinner `ensureOnline()` -> **`25–28+ seconds`**, matching the persistent `"Loading..."` / `"Finding key industry terms..."` spinner reported by the PO on 4G!

---

## 2. Async Race Conditions, Lifecycle Gaps & UX Flaws

### Race 1 — Cross-Field Concurrent Requests & Missing `AbortController`
- Compare `HomeScreen.tsx:186-196` and `ConversationScreen.tsx:333-361` (which explicitly abort `activeTurnAbortRef` before starting a new turn) against `FieldScreen.tsx:102-186`:
  - `FieldScreen.tsx` has **NO `AbortController`**, **NO `signal` parameter on `suggestTerms()` (`api.ts:3983-4004`)**, and **NO unmount / blur cancellation**.
  - When a user taps `Daily` (starts Request A) and then taps `IT` while Request A is slow (e.g., stuck on a 14s thinking model):
    - `loadingFieldRef.current` is `'daily'`, which does **not** equal `'it'`, so `if (loadingFieldRef.current === fieldKey) return;` passes!
    - Request A is **never aborted**. Request B (`'it'`) starts over the same 4G connection and same Gemini API key, doubling bandwidth contention and increasing the probability of **HTTP 429 rate-limiting** (as observed in Probe 2 when two requests hit `gemini-3.6-flash` concurrently!).
    - In `finally` (`L169-175`), if Request A rejects or completes, `if (latestRequestedFieldRef.current === fieldKey)` prevents Request A from turning off Request B's spinner—good—**unless** the user taps `Daily -> IT -> Daily` while Request A (`'daily'`) is still in flight:
      1. Tap 1 (`Daily`): Request A running (`loadingFieldRef = 'daily'`, `latestRequestedFieldRef = 'daily'`).
      2. Tap 2 (`IT`): Request B running (`loadingFieldRef = 'it'`, `latestRequestedFieldRef = 'it'`). Notice Request A's `finally` hasn't run yet, so `loadingFieldRef` was overwritten to `'it'`.
      3. Tap 3 (`Daily`): `loadingFieldRef.current === 'it' !== 'daily'`, so Request C (`Daily`) starts! Now **two `'daily'` requests (A and C)** share `fieldKey === 'daily'`. When older Request A finishes or times out **first**, `latestRequestedFieldRef.current === 'daily'` is **TRUE**, so Request A clears `loadingFieldRef.current = null` and calls **`setLoading(false)` prematurely** while Request C is still running (or vice versa, overwrites newer suggestions)! Without a monotonic `requestIdRef`, `fieldKey` equality cannot distinguish Request A from Request C.

### Race 2 — `useEffect` Dependency Trigger & No Retry When Switching Back After Failure
- `FieldScreen.tsx:180-186`:
  ```ts
  useEffect(() => {
    if (field && field !== lastLoadedFieldRef.current) {
      lastLoadedFieldRef.current = field;
      prevBatchTermsRef.current = [];
      loadSuggestions(field);
    }
  }, [field, loadSuggestions]);
  ```
- **Issue A (Stale `lastLoadedFieldRef` after failure):** `lastLoadedFieldRef.current = field` is set **before** knowing whether `loadSuggestions(field)` succeeded. If loading fails (4G blip or 14s timeout) and the user stays on or navigates away and returns to the Field tab with `field` unchanged, `suggestions` remains empty (`"Tap Refresh to load new suggestions"`), never auto-retrying.
- **Issue B (No `isFocused` gate):** Initial mount of the Tab Navigator hydrates `useFieldStore` (`default 'daily'`) and runs `loadSuggestions('daily')` **even while the user is still on the `Home` tab** (or during tab hydration when `fieldStore.load()` switches `'daily'` -> persisted `'it'`), causing background Gemini calls and quota consumption before the user ever opens `Fields`—and racing with a user-initiated tap immediately upon switching to `Fields`!

### Race 3 — Pre-Spinner `ensureOnline()` Window
- At `FieldScreen.tsx:105`, `await ensureOnline(...)` executes before `latestRequestedFieldRef.current = fieldKey` (`L107`) and before `loadingFieldRef.current = fieldKey` (`L108`). Double-tapping or switching rapidly while `checkNetworkStatus()` is pending bypasses both guards entirely.

### Race 4 — Zero Client/SQLite Cache for Field Suggestions
- Unlike `analyzeText()`, `translateInstantFirstPass()`, `explainWordInContext()`, `analyzeChunks()`, `classifyTopicForContent()`, and `analyzeBackgroundSecondPass()` (all of which check `ai_cache` in SQLite at 0 ms before touching the network), `suggestTerms()` / `FieldScreen` has **zero persistence or in-memory per-field cache**. Every field switch `Daily -> IT -> Daily` re-fetches 14 terms from Gemini over 4G.

---

## 3. Cross-Screen Cancellation & Stuck-Spinner Audit

| Screen / Modal | Has `AbortController`? | Has Unmount/Close Guard? | Stale-Response / Concurrency Risk |
|---|---|---|---|
| `HomeScreen.tsx` (voice) | Yes (`activeTurnAbortRef`) | Yes (`L65`) | Good — voice turns cancel cleanly. |
| `HomeScreen.tsx` (paste text) | **No** (`L290`) | **No** | Cannot abort slow `analyzeText()` if user closes/switches. |
| `ConversationScreen.tsx` (Pass 1 & 2) | Yes (`activeTurnAbortRef`, `activePass2AbortRef`) | Yes (`L79`, `L88`) | Good — aborts cleanly. |
| `FieldScreen.tsx` | **No** | **No** | Overlapping `Daily`/`IT` requests, `Daily->IT->Daily` same-key race, mount-time prefetch on non-focused tab. |
| `WordContextModal.tsx` | **No** (`L51-88`, `L92-123`) | **No** (`isLoading` overwritten on close/reopen) | Closing modal mid-request and tapping a different word allows earlier `explainWordInContext` / `classifyTopicForContent` to overwrite newer word UI! |
| `AiChatScreen.tsx` | **No** (`L361` no `signal`) | **No** | `activeSessionIdRef` guards message append (`L378`), good, but Reasoning mode (~50s max) cannot be aborted when switching sessions or tabs. |
| `DialogueModal.tsx` | **No** (`L134`, `L192`) | **No** (`isGeneratingRef`) | Single-flight boolean `isGeneratingRef` prevents duplicate calls, good, but `loadingScenarioId` cannot be cancelled if user closes modal. |
| `QuestScreen.tsx` | N/A (0 Gemini calls) | Offline-only (`offlineQuiz.ts`) | Instant local SQLite loading (`buildOfflineReviewSessionQuests`). |
