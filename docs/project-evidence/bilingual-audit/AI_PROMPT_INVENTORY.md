# DaiDai 2.0 — AI Prompt & Structured Contract Inventory

Source-verified inventory of every AI prompt source, template builder, JSON schema, and parser dependency, originally audited in `fix/gemini-model-fallback` (`b8b2c6cba5d9619d24b35122bb2bc4ad6f619a1a`) and **implemented/reconciled in Package B3 (`feature/bilingual-b3-ai-localization` @ [`6259b61437356c16d62c4fc4da9789fe077d6bb8`](https://github.com/Mincow271104/Daidai/commit/6259b61437356c16d62c4fc4da9789fe077d6bb8))**. Under PO **Option A**, every workflow separates:
1. **Instruction / Explanation Language:** follows `App Language` (`vi` or `en`), captured at invocation time (`snapshotLang()`).
2. **Target Learning Language:** always Taiwanese Mandarin (`zh-TW`, Traditional Chinese + Pinyin) — **unchanged by `App Language`**.
3. **User Input Language:** Vietnamese, English, or Chinese preserved/interpreted dynamically.
4. **Structured Output Fields:** strictly divided between `zh-TW`/Pinyin fields vs. localized meaning/explanation fields (`vi` SQLite columns untouched).

> **B3 Reconciliation Note:** Direct `callGemini` invocation sites in `src/services/api.ts` total **17** (rather than 15 noted in Phase 1 because `sendAiChatMessage` invokes `callGemini` at 3 sites and `translateConversationTurn` at 2 sites). Prompts are centralized in `src/services/aiPrompts.ts`. See [B3_AI_WORKFLOW_TRACEABILITY_MATRIX.md](./B3_AI_WORKFLOW_TRACEABILITY_MATRIX.md) for exact line-level references and B3 contracts.

---

## 1. Global System Instructions & Context Builders

| Symbol & Location | Invoking Features | Source Type & Current Language | Bilingual (`vi` / `en`) Strategy & Risks |
|---|---|---|---|
| `getDefaultSystemInstruction(lang)` (`src/services/aiPrompts.ts:16`, used in `api.ts`) | Default system prompt for `callGemini` when `customSystem` omitted | **B3 Implemented** (`'vi'` / `'en'`) | Selects `vi` vs `en` by `requestLang`; rules governing `zh-TW`, code-switching, Pinyin, epistemic humility, JSON-only stay identical |
| `CHINESE_SPEECH_SYSTEM_INSTRUCTION` (`src/services/aiPrompts.ts:43`) | Chinese audio STT fallback (`processAudio`, `transcribeSpeech` for `zh`) | **Kept Invariant** (English rule set) | Even when `appLanguage` is `vi` or `en`, rule #4 prevents cross-language STT translation into user's native language |
| `conversationContext.ts` (`L122-175`) | `translateInstantFirstPass`, `translateConversationTurn` | **B3 Implemented** (`'vi'` / `'en'`) | `buildContextPromptSection(turns, lang)` & `buildRegisterPromptSection(register, lang)` render `'vi'` or `'en'` headers; `zh-TW` examples (`你`, `您`) stay invariant |
| `server/gpu_server.py` `FIELD_PROMPTS` (`L164-L205`) | Local Faster-Whisper `initial_prompt` | Bilingual/Chinese domain keyword list | **Language-neutral / keep invariant** (pure keyword hints for Whisper accuracy) |
| `cloudflare-worker/src/index.ts` `SYSTEM_INSTRUCTION` (`L49-L71`) | Dormant Cloudflare Worker (`/analyze`, `/process-audio`) | Static Vietnamese | **Dormant prototype**; unused by BYOK mobile client |

---

## 2. Per-Workflow AI Prompt & Schema Audit (17 Verified `callGemini` Sites — Phase 1 Baseline + B3 Status)

> **Phase 1 Audit Baseline Preserved Below;** all 17 direct `callGemini` sites + indirect workflows (`generateSituationalPhrases`, `generateSentenceQuests`, `offlineQuiz.ts`) are **IMPLEMENTED & VERIFIED in B3 (`6259b61`)** per [B3_AI_WORKFLOW_TRACEABILITY_MATRIX.md](./B3_AI_WORKFLOW_TRACEABILITY_MATRIX.md).

### 2.1 `transcribeSpeech()` — `src/services/api.ts:1322-1449`
- **Invokers:** `HomeScreen`, `VoiceButton` / recording helpers, `AiChatScreen` voice input, `NativeFeedbackModal`.
- **Provider:** Gemini `generateContent` (`callGemini` line `L1419`) or local GPU `/transcribe`.
- **Current Prompts:** Conditional instruction (`L1373`–`L1408`): `zh` uses `CHINESE_SPEECH_SYSTEM_INSTRUCTION` (English); `vi` uses English STT rule; `'auto'`/`'en'` uses Vietnamese instructions (`L1395`–`L1408`: `'Giữ nguyên các từ tiếng Anh hoặc tiếng Việt viết bằng chữ Latinh...'`).
- **Schema:** `SPEECH_TRANSCRIBE_SCHEMA` or `{ text, pinyin }` -> `{ transcribed_text }`.
- **Option A Contract:** Transcription output must reflect spoken audio verbatim (Vietnamese/English/Chinese) — independent of `appLanguage`. Instructions can cleanly select `vi`/`en` without altering output.

### 2.2 `analyzeText()` — `src/services/api.ts:1569-1710`
- **Invokers:** `HomeScreen` text paste/submit -> populates `ConfirmCard`.
- **Schema (`ANALYSIS_SCHEMA` / `SENTENCE_ITEM_SCHEMA` `L459-L490`):**
  - `items[].sentence_en` -> English expression (`Target input / EN gloss`)
  - `items[].sentence_tw` -> **`zh-TW` Traditional Chinese** *(Target Learning Language — invariant)*
  - `items[].pinyin` -> **Hanyu Pinyin** *(invariant)*
  - `items[].vi` -> **Currently hardcoded Vietnamese** (`L1656`: `'Dịch sang tiếng Việt tự nhiên...'`) and `terms[].vi` (`L1662`: `'Nghĩa tiếng Việt tự nhiên, ngắn gọn'`)!
  - `items[].topic`, `chunks[]`, `terms[].{original_term, tw_traditional, pinyin, vi}`
- **Parser & Validator Dependencies:** `validateAndCleanSentenceItem()` + `ConfirmCard.tsx` (`item.vi`, `item.sentence_en`, `terms[].vi`).
- **Bilingual Proposal:** Parameterize `analyzeText(text, fieldKey, ..., appLanguage)`. When `appLanguage === 'en'`, instruct prompt to put **natural English explanation/gloss** in `vi` (or dual-fill / add optional `en` while keeping schema compatibility: see `BILINGUAL_ARCHITECTURE_PROPOSAL.md` for avoiding breaking legacy `vi` SQLite columns!). **Risk:** Changing JSON property names breaks existing `SENTENCE_ITEM_SCHEMA` + `ConfirmCard` + `repository` columns unless mapped cleanly.

### 2.3 `processAudio()` — `src/services/api.ts:1714-1818`
- **Invokers:** `HomeScreen` voice capture (Pass 1 STT, then calls `analyzeText()`).
- **Schema:** `{ text, pinyin }` via `CHINESE_SPEECH_SYSTEM_INSTRUCTION` (`zh`) or Vietnamese-instructed EN prompt (`L1783`–`L1789`).
- **Contract:** STT step stays verbatim to speech; downstream `analyzeText()` carries `appLanguage`.

### 2.4 `analyzeChunks()` — `src/services/api.ts:1820-1865`
- **Invokers:** Lazy chunk breakdown in learning cards.
- **Schema (`CHUNKS_SCHEMA` `L516-L533`):** `chunks[].{ tw, pinyin, vi }`.
- **Prompt (`L1842-L1846`):** Instructs `vi (nghĩa tiếng Việt ngắn 1-3 từ)`.
- **Contract:** `tw` + `pinyin` stay `zh-TW`; `vi` meaning slot follows `appLanguage` (`1-3 Vietnamese words` vs `1-3 English words`).

### 2.5 `explainWordInContext()` — `src/services/api.ts:1868-1973`
- **Invokers:** `WordContextModal.tsx` when user taps a Chinese character/word.
- **Schema (`WORD_CONTEXT_SCHEMA` `L535-L548`):**
  - `word`, `pinyin` *(zh-TW — invariant)*
  - `vi_in_context` *(Vietnamese contextual meaning)*
  - `en_in_context` *(English contextual meaning)*
  - `general_meaning` *(Prompt `L1922`: Vietnamese standalone meaning; fallback `L1962`: Vietnamese offline message)*
  - `example_tw`, `example_pinyin` *(zh-TW)*, `example_vi` *(Vietnamese example gloss)*
- **Bilingual Opportunity & Gap:** Already produces BOTH `vi_in_context` and `en_in_context`! Only `general_meaning`, `example_vi`, and offline fallback (`L1962`) assume Vietnamese. Prompt can instruct `general_meaning` and `example_vi` in `appLanguage` (`en` or `vi`), and UI reads `appLanguage === 'en' ? en_in_context : vi_in_context`.

### 2.6 `classifyTopicForContent()` — `src/services/api.ts:1975-2040`
- **Invokers:** `TopicPickerModal` / `ConfirmCard` auto-topic suggestion.
- **Prompt (`L2006`) + Schema (`{ topic_key }`):** Returns canonical `topic_key` (`work`, `food`, `daily`, etc.). **Output is a language-neutral key**, so only the Vietnamese instruction text needs optional `vi`/`en` selection (neutral logic).

### 2.7 `sendAiChatMessage()` (Flash Mode & 2-Pass Reasoning Mode) — `src/services/api.ts:2152-2468`
- **Invokers:** `AiChatScreen.tsx` (`mode: 'flash' | 'reasoning'`). Calls `callGemini(..., { overrideModels: AI_CHAT_MODELS, thinkingLevel })`.
- **Call Sites:**
  1. **Flash (`L2222`):** `flashSystem` (`L2199`–`L2220`) — 10 numbered Vietnamese rules (epistemic humility, zero bloat, `phrase_role` classification, grammar vs redundancy, anti-stereotyping, out-of-scope refusal <15 words).
  2. **Reasoning Pass 1 Draft (`L2281`):** `pass1System` (`L2260`+) — Vietnamese drafting guidelines producing `{ draft }`.
  3. **Reasoning Pass 2Audit & Structure (`L2392`):** `pass2System` + `pass2Prompt` -> `AI_CHAT_RESPONSE_SCHEMA` (`content`, `tw`, `pinyin`, `vi`, `explanation`, `phrase_role`).
- **Critical Parser Coupling (`src/utils/aiChatUi.ts`):**
  - `validateAiChatResponse()` (`src/services/validators.ts`): language-neutral structure check (`content`, `tw`->Traditional CJK, `pinyin` no CJK).
  - **`resolvePhraseRole()` (`src/utils/aiChatUi.ts:75-115`):** If Gemini omits `phrase_role`, heuristic scans `content` for Vietnamese keywords (`'không hẳn là sai ngữ pháp'`, `'ít tự nhiên'`, `'câu này có tự nhiên không'`, etc.)! In `en` mode, **those heuristics will fail to match English explanations** unless parallel English heuristics are added!
  - **Out-of-scope refusal (`Rule 10`):** Must respond politely in `appLanguage` (`vi` or `en`).
- **Option A Contract for `sendAiChatMessage()`:**
  - `tw`, `pinyin`: ALWAYS Taiwanese Mandarin Traditional Chinese + Pinyin.
  - `content`, `vi` (gloss field), `explanation`: follow `appLanguage` (`vi` or `en`).
  - `feedbackSection` (`L2178`): dynamically injects user native feedbacks (`getRelevantFeedbacks`); keep user-authored feedback verbatim while framing wrapper header in `appLanguage`.

### 2.8 `translateInstantFirstPass()` & `analyzeBackgroundSecondPass()` — `src/services/api.ts:2508-2779`
- **Invokers:** `ConversationScreen.tsx` (two-pass dual-translation pipeline: fast Pass 1 UI render, background Pass 2 chunks/terms/naturalness persistence).
- **Pass 1 Schema (`INSTANT_TRANSLATION_SCHEMA` `L563-L574`):**
  - `topic` (key), `translation_tw` (`zh-TW`), `pinyin`, **`translation_vi` (REQUIRED)**, **`translation_en` (OPTIONAL)**.
- **Pass 2 Schema (`BACKGROUND_ANALYSIS_SCHEMA` `L576-L584`):**
  - `chunks` (`{ tw, pinyin, vi }`), `terms`, `natural_tw` (`zh-TW`), `natural_pinyin`, **`natural_note` (Vietnamese nuance explanation)**.
- **Bilingual Opportunity & Risk:** Pass 1 already has BOTH `translation_vi` and `translation_en`! Ensure `translation_en` is required/non-empty when `appLanguage === 'en'`, while `natural_note` and `chunks[].vi` glosses follow `appLanguage`. Context builder (`conversationContext.ts`) injects polite/casual register instructions matching `appLanguage`.

### 2.9 `translateConversationTurn()` — `src/services/api.ts:2780-2985`
- **Invokers:** Live single-pass voice translation (`CONVERSATION_TURN_SCHEMA` `L550-L561`).
- **Calls:** Audio STT (`L2815`) + Translation (`L2937`) returning `translation_tw`, `pinyin`, `translation_vi`, `translation_en`, `chunks`, `natural_tw`, `natural_pinyin`, `natural_note`.
- **Same Option A contract** as Pass 1 + Pass 2 above.

### 2.10 `generateFullDialogueScenario()` & `generateDialogueTurn()` — `src/services/api.ts:2986-3135`
- **Invokers:** `DialogueModal.tsx` (Situational Roleplay).
- **Schemas (`DIALOGUE_SCHEMA` `L586-L610`, `FULL_DIALOGUE_SCHEMA` `L612-L649`):**
  - Already have BOTH `character_vi` & `character_en`, and `options[].vi` & `options[].en`!
  - `user_role_name`, `partner_role_name`, and `options[].explanation` are currently generated in Vietnamese only.
- **Option A Contract:** Require `character_en` & `options[].en` reliably; prompt `user_role_name`, `partner_role_name`, `options[].explanation` in `appLanguage`. Note `dialogueSummary.ts` fallback strings (`'Bạn'`, `'Đối tác Đài Loan'`) also localize by `appLanguage`.

### 2.11 `generateQuests()` & `generateSentenceQuests()` — `src/services/api.ts:3223-3552`
- **Invokers:** `QuestScreen.tsx`.
- **Offline / Mocked Path (`offlineQuiz.ts`, `DEFAULT_FILLER_META` `L3137-L3175`):** Contains hardcoded Vietnamese glosses (`vi`) and queries `getOtherVietnameseMeanings()` from SQLite.
- **Gemini Distractor Path (`L3265`):** `DISTRACTOR_SCHEMA` generates 3 wrong **Traditional Chinese (`zh-TW`)** distractors (`r.items[].wrong`) — **invariant regardless of `appLanguage`**! (Target-language `zh-TW` stays `zh-TW`).
- **Question Prompt Generation (`question`, `prompt_text`, `options_vi`):**
  - In `en_to_tw`: `question` uses `'Choose the Traditional Chinese translation for: ...'` / `'Chọn câu Tiếng Trung...'`, `prompt_text` uses `it.original_term` (already English in domain scope, or gloss!).
  - In `tw_to_vi`: currently uses `it.vi` and `getOtherVietnameseMeanings(it.vi)`. Under **Option A Rule #4** (`never mutate existing vocabulary`), for legacy rows that only have `vi` stored and no English meaning, `QuestScreen` must safely skip `tw_to_vi` OR display stored `vi` cleanly if `original_term` is identical to `tw_traditional`, preferring `en_to_tw`, `listen_to_tw`, `reorder`, `fill_blank`, and `self_check` when `appLanguage === 'en'` and an English meaning is unavailable!

### 2.12 `suggestTerms()` — `src/services/api.ts:3553-3621`
- **Invokers:** `FieldScreen.tsx` (`Ngành nghề` suggested terms).
- **Schema:** `{ terms: TERM_ITEM_SCHEMA[] }` (`original_term`, `tw_traditional`, `pinyin`, `vi`).
- **Prompt (`L3562-L3570`):** Instructs `vi (nghĩa tiếng Việt ngắn)`. In `en` mode, `vi` gloss slot / UI gloss follows `appLanguage` while `original_term` (English) and `tw_traditional` (`zh-TW`) + `pinyin` stay unchanged.

---

## 3. Critical Prompt Separation Summary

| Field / Layer | App Language = `vi` | App Language = `en` |
|---|---|---|
| `tw`, `tw_traditional`, `sentence_tw`, `translation_tw`, `natural_tw`, `character_tw` | **`zh-TW` (Traditional Chinese)** | **`zh-TW` (Traditional Chinese)** — NEVER translated |
| `pinyin`, `natural_pinyin`, `character_pinyin` | **Hanyu Pinyin w/ tones** | **Hanyu Pinyin w/ tones** — NEVER omitted |
| UI Prompts, Explanations, Errors, Roleplay `explanation`, `natural_note`, `content` | **Vietnamese** | **English** |
| Existing saved SQLite rows (`vocabulary.vi`, past `ai_chat_messages`, past conversations) | Displayed untouched | **Displayed untouched** (never mutated on toggle) |
