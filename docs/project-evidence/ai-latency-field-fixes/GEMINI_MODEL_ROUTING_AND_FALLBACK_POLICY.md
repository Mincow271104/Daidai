# DaiDai 2.0 — Gemini Task Profiles, Fallback Routing, Cooldown & `/models` Discovery Policy

- **Fixed Commit:** [`bbe91095b837626d1a3a1f9a72cda1995efeff8f`](https://github.com/Mincow271104/Daidai/commit/bbe91095b837626d1a3a1f9a72cda1995efeff8f)
- **Primary Modules:** `src/services/api.ts`, `src/services/modelCapabilities.ts`, `src/database/repository.ts`
- **Addressed Audit Issues:** `AI-AUD-01`, `AI-AUD-04`, `AI-AUD-08`, `AI-AUD-09`, `AI-AUD-10`

---

## 1. Root Cause Recap (`0bf3b16`)

1. **Un-profiled workflows & omitted `thinkingConfig`:** Seven functions (`suggestTerms`, `explainWordInContext`, `classifyTopicForContent`, `analyzeChunks`, `generateFullDialogueScenario`, `generateDialogueTurn`, `generateQuests`) omitted `taskProfile`/`thinkingLevel`, leaving `thinkingConfig` undefined. Live workstation probes proved **6/6** non-lite Flash/Hydrogen models timed out at `14,002–14,012 ms` whenever `thinkingConfig` was omitted, turning primary `gemini-3.5-flash-lite` 503 volatility (`736–1620 ms`) into repeated 14s hangs.
2. **Inefficient pool order & dead `AI_CHAT` profile:** `gemini-3.1-flash-lite` (`2,170–2,282 ms` / `1,952 ms`) sat behind three heavy Flash/Hydrogen models, and `GEMINI_TASK_PROFILES.AI_CHAT` was never referenced.
3. **Aggressive `429` billing abort:** `classifyGemini429()` matched `'billing'` inside generic quota copy (*"please check your plan and billing details"*), throwing non-retryable `HTTP_429_BILLING` and halting fallback to healthy Flash-Lite models.
4. **No timeout cooldown:** `AbortError` timeouts did not mark `markModelCooldown(modelId)`, forcing subsequent calls to retry the exact same stalled model.
5. **Cold `/models` discovery overhead:** Every cold launch or cache clear triggered sequential `GET /v1beta/models?pageSize=100` (`up to 2,500 ms`) with zero concurrency coalescing or persistent cache.

---

## 2. Approved & Implemented `GEMINI_TASK_PROFILES` (`src/services/api.ts`)

`gemini-3.1-flash-lite` is now promoted to #3 directly after `gemini-3.5-flash-lite` and `gemini-flash-lite-latest` across latency-sensitive pools, and every profile supplies explicit `thinkingLevel` mapped safely through `resolveSupportedThinkingLevel()`:

| Profile Name | Model Pool Order (`selectAuthoritativeModelPool`) | `thinkingLevel` | `timeoutMs` | `totalBudgetMs` | `maxAttempts` | Workflows Using Profile |
|---|---|---|---|---|---|---|
| `AUDIO_STT` | `3.5-flash-lite` -> `flash-lite-latest` -> `3.1-flash-lite` -> `3.6-flash` -> `3.8-flash` | `minimal` | `12,000` | `18,000` | `4` | `transcribeSpeech`, 2-step `processAudio` |
| `AUDIO_TO_TRANSLATION` | Above + `4-hydrogen` | `minimal` | `14,000` | `22,000` | `4` | `processAudioOneCall`, `translateAudioTurnOneCall` |
| `TEXT_TRANSLATION` | `3.5-flash-lite` -> `flash-lite-latest` -> `3.1-flash-lite` -> `3.6-flash` -> `3.8-flash` | `minimal` | `11,000` | `16,000` | `4` | `analyzeText`, `translateInstantFirstPass`, `analyzeChunks` *(also wired via profile/default)* |
| `BACKGROUND_ENRICHMENT` | `3.5-flash-lite` -> `3.6-flash` | `minimal` | `11,000` | `14,000` | `3` | `analyzeBackgroundSecondPass` |
| `FIELD_TERM_SUGGESTIONS` *(new)* | `3.5-flash-lite` -> `flash-lite-latest` -> `3.1-flash-lite` -> `3.6-flash` -> `3.8-flash` | `minimal` | **`9,000`** | **`14,000`** | `4` | `suggestTerms()` |
| `LIGHTWEIGHT_LOOKUP` *(new)* | `3.5-flash-lite` -> `flash-lite-latest` -> `3.1-flash-lite` -> `3.6-flash` -> `3.8-flash` | `minimal` | **`9,000`** | **`14,000`** | `4` | `explainWordInContext()`, `classifyTopicForContent()`, `analyzeChunks()` |
| `ROLEPLAY_GENERATION` *(new)* | Above + `4-hydrogen` | `minimal` | `12,000` | `18,000` | `4` | `generateFullDialogueScenario()`, `generateDialogueTurn()`, `generateQuests()` |
| `AI_CHAT` *(wired)* | `AI_CHAT_MODELS` (`3.5-fl`, `fl-latest`, `3.1-fl`, `3.6-fl`, `4-h`, `3.5-f`, `3.8-f`) | `minimal` | `12,000` | `20,000` | `5` | `sendAiChatMessage('flash')`, `generateSituationalPhrases()` |
| `AI_CHAT_REASONING` *(new)* | `AI_CHAT_MODELS` | `medium` *(Pass 1 <= 14s / 45%; Pass 2 share remainder)* | `16,000` | **`32,000`** *(shared)* | `6` | `sendAiChatMessage('reasoning')` |

*Safety floor preserved:* `resolveSupportedThinkingLevel()` automatically promotes `'minimal'` -> `'low'` for `gemini-3.8-flash` / `gemini-4-hydrogen` to avoid HTTP 400 invalid-thinking-level rejections while preventing omitted-thinking hangs.

---

## 3. Tightened `429` Classification & Timeout Cooldown (`AI-AUD-04`)

- **Tightened `classifyGemini429()`:** Returns `'billing_or_tier'` **only** on structured API billing/tier reasons or explicit billing-disabled/account-suspended phrases—never on generic quota advice such as *"please check your plan and billing details"*, which classifies as retryable quota/RPM fallback so healthy fallback models (`gemini-3.1-flash-lite`) or secondary BYOK keys can still serve the turn.
- **Timeout & overload cooldowns:** Internal per-attempt `AbortError` timeouts (strictly when `!signal?.aborted`, so caller/UI cancellation does **not** unfairly penalize healthy models) and HTTP `>= 500` overload responses invoke `markModelCooldown()`. Subsequent turns bypass cooled models immediately until cooldown expiry unless no other candidate remains.

---

## 4. Coalesced & SHA-256 Persisted `/models` Discovery (`AI-AUD-10`)

- **In-flight deduplication (`src/services/modelCapabilities.ts`):** `discoverGeminiModelCapabilities()` shares one `Promise` (`inFlightDiscovery`) per SHA-256 key fingerprint so parallel cold-start calls trigger at most **1** HTTP `GET /v1beta/models?pageSize=100` instead of N redundant probes.
- **Persistent SQLite `ai_cache` backing (`cap_models:v1:<sha256>`):** Wired through `PersistentModelCapabilityStore` (`api.ts` + `repository.deleteCacheByPrefix('cap_models:v1:')`), eliminating the synchronous `/models` cold-start penalty on subsequent app launches within TTL without ever writing raw keys, fragments, or key characters.
- **`pendingPersistentClear` synchronization:** Guarantees `invalidateModelCapabilitiesCache()` awaits pending persistent deletes so stale capability snapshots cannot resurrect after key edits or invalidation.
