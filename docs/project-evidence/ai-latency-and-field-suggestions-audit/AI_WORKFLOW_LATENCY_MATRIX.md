# DaiDai 2.0 — Complete AI Workflow Latency, Profile & Budget Matrix

- **Audited Commit:** `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994` (`fix/cloud-audio-benchmark-and-privacy-corrections`)
- **Source References:** `src/services/api.ts`, `src/services/aiPrompts.ts`, `src/services/modelCapabilities.ts`, `src/services/offlineQuiz.ts`

---

## 1. Configured Profiles vs Actual Generic Fallbacks (`api.ts:329-419, 955-980`)

| Config / Profile | Pool Size | Models | `thinkingLevel` | `timeoutMs` | `totalBudgetMs` | `maxAttempts` | Actually Used? |
|---|---|---|---|---|---|---|---|
| `MODEL_POOL` *(generic fallback)* | **9** | `3.5-flash-lite`, `flash-lite-latest`, `3.6-flash`, `4-hydrogen`, `3.5-flash`, `3.1-flash-lite`, `3.8-flash`, `3.7-flash`, `flash-latest` | **`undefined` (OMITTED)** | `14,000 ms` | `25,000 ms` | `6` | Used by **7 AI functions** that omit `taskProfile` |
| `AUDIO_STT` | 3 | `3.5-flash-lite`, `3.6-flash`, `3.8-flash` | `minimal` (`low` on `3.8-flash`) | `12,000 ms` | `18,000 ms` | `4` | Yes (`transcribeSpeech`, 2-step `processAudio`) |
| `AUDIO_TO_TRANSLATION` | 4 | `3.5-flash-lite`, `3.6-flash`, `3.8-flash`, `4-hydrogen` | `minimal` (`low` on `3.8`/`4-h`) | `14,000 ms` | `22,000 ms` | `4` | Yes (`processAudioOneCall`, `translateAudioTurnOneCall`) |
| `TEXT_TRANSLATION` | 3 | `3.5-flash-lite`, `3.6-flash`, `3.8-flash` | `minimal` (`low` on `3.8-flash`) | `11,000 ms` | `16,000 ms` | `4` | Yes (`analyzeText`, `translateInstantFirstPass`) |
| `BACKGROUND_ENRICHMENT` | 2 | `3.5-flash-lite`, `3.6-flash` | `minimal` | `11,000 ms` | `14,000 ms` | `3` | Yes (`analyzeBackgroundSecondPass`) |
| `AI_CHAT` | 7 | `AI_CHAT_MODELS` | `undefined` in profile | `14,000 ms` | `25,000 ms` | `5` | **NO — Dead/unused profile!** `sendAiChatMessage` passes `overrideModels` directly and gets `maxAttempts: 6` |

---

## 2. End-to-End AI Workflow Matrix (All Application Workflows)

