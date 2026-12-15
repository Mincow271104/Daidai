# DaiDai 2.0 — Cross-Screen AI Cancellation & Session Lifecycle Review (`AI-AUD-05`, `08`, `09`, `11`)

- **Fixed Commit:** [`bbe91095b837626d1a3a1f9a72cda1995efeff8f`](https://github.com/Mincow271104/Daidai/commit/bbe91095b837626d1a3a1f9a72cda1995efeff8f)
- **Reviewed Modules:** `FieldScreen.tsx`, `fieldSuggestionsController.ts`, `AiChatScreen.tsx`, `WordContextModal.tsx`, `DialogueModal.tsx`, `HomeScreen.tsx`, `ConversationScreen.tsx`

---

## 1. End-to-End Cancellation Coverage Matrix

Every interactive AI screen and modal now propagates `AbortSignal` into `api.ts` (which forwards it cleanly into `fetch` *and* `assertTurnNotExpiredOrAborted()` before/after network prechecks) and guards state updates with request-ID / mount / active checks:

| Screen / Component | Trigger(s) Protected | Signal Propagation | Race Guard | Timeout Cooldown Safe? |
|---|---|---|---|---|
| **FieldScreen (`FieldSuggestionRequestManager`)** | Rapid chip switch, tab blur (`!isFocused`), unmount, manual Refresh supersede, user Cancel button (`field.cancelBtn`) | `suggestTerms(..., { signal })` | Monotonic `requestId` + `isCurrent()` | **Yes:** caller `signal.aborted` skips `markModelCooldown()`. |
| **AiChatScreen** | New send while pending, session switch/create/delete, screen unmount | `sendAiChatMessage(..., { signal })` + Reasoning shared `deadlineAtMs` | `activeRequestAbortRef` + `activeRequestIdRef` + mounted guard | **Yes:** cancellation aborts cleanly without error noise; Reasoning Pass 2 timeout preserves Pass 1 draft cleanly. |
| **WordContextModal** | Modal `visible = false`, `word` prop change, explicit Deep Analyze re-trigger, unmount | `explainWordInContext(..., { signal })` & `classifyTopicForContent(..., { signal })` | Per-load `AbortController` + active token + open-check | **Yes:** prevents stale Word A explanation/classification from overwriting Word B. |
| **DialogueModal** | Custom scenario generation cancelled on modal close, tab switch, or unmount | `generateFullDialogueScenario(..., { signal })` | `AbortController` cleanup in `useEffect` / close handler | **Yes:** prevents orphaned modal scenario calls updating closed state. |
| **HomeScreen** | Unmount during paste-text analysis *(voice already wired via `activeTurnAbortRef`)* | `analyzeText(..., { signal })` | `pasteAbortRef` + mounted check | **Yes.** |
| **ConversationScreen** *(previously hardened in `0bf3b16`)* | Session switch/create/delete, foreground abort, Pass 2 cleanup | `activeTurnAbortRef` & `activePass2AbortRef` | Preserved unchanged | **Yes.** |

---

## 2. AI Chat Reasoning Lifecycle Guarantee (`AI-AUD-08`)

Prior behavior ran Pass 1 (`medium`) and Pass 2 (`high`) with two unshared `25,000 ms` deadlines (`up to 50,000 ms` total) and discarded Pass 1 if Pass 2 timed out. In `bbe9109`:
1. `sendAiChatMessage('reasoning')` allocates **1 shared deadline** (`Date.now() + GEMINI_TASK_PROFILES.AI_CHAT_REASONING.totalBudgetMs` = `32,000 ms`).
2. Pass 1 (`medium` thinking) is bounded to at most **`min(14_000 ms, 45% of remaining budget)`**, ensuring Pass 2 retains meaningful budget and respects any outer `AbortSignal`.
3. Pass 2 runs only on the remaining shared budget; if Pass 2 throws a non-abort timeout/503 failure after Pass 1 succeeded, `sendAiChatMessage()` returns the **honest Pass 1 response** flagged with `metadata.partial_reasoning = true`, and `AiChatScreen.tsx` displays `t('aiChat.partialReasoningNote')` instead of failing the entire chat turn.
4. Verified in automated subtest **`T-REL-09`** (`tests/ai_latency_field_reliability_test.mjs`).
