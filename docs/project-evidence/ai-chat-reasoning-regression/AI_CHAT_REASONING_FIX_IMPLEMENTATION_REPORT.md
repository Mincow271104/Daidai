# DaiDai 2.0 — AI Chat Reasoning Regression Fix Implementation Report

- **Date:** `2026-12-16`
- **Code Branch & Verified Commit:** [`fix/ai-chat-reasoning-output-regression`](https://github.com/Mincow271104/Daidai/tree/fix/ai-chat-reasoning-output-regression) @ [`fbc30f3bae85e19a590c702c534aa58d9c3050a7`](https://github.com/Mincow271104/Daidai/commit/fbc30f3bae85e19a590c702c534aa58d9c3050a7)
- **Parent Baseline:** `bbe91095b837626d1a3a1f9a72cda1995efeff8f` (`fix/ai-latency-field-suggestions-reliability`)
- **Ubuntu CI Run:** [`49696281963`](https://github.com/Mincow271104/Daidai/actions/runs/49696281963) (`completed / success`, `1m27s`)
- **iOS Unsigned IPA Run:** [`49696529889`](https://github.com/Mincow271104/Daidai/actions/runs/49696529889) (`completed / success`, `7m52s`)

---

## 1. Architectural Decision

Instead of removing Pass 2 or reverting to an unbounded `50s` turn timeout, we upgraded **Pass 1** to generate a **validated structured learner-safe draft** matching the `AiChatReply` contract (without internal `audit_notes`), while keeping **Pass 2's independent audit and refinement** inside a bounded **`36,000 ms`** shared turn deadline:

1. **Structured Learner-Safe Pass 1 Schema (`buildAiChatReasoningSchema(lang, false)`):** Requests `thought_summary`, `content`, `primary_phrase` (`tw`, `pinyin`, `vi`, `en`, `explanation`, `role`), `variations`, `key_words`, and `cultural_insight` directly using `thinkingLevel: 'low'` (`pass1Budget = min(14_000, max(5_000, floor(totalBudgetMs * 0.42)))`, `maxAttempts: 3`).
2. **Pass 1 Validation & Pass 2 Guard (`R-11`):** If Pass 1 is caller-aborted, `REQUEST_ABORTED` rethrows immediately. If Pass 1 fails completely, `sendAiChatMessage()` throws cleanly instead of calling Pass 2 with an empty draft.
3. **Pass 2 Independent Audit (`buildAiChatReasoningSchema(lang, true)`):** Audits and refines the serialized structured Pass 1 draft using `thinkingLevel: 'medium'` (avoiding 16s `'high'`-thinking stalls across mobile 4G + free-tier models), requiring `MIN_PASS2_REMAINING_MS = 4_000` and bounded `maxAttempts = min(4, max(2, floor(remaining / 4_000)))`.
4. **Shared Deterministic Normalization (`normalizeAiChatStructuredResult()`):** Applies `normalizeSafeTraditionalCjk(cleanChineseSentence(...))`, `sanitizeAiChatPinyin()` (stripping parenthetical Hanzi and blocking CJK in Pinyin), `validateAiChatResponse()`, zero-bloat empty-`tw` card hiding, `extractValidPhraseRole()` / `resolvePhraseRole()`, and excludes `audit_notes` from learner metadata.
5. **Honest Partial Fallback Classification & UI Notices (`classifyReasoningPass2Failure()`, `resolvePartialReasoningNoticeKey()`):** When Pass 2 encounters a non-abort failure (or `< 4,000 ms` remaining), the validated structured Pass 1 result is returned with `partial_reasoning: true` and an allowlisted `pass2_fallback_reason` (`DEADLINE_EXCEEDED`, `TIMEOUT`, `SERVICE_UNAVAILABLE`, `RATE_LIMITED`, `BILLING_ERROR`, `AUTH_ERROR`, `BAD_REQUEST`, `INVALID_RESPONSE`, `NETWORK_ERROR`, `PASS2_FAILED`). `AiChatScreen.tsx` maps that code to distinct localized VI/EN notices rather than mislabeling 503/400/billing errors as time-budget expiry.
6. **Accurate Diagnostics (`src/services/diagnostics.ts`):** Replaced hardcoded `'gemini-3.5-flash-lite'` / `200` on partial fallback with real `pass1Model`, classified `status`, `errorCategory`, and allowlisted `pass2_reason:<CODE>` warning tokens.

---

## 2. Modified Files (`9` Files, `+1,036 / -260` Lines)

- `src/services/api.ts` — Tuned `AI_CHAT_REASONING` (`36s`, `'low'` / `'medium'`), added `buildAiChatReasoningSchema`, `normalizeAiChatStructuredResult`, `classifyReasoningPass2Failure`, `resolvePartialReasoningNoticeKey`, and updated `sendAiChatMessage()`.
- `src/services/aiPrompts.ts` — Updated `buildAiChatReasoningPass1System()` & `buildAiChatReasoningPass1Prompt()` for structured learner-safe JSON drafts preserving Traditional Chinese, 1-1 Pinyin, `role`, alternatives, quote/analysis preservation, and culture zero-bloat.
- `src/services/diagnostics.ts` — Added `timeout`, `overload_503`, `rate_limit_429`, `auth_error`, `bad_request`, `validation_failed`, and `pass2_reason:<CODE>` allowlist pattern.
- `src/screens/AiChatScreen.tsx` — Wired `resolvePartialReasoningNoticeKey(metadataObj?.pass2_fallback_reason)`.
- `src/i18n/vi.ts` & `src/i18n/en.ts` — Added `partialReasoningServiceNote`, `partialReasoningAuthBillingNote`, `partialReasoningValidationNote`, and clarified `partialReasoningNote`.
- `tests/ai_chat_reasoning_regression_test.mjs` *(new)*, `tests/ai_latency_field_reliability_test.mjs` (`T-REL-09` upgraded), `tests/run_all_tests.mjs`.

## 3. Deliberately Unchanged Areas

- Flash Mode (`sendAiChatMessage('flash')`), Field Suggestions (`FieldScreen.tsx` / `fieldSuggestionsController.ts`), Model Routing / Cooldowns / 429 Classifier / `/models` Cache, Word Context, Roleplay, Home Voice, Conversation, Quests, BYOK SecureStore, Privacy Allowlists, `audio_one_call_enabled = '0'`, and `FINAL_PROJECT_PROPOSAL.md`.