| Workflow / Screen | AI Function (`api.ts`) | Caller Location | Local / Cache Short-Circuit | Model Pool | `thinkingLevel` Sent | `maxOutputTokens` (`callGemini` clamp) | Per-Req / Total Budget / Attempts | `AbortSignal` Wired? | Key Latency / Failure Hazard |
|---|---|---|---|---|---|---|---|---|---|
| **Fields: Term Suggestions** | `suggestTerms()` (`L3983`) | `FieldScreen.tsx:136` | **None** | Generic `MODEL_POOL` (**9 models**) | **`OMITTED`** | `1000` -> **`1024`** | `14s` / **`25s`** / `6` | **No** | **HIGH:** `3.5-flash-lite` 503 pushes into non-lite models that hang 14s when thinking omitted; tight 1024 cap + partial JSON repair triggers `SUGGEST_TERMS_ALL_INVALID`; no cache; overlapping switches. |
| **Home: Text Paste** | `analyzeText()` (`L1823`) | `HomeScreen.tsx:290` | SQLite `ai_cache` + Offline Phrasebook | `TEXT_TRANSLATION` (3) | `minimal` (`low` on `3.8`) | `450..1400` -> `1024..1400` | `11s` / `16s` / `4` | **No** (`HomeScreen:290`) | Moderate: fast profile, but `HomeScreen` paste path omits `signal` (unlike voice path). |
| **Home: Voice (Default 2-Step)** | `processAudio()` -> `transcribeSpeech()` + `analyzeText()` (`L2094`) | `HomeScreen.tsx:194` | Phrasebook between step 1 & 2 | `AUDIO_STT` (3) + `TEXT_TRANSLATION` (3) | `minimal` (`low` on `3.8`) | Step1 `180/300` -> `1024`; Step2 `450..1400` | Shared `22s` (`deadlineAtMs`) | **Yes** (`activeTurnAbortRef`) | Good: shared `deadlineAtMs`, `minimal` thinking, Base64 audio overhead scales w/ duration. |
| **Home: Voice (Flag One-Call)** | `processAudioOneCall()` (`L1979`) | `HomeScreen.tsx:194` | None before call | `AUDIO_TO_TRANSLATION` (4) | `minimal` (`low` on `3.8`/`4-h`) | `750/1400` -> `1024/1400` | `14s` / `22s` / `4` | **Yes** | Good: single multimodal call under shared deadline. |
| **Conversation: Default 2-Step + Pass 2** | `transcribeSpeech()` + `translateInstantFirstPass()` + bg `analyzeBackgroundSecondPass()` | `ConversationScreen.tsx:364, 376, 455` | Phrasebook + `ai_cache` + fuzzy cache | `AUDIO_STT` -> `TEXT_TRANSLATION` -> `BACKGROUND_ENRICHMENT` | `minimal` (`low` on `3.8`) | `180/300` -> `800` -> `350` (each `>=1024`) | Pass 1 `22s` shared; Pass 2 `14s` bg | **Yes** (`activeTurnAbortRef` & `activePass2AbortRef`) | Moderate-good: Pass 2 runs detached with independent `14s` budget after UI update. |
| **Conversation: Flag One-Call** | `translateAudioTurnOneCall()` (`L3230`) | `ConversationScreen.tsx:350` | None before call | `AUDIO_TO_TRANSLATION` (4) | `minimal` (`low` on `3.8`/`4-h`) | `900` -> `1024` | `14s` / `22s` / `4` | **Yes** | Good: single turn deadline; note `4-hydrogen` observed 503 if reached. |
| **AI Chat: Flash Mode** | `sendAiChatMessage('flash')` (`L2585`) | `AiChatScreen.tsx:361` | None | `AI_CHAT_MODELS` (7) via `overrideModels` | `minimal` (`low` on `4-h`/`3.8`) | `1200` -> `1200` | `14s` / **`25s`** / **`6`** *(ignores `AI_CHAT.maxAttempts: 5`)* | **No** | Moderate: `minimal` avoids thinking hangs, but `signal` not wired & `AI_CHAT` profile ignored. |
| **AI Chat: Reasoning Mode** | `sendAiChatMessage('reasoning')` (`L2669-2767`) | `AiChatScreen.tsx:361` | None | `AI_CHAT_MODELS` (7) twice sequentially | Pass 1 **`medium`**, Pass 2 **`high`** | Pass 1 `2500`; Pass 2 `3500` | **2x `25s` = up to `50s`!** (`12` total HTTP attempts) | **No** | **HIGH:** Two sequential deep-thinking `callGemini` calls with independent 25s budgets & no cancel; Pass 2 `high` thinking frequently challenges `14s` per-attempt timeout. |
| **Word Context Lookup** | `explainWordInContext()` (`L2270`) + `classifyTopicForContent()` (`L2391`) | `WordContextModal.tsx:61, 72, 100, 109` | SQLite `ai_cache` + `lookupLocalVocabulary()` (0 ms offline) | Generic `MODEL_POOL` (**9 models**) | **`OMITTED`** | `500` -> `1024`; topic `256` -> `1024` | `14s` / `25s` / `6` **sequential** (= **up to `50s`** on cold non-cached miss) | **No** | **HIGH:** Uncached or `forceAI` misses hit omitted-thinking models (14s timeouts) AND modal has no close/word-switch abort guard! |
| **Home / Sentence Chunk Breakdown** | `analyzeChunks()` (`L2220`) | Sentence detail / breakdown | SQLite `ai_cache` | Generic `MODEL_POOL` (**9 models**) | **`OMITTED`** | `500` -> `1024` | `14s` / `25s` / `6` | **No** | **HIGH:** Uncached call omits `thinkingLevel` and falls back to slow thinking models if primary 503s. |
| **Roleplay: Full Scenario** | `generateFullDialogueScenario()` (`L3368`) | `DialogueModal.tsx:134, 192` | Prebaked built-in scenarios + saved custom SQLite scenarios | Generic `MODEL_POOL` (**9 models**) | **`OMITTED`** | `1600` -> `1600` | `14s` / `25s` / `6` | **No** | **HIGH:** Heavy JSON (`turns`) on omitted-thinking fallback models risks 14s timeouts or `1600`-token truncation; non-cancellable modal spinner. |
| **Roleplay: Legacy Single Turn** | `generateDialogueTurn()` (`L3473`) | Legacy/compatibility | Built-in/saved scenarios avoid it | Generic `MODEL_POOL` (**9 models**) | **`OMITTED`** | `500` -> `1024` | `14s` / `25s` / `6` | **No** | **HIGH:** Un-profiled generic fallback defaults. |
| **Quests Review Session** | `buildOfflineReviewSessionQuests()` (`offlineQuiz.ts:590`) | `QuestScreen.tsx:137` | **100% Local SQLite** (`0` Gemini calls) | None | None | N/A | Local `<50 ms` | N/A | **OK:** Zero network latency (`generateQuests` at `api.ts:3626` is unused by `QuestScreen` during review). |
| **API Key Test / Onboarding** | `testGeminiApiKey()` (`L204`) | `ApiKeySettingsModal.tsx:234, 284` | None | `GET /models?pageSize=1` | N/A | N/A | `6,500 ms` timeout | Internal timer | **OK:** `132 ms` observed on broadband (`200`), note does not detect per-model 503 volatility or RPM throttling. |
| **Situational Phrase Wrapper** | `generateSituationalPhrases()` (`L2857`) | Indirect via `sendAiChatMessage('flash')` | None | `AI_CHAT_MODELS` (7) | `minimal` | `1200` | `14s` / `25s` / `6` | **No** | Inherits Flash chat profile (`AI_CHAT` profile mismatch). |

