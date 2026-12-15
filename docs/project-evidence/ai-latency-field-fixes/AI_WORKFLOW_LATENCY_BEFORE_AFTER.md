# DaiDai 2.0 — AI Workflow Latency & Reliability: Before vs. After

- **Before Commit:** `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994` *(baseline audited on `2026-12-15`)*
- **After Commit:** `bbe91095b837626d1a3a1f9a72cda1995efeff8f` (`fix/ai-latency-field-suggestions-reliability`)
- **Measurement Caveat:** All live HTTP timings below were measured from a **wired workstation broadband environment** (`~132 ms` `/models` RTT) using ephemeral memory-only BYOK execution. **Physical iPhone 4G/LTE cellular timings are NOT claimed** and remain pending Product Owner testing in `PRODUCT_OWNER_AI_RETEST_CHECKLIST.md`.

---

## 1. Architectural & Budget Comparison Across Workflows

| Workflow | Before (`0bf3b16`) | After (`bbe9109`) | Expected User-Facing Impact |
|---|---|---|---|
| **Fields: `suggestTerms()`** | Generic 9-model pool; `thinkingConfig` omitted (`14,002–14,012 ms` hangs on all 6 non-lite models); `25s` total budget; `1024`-token cap for 14 items -> `SUGGEST_TERMS_ALL_INVALID`; no cache; no cancel; pre-mount fetch. | `FIELD_TERM_SUGGESTIONS` (`minimal`, `9s`/`14s`/`4`); `3.1-flash-lite` promoted ahead of Flash/Hydrogen; `2048`-token cap; partial-valid preservation + 1 bounded retry; 15m per-field+locale cache; focus gate; `AbortController` + Cancel button; domain-only `<=50` exclusions. | Avoids 14s omitted-thinking fallback stalls and token-cap validation failures; instant repeat tab switches via cache; immediate cancel on chip/tab leave. |
| **Word Context (`WordContextModal`)** | Both `explainWordInContext` and `classifyTopicForContent` omitted `thinkingLevel` (`2 x 25s = up to 50s` sequential); no modal-close/word-change abort. | Both use `LIGHTWEIGHT_LOOKUP` (`minimal`, `9s`/`14s`/`4`) + `AbortController` + word/open guard + request ID. | Faster uncached lookups; switching words or closing modal immediately aborts stale background work. |
| **Chunk Breakdown (`analyzeChunks`)** | Generic `MODEL_POOL`, omitted `thinkingLevel` (`25s`). | `LIGHTWEIGHT_LOOKUP` (`minimal`, `9s`/`14s`/`4`) + optional `AbortSignal`. | Eliminates omitted-thinking hang risk. |
| **AI Chat: Flash Mode** | `AI_CHAT` profile unused; passed `overrideModels` -> generic `6` attempts / `25s`; no `signal`. | Uses wired `GEMINI_TASK_PROFILES.AI_CHAT` (`minimal`, `12s`/`20s`/`5`), promoted `3.1-flash-lite`, + `AiChatScreen` `AbortController`. | Faster Flash-Lite failover; cancels cleanly on chat close/session switch. |
| **AI Chat: Reasoning Mode** | 2 independent `25s` calls = **`up to 50s`**, `12` total HTTP attempts, no cancel, Pass 2 timeout discarded Pass 1 answer. | Shared `32s` deadline (`AI_CHAT_REASONING`, Pass 1 capped at `<= 14s` / `45%`); returns honest partial Pass 1 draft with localized notice (`partialReasoningNote`) if Pass 2 times out; cancellable via `AbortController`. | Prevents 50s runaway hangs and preserves Pass 1 answer if Pass 2 fails/times out under 4G latency. |
| **Roleplay (`DialogueModal` / Quests)** | `generateFullDialogueScenario`, `generateDialogueTurn`, `generateQuests` omitted `thinkingLevel` (`25s`), non-cancellable modal. | `ROLEPLAY_GENERATION` (`minimal`, `12s`/`18s`/`4`) + `DialogueModal` `AbortController` on close/unmount. *(Quests review runtime remains 100% offline SQLite `<50 ms`.)* | Prevents 14s omitted-thinking stalls during custom scenario generation and cancels on modal dismiss. |
| **Home Voice & Text Paste** | Voice had `22s` shared deadline; Paste lacked `AbortController`. | Voice profiles + promoted `3.1-flash-lite` + `HomeScreen` paste `AbortController` on unmount. | Faster Flash-Lite failover when `3.5-flash-lite` hits `503`. |
| **Conversation 2-Step + Pass 2** | Shared `22s` Pass 1 + detached `14s` Pass 2; `3.5-flash-lite` `503` fell directly into `3.6-flash`. | Promoted `3.1-flash-lite` in `AUDIO_STT` & `TEXT_TRANSLATION` (`2,170 ms` class vs heavier Flash models) + timeout cooldown. | Faster 503 failover without losing existing guardrails. |
| **Cold `/models` Discovery** | Uncoalesced `GET /models` up to `2,500 ms` on every cold start / TTL expiry. | In-flight coalescing + SHA-256 fingerprint-keyed persistent `ai_cache` (`cap_models:v1:<sha256>`). | `0 ms` discovery overhead on subsequent warm launches within TTL; single probe under concurrent bursts. |

