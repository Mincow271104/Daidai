# DaiDai 2.0 — AI Prompt, Schema, Output Contract & Cache Localization Audit

- **Code Branch & Final Audit SHA:** `fix/bilingual-core-functionality-audit` @ [`1146cb55385041373277d32823476b795d1b813c`](https://github.com/Mincow271104/Daidai/commit/1146cb55385041373277d32823476b795d1b813c)
- **Audited Files:** `src/services/aiPrompts.ts`, `src/services/api.ts`, `src/services/conversationContext.ts`, `src/services/offlineQuiz.ts`, `src/services/guardrails.ts`, `src/services/validators.ts`, `src/utils/aiChatUi.ts`, `src/utils/dialogueSummary.ts`, `scripts/run-ai-eval.ts`.

---

## 1. Comprehensive Workflow Coverage Audit (`appLanguage: 'en'` vs `'vi'`)

| Workflow / Function | System & User Prompts (`aiPrompts.ts`) | Schema Descriptions (`api.ts`) | Output & UI Field Alignment | Cache Isolation (`ai_cache`) | Status (`1146cb5`) |
|---|---|---|---|---|---|
| `transcribeSpeech` & `processAudio` | `buildTranscribeSpeechInstruction`, `buildProcessAudioSpeechPrompt` (`en` / `vi` branches) | `SPEECH_SCHEMA` (field names only) | Rejects missing/zero-byte audio cleanly (`assertValidAudioFile`); surfaces API/key/network errors cleanly | N/A (STT live) | **PASS (`REC-18`, `AI-LOC-01`)** |
| `analyzeText` | `buildAnalyzeTextPrompt` (`en` / `vi`) | `ANALYSIS_SCHEMA` | Produces both `sentence_en` & `vi`, normalized `zh-TW`, tone-marked `pinyin` | `b3:v1:${reqLang}:analyze2:...` | **PASS (`AI-LOC-01`, `B3-04`)** |
| `analyzeChunks` | `buildAnalyzeChunksPrompt` (`en` / `vi`) | `CHUNKS_SCHEMA` | `en` + `vi` per chunk cleanly matched in `ClickableSentence` | `b3:v1:${reqLang}:chunks:...` | **PASS** |
| `explainWordInContext` | `buildWordContextPrompt` (`en` / `vi`) | `WORD_CTX_SCHEMA` | H1 trusted v3 English gate (`wordContextUi.ts`) prevents legacy `.vi`/unverified ASCII leak | `b3:v1:${reqLang}:wordctx:...` | **PASS (`H1-01`..`H1-03`)** |
| `classifyTopicForContent` | `buildClassifyTopicPrompt` (`en` / `vi`) | `TOPIC_SCHEMA` | Neutral enum topic key (`work`, `daily`, etc.) | Shared `topic_clf:*` | **PASS (`B3-04`)** |
| `sendAiChatMessage` (**Flash**) | `buildAiChatFlashSystem`, `buildAiChatFlashUserPrompt` (`en` asks for both `en` & `vi`) | **FIXED:** `buildAiChatResponseSchema(reqLang)` now switches descriptions to EN + includes `en` field | Extracts `reply.en` + stores `{ en, phrase_role }` inside `metadata` JSON cleanly | Live chat (no stale cache) | **FIXED & PASS (`AI-LOC-02`, `AI-LOC-03`)** |
| `sendAiChatMessage` (**Reasoning Pass 1 & 2**) | `buildAiChatReasoningPass1System/Prompt`, `Pass2System/Prompt` (`en` asks for `primary_phrase.en` & `variations[].en`) | **FIXED:** `pass2Schema` now localizes `audit_notes`, `thought_summary`, `pinyin`, `role` descriptions in EN + adds `en` fields | Serializes `en` and `variations[].en` inside `metadata` JSON (`AiChatMetadata`) | Live chat (snapshot locale `reqLang`) | **FIXED & PASS (`B3-03`, `AI-LOC-04`)** |
| `translateInstantFirstPass` & `analyzeBackgroundSecondPass` | `buildInstantTranslationPrompt`, `buildBackgroundPass2Prompt`, `buildContextPromptSection`, `buildRegisterPromptSection` | Pass 1 & Pass 2 schemas | Both `translation_en` and `translation_vi` returned; EN UI now prioritizes `translation_en` above labeled `Vietnamese:` | `b3:v1:${reqLang}:instant*` & `b3:v1:${reqLang}:bg_analysis_*` | **PASS (`AI-LOC-05`)** |
| `translateConversationTurn` | `buildConversationTurnSttPrompt`, `buildConversationTurnPrompt` | Turn STT & turn schemas | Preserves `translation_en` + `translation_vi` | `b3:v1:${reqLang}:conv_turn_exact:*` | **PASS** |
| `generateFullDialogueScenario` & `generateDialogueTurn` | `buildFullDialogueScenarioPrompt`, `buildDialogueTurnPrompt` | `FULL_DIALOGUE_SCHEMA`, `DIALOGUE_SCHEMA` | **FIXED:** `bestOpt.explanation` fallback localized when `reqLang === 'en'` (`A polite and natural response...`) | Uncached | **FIXED & PASS (`AI-LOC-06`)** |
| `generateQuests` & `generateSentenceQuests` | `buildDistractorsPrompt` (`en` / `vi`) | `DISTRACTOR_SCHEMA` | EN never creates `tw_to_vi`; H2 filters unaccented VI; S2T distractor normalization preserved | Uncached | **PASS (`H2-01..02`, `AI-LOC-07`)** |
| `suggestTerms` | `buildSuggestTermsPrompt` (`en` / `vi`) | `TERMS_SCHEMA` | `original_term` EN + `tw_traditional` ZH-TW + `vi` gloss (now labeled `Vietnamese:` in `FieldScreen` EN mode) | Uncached | **PASS (`LOC-07`)** |

---

## 2. Key Bugs Remediated in Prompt & Output Layer (`1146cb5`)

1. **AI Tutor Vietnamese Translation Leak (`AiChatScreen` + `api.ts` + `aiPrompts.ts`):**
   - Prior prompts explicitly directed EN-mode Gemini responses to populate `.vi` without requesting an English `.en` translation field in `AI_CHAT_RESPONSE_SCHEMA` or `pass2Schema`, causing recommended cards and contextual variations in English mode to display Vietnamese meanings (`Dịch sang tiếng Trung...`).
   - Added backward-compatible `en` fields in `AiChatReply`, `AiChatVariation`, and `AiChatMetadata`, updated schemas and EN prompts, updated `AiChatScreen.tsx` to display English meaning cleanly while falling back to explicitly labeled `Vietnamese: ...` only for legacy saved messages without `en`, and updated `handleSaveToVocab` to save the English meaning into `original_term` in EN mode.
2. **Hardcoded Vietnamese Schema Descriptions (`api.ts:2160-2342`):**
   - Gemini receives `responseSchema` field `description` metadata natively during constrained decoding. Replaced 6 hardcoded Vietnamese schema descriptions with language-aware English/Vietnamese strings matching `reqLang`.

---

## 3. Evaluation Status (`scripts/run-ai-eval.ts`)

- **Offline Dry-Run:** Verified compatible cleanly against `eval/taiwan_cases.json` (`9/9` baseline dry-run; full mocked `AI-LOC-01..08` verified `8/8` PASS on `1146cb5`).
- **Live Gemini (`--live`):** **`BLOCKED — GEMINI_API_KEY NOT PRESENT IN ENVIRONMENT`** — live real-model behavior for EN prompts/variations remains **PENDING PO LIVE BYOK TEST** on device (`PRODUCT_OWNER_DEVICE_QA.md`).