---

## 3. Shared Structural Latency Multipliers

1. **Pre-Call Serial Overhead (`ensureOnline` + `/models` Discovery):**
   - `modelCapabilities.ts:96-147` caches listed capabilities per key SHA-256 fingerprint for `10 * 60 * 1000` ms (`10 min`), which helps warm turns—**however**, every cold app start, expired 10-minute window, or `setCustomUserKeys()` call invalidates `capabilityCache` (`api.ts:156`) and pays a synchronous `up to 2,500 ms` `/models?pageSize=100` round-trip **before** attempt #1 of `generateContent`.
2. **`resolveSupportedThinkingLevel()` (`api.ts:427-447`) Is Bypassed Whenever `thinkingLevel` Is `undefined`:**
   - Look at `api.ts:431`: `if (!requested) return undefined;` — so every caller omitting `taskProfile` and `thinkingLevel` omits `thinkingConfig` completely, enabling full default thinking on non-lite Gemini 3.x / 4 models and causing the exact `14,000 ms` per-attempt hangs proven in our live sweep.
3. **`GEMINI_TASK_PROFILES.AI_CHAT` Unused:**
   - `api.ts:412-418` defines `AI_CHAT`, yet `sendAiChatMessage()` passes `{ overrideModels: AI_CHAT_MODELS, thinkingLevel: ... }`, falling through to generic `maxAttempts = 6`.
4. **In-Loop Fallback Retry Ordering:**
   - On `429`, `classifyGemini429()` (`api.ts:570`) flags `'billing'` substrings (even in general *"check your plan and billing details"* quota copy) as `billing_or_tier` (`api.ts:1330-1335`), aborting all remaining fallback models (`HTTP_429_BILLING`, `nonRetryableGeminiError: true`) instead of trying healthy `flash-lite` models.
   - `404, 500, 502, 503, 504` (`FALLBACK_OVERLOAD_STATUSES`, `api.ts:488`) only set `markModelCooldown` for `503` (`api.ts:1390-1392`), NOT for `AbortError`/timeouts (`api.ts:1473-1501`), so a model that just hung for `14,000 ms` is **NOT cooled down** for `60s` and will be retried as a full `14s` hang again on the very next call!