---

## 2. Observed Workstation Live Probes (`2026-12-15`)

*Scope Note: All live numbers below are verbatim workstation observations recorded during engineering verification on `2026-12-15`; they demonstrate server/SDK failover behavior against live `generativelanguage.googleapis.com`, not mobile cellular conditions.*

### Before (`0bf3b16`) — Baseline Sweep (`suggestTerms`, IT, `count=14`, `thinkingConfig` Omitted)
- `/models?pageSize=100`: `200` in **`132 ms`** (`70` models, `51` `generateContent`, `9/9` catalog match).
- `gemini-3.5-flash-lite`: intermittent **`503`** (`736 ms`, `1,231 ms`, `1,620 ms`) vs **`4,676 ms`** `200` (`824` cand tokens).
- `gemini-flash-lite-latest`: `200` in **`2,855 ms`** (`810` cand tokens).
- `gemini-3.1-flash-lite`: `200` in **`2,282 ms`** (`en`, `763` cand tokens) / **`1,952 ms`** (`vi`, `785` cand tokens) *(previously ranked #6 behind 3 hung models!)*.
- **6/6 non-lite models** (`3.6-flash`, `4-hydrogen`, `3.5-flash`, `3.8-flash`, `3.7-flash`, `flash-latest`) with omitted thinking: **ALL 6 timed out at `14,002–14,012 ms` (`AbortError`)**.
- Controlled fix check (`gemini-3.6-flash` + `thinkingLevel: 'minimal'`): **`3,514 ms`** (`200`, `14/14` valid).

### After (`fix/ai-latency-field-suggestions-reliability` -> `bbe9109`) — Bounded Workstation Probes (`task-5945` & `task-5969`, `2026-12-15`)
1. **`suggestTerms('it', ..., 14)` (`FIELD_TERM_SUGGESTIONS`):** Primary `gemini-3.5-flash-lite` stalled cleanly at the `9,000 ms` per-attempt timeout (`9,006 ms`) -> automatically cooled down and switched to fallback `gemini-flash-lite-latest` (**`2,877 ms`**, `12,073 ms` end-to-end inside `14,000 ms` total budget) -> **`200`, `14/14` valid terms** (`234` prompt / `744` cand / `978` total tokens, `finish_reason: STOP`).
2. **`suggestTerms('daily', ..., 14)`:** Cooled-down `3.5-flash-lite` was **skipped immediately (`0 ms` wasted)** -> `flash-lite-latest` returned `503` in `853 ms` -> fell back to `gemini-3.1-flash-lite` in **`2,170 ms`** (**`3,023 ms` total**) -> **`200`, `14/14` valid terms** (`242` prompt / `741` cand / `983` total tokens).
3. **`sendAiChatMessage('flash')` (on final pool order matching `bbe9109`):** `3.5-flash-lite` `503` + `flash-lite-latest` `503` -> automatically fell back to #3 `gemini-3.1-flash-lite` (**`4,018 ms` request**, **`9,602 ms` total** including `134 ms` cold `/models` discovery) -> **`200`**.
4. **Immediate `explainWordInContext('伺服器')`:** Reused cached capability discovery (**`0 ms` discovery**) and routed directly around cooled 503 models to `gemini-3.1-flash-lite` -> **`1,154 ms` total (`200`)**.
