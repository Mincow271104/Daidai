# DaiDai 2.0 — Package B3 Implementation Report

- **Code Branch & Commit SHA:** `feature/bilingual-b3-ai-localization` @ [`6259b61437356c16d62c4fc4da9789fe077d6bb8`](https://github.com/Mincow271104/Daidai/commit/6259b61437356c16d62c4fc4da9789fe077d6bb8)
- **Final Hardening Commit SHA:** `fix/bilingual-b3-final-hardening` @ [`d27d47ad9cecb9d8209dff7cab937058d4866849`](https://github.com/Mincow271104/Daidai/commit/d27d47ad9cecb9d8209dff7cab937058d4866849) *(see [B3_FINAL_HARDENING_IMPLEMENTATION_REPORT.md](./B3_FINAL_HARDENING_IMPLEMENTATION_REPORT.md))*
- **Base B2 Hardening Commit SHA:** `fix/bilingual-b2-final-hardening` @ [`3969932ba18c9badd497e24bd10942c8ce3bcc3e`](https://github.com/Mincow271104/Daidai/commit/3969932ba18c9badd497e24bd10942c8ce3bcc3e)
- **Status:** **IMPLEMENTED, CI-VERIFIED & CODE-REVIEW HARDENED (`H1` & `H2` ACCEPTED @ `d27d47a`) — B4 DEFERRED** *(No live Gemini API calls, no SQLite schema/backup migration changes, and no native builds/physical-device QA were executed in Package B3 or B3 Final Hardening.)*

---

## 1. Problem Context & Package B3 Scope

Packages B1 and B2 delivered bilingual UI navigation, settings persistence (`app_settings.app_language`), notification rescheduling, and static catalog localization, while leaving Gemini AI prompts, AI output parsing, `ai_cache` key isolation, and quiz/dialogue bilingual contracts deferred to Package B3.

Package B3 bridges the AI and learning pipeline layer so `appLanguage = 'vi' | 'en'` consistently controls instruction, explanation, UI badge, and error language across every AI and offline learning workflow without corrupting Taiwanese Mandarin (`zh-TW`) target data, Hanyu Pinyin, custom user content, or legacy SQLite `vocabulary.vi` glosses.

---

## 2. Reconciled Live Workflow Inventory

An AST scan of `src/services/api.ts` on the committed B3 implementation (`6259b61`) confirms **17 direct `callGemini` invocation sites** (reconciled up from 15 noted in historical documentation because `sendAiChatMessage` has 3 distinct call sites and `translateConversationTurn` has 2 call sites) plus **indirect/local/quiz/transport workflows**:
- Direct `callGemini` workflows (`17` sites): `transcribeSpeech`, `analyzeText`, `processAudio`, `analyzeChunks`, `explainWordInContext`, `classifyTopicForContent`, `sendAiChatMessage` (Flash, Reasoning Pass 1, Reasoning Pass 2), `translateInstantFirstPass`, `analyzeBackgroundSecondPass`, `translateConversationTurn` (STT pass, Translation pass), `generateFullDialogueScenario`, `generateDialogueTurn`, `generateQuests`, `suggestTerms`.
- Indirect, local, quiz, and helper workflows: `generateSituationalPhrases` (delegates to `analyzeText`), `generateSentenceQuests` (in-memory builder), `offlineQuiz.ts` (`buildSelfCheckQuest`, `buildOfflineDomainQuests`, `buildOfflineCommunicationQuests`, `buildOfflineReviewSessionQuests`), `transcribeLocal`, `refineTextWithLocalQwen`, `testGeminiApiKey`, `aiChatUi.ts`, and `dialogueSummary.ts`.

See [B3_AI_WORKFLOW_TRACEABILITY_MATRIX.md](./B3_AI_WORKFLOW_TRACEABILITY_MATRIX.md) for exact file paths, AST line numbers, schemas, and language contracts.

---

## 3. Architecture & Changes Delivered

1. **Centralized Bilingual AI Prompts (`src/services/aiPrompts.ts` — new):**
   - Extracted and parameterised semantically equivalent `'vi'` and `'en'` system instructions and user prompt builders for every Gemini workflow (`getDefaultSystemInstruction`, `buildTranscribeSpeechInstruction`, `buildProcessAudioSpeechPrompt`, `buildAnalyzeTextPrompt`, `buildAnalyzeChunksPrompt`, `buildWordContextPrompt`, `buildClassifyTopicPrompt`, `buildAiChatHistorySection`, `buildAiChatFeedbackSection`, `buildAiChatFlashSystem`, `buildAiChatFlashUserPrompt`, `buildAiChatReasoningPass1System`, `buildAiChatReasoningPass1Prompt`, `buildAiChatReasoningPass2System`, `buildAiChatReasoningPass2Prompt`, `buildInstantTranslationPrompt`, `buildBackgroundPass2Prompt`, `buildConversationTurnSttPrompt`, `buildConversationTurnPrompt`, `buildFullDialogueScenarioPrompt`, `buildDialogueTurnPrompt`, `buildDistractorsPrompt`, `buildSuggestTermsPrompt`).
   - Preserved `CHINESE_SPEECH_SYSTEM_INSTRUCTION` unchanged as an English invariant rule set enforcing verbatim `zh-TW` Traditional Chinese audio transcription.

2. **Immutable Invocation-Time Locale Snapshot & Error Localization (`src/services/api.ts`, screens, components):**
   - Added `snapshotLang(lang?)` and localized `taggedError(lang, key, vars?, code?)` inside `src/services/api.ts`, and updated screen/component entry points (`HomeScreen.tsx`, `ConversationScreen.tsx`, `AiChatScreen.tsx`, `FieldScreen.tsx`, `QuestScreen.tsx`, `WordContextModal.tsx`, `DialogueModal.tsx`, `SpeakPractice.tsx`, `NativeFeedbackModal.tsx`, `ApiKeySettingsModal.tsx`) to capture `const requestLang = getRuntimeAppLanguage()` at invocation time and pass it through multi-step/Pass 1 -> Pass 2 flows.
   - Added B3 dictionary keys under `services.*`, `components.*`, `aiChat.*`, `conversation.*`, and `quiz.*` in `src/i18n/vi.ts` and `src/i18n/en.ts`.
   - Preserved `API Key` casing in English key-error messages (`services.apiMissingKeyDirect`, `services.apiSecureStoreError`, `services.apiUnauthorizedStatus`) so existing Alert handlers checking `err.message.includes('API Key')` continue working cleanly in both languages.
   - Preserved existing model selection pools, per-model/project-wide 429 cooldown logic, retry handling, BYOK `x-goog-api-key` transport, and GPU Bearer token authentication.

3. **Additive Structured Contracts & Zero Schema Migration (`src/types/index.ts`, `src/services/api.ts`):**
   - Added optional additive response fields (`ChunkAnalysisItem.en`, `WordContextExplanation.{general_meaning_vi, general_meaning_en, example_en}`, `DialogueOption.explanation_en`) without incrementing `PRAGMA user_version` (`3`) or changing backup compatibility.
   - Legacy `vocabulary.vi` remains strictly Vietnamese-only: no caller writes English glosses into `vocabulary.vi` (`AiChatScreen.tsx`, `ConfirmCard`, `WordContextModal.tsx`, `ConversationScreen.tsx` / `repository.ts`).

4. **Strict Locale-Isolated `ai_cache` (`src/services/api.ts`, `src/services/conversationContext.ts`):**
   - Prefixed all locale-dependent cache keys with `b3:v1:<lang>:` (`analyze2`, `chunks`, `wordctx`, `bg_analysis`, `conv_turn_exact`, `conv_ctx`, `conv_exact`) so `'vi'` and `'en'` entries never collide and unscoped legacy cached rows cannot leak Vietnamese text into English mode.
   - Kept `topic_clf:*` explicitly locale-neutral because `classifyTopicForContent()` outputs canonical topic keys (`work`, `daily`, etc.).
   - Updated `conversationContext.ts` with `CONTEXT_DEPENDENT_EN_PATTERNS`, `buildInstantCacheKey({ ..., lang })`, and localized `buildContextPromptSection(turns, lang)` / `buildRegisterPromptSection(register, lang)`.

5. **Dual-Locale `phrase_role` & Dialogue Summary Safety (`src/utils/aiChatUi.ts`, `src/utils/dialogueSummary.ts`):**
   - Hardened `resolvePhraseRole()` with strict `extractValidPhraseRole()` validation alongside parallel English and Vietnamese indicators for `analysis` and `quote`, avoiding generic prose false positives, and localized `getPhraseBadgeInfo(item, metadataObj?, lang?)`.
   - Updated `getOptionExplanation()` and `buildDialogueSummary()` in `src/utils/dialogueSummary.ts` so English mode uses `explanation_en` when present and suppresses legacy Vietnamese-only `option.explanation` fallback.

6. **English-Safe Quiz Engine (`src/services/offlineQuiz.ts`, `src/services/api.ts`, `src/components/QuestCard.tsx`):**
   - Added `isUsableEnglishPrompt(vocab)` and `lang` parameter to `buildSelfCheckQuest`, `buildOfflineDomainQuests`, `buildOfflineCommunicationQuests`, and `buildOfflineReviewSessionQuests`.
   - In `'en'` mode, `tw_to_vi` and `listen_to_vi` are never emitted, `.vi` / `DEFAULT_FILLER_META.vi` are never treated as English prompts, and `vocabulary` entries without usable English `original_term` safely fall back to `'listen_to_tw'` / `'self_check'` while preserving FSRS rating semantics (`Again`, `Hard`, `Good`, `Easy`).

---

## 4. Files Modified / Added on `feature/bilingual-b3-ai-localization`

- **Created (`2`):** `src/services/aiPrompts.ts`, `tests/bilingual_b3_ai_localization_test.mjs`
- **Modified (`21`):** `src/components/ApiKeySettingsModal.tsx`, `src/components/DialogueModal.tsx`, `src/components/NativeFeedbackModal.tsx`, `src/components/QuestCard.tsx`, `src/components/SpeakPractice.tsx`, `src/components/WordContextModal.tsx`, `src/i18n/en.ts`, `src/i18n/vi.ts`, `src/screens/AiChatScreen.tsx`, `src/screens/ConversationScreen.tsx`, `src/screens/FieldScreen.tsx`, `src/screens/HomeScreen.tsx`, `src/screens/QuestScreen.tsx`, `src/services/api.ts`, `src/services/conversationContext.ts`, `src/services/offlineQuiz.ts`, `src/types/index.ts`, `src/utils/aiChatUi.ts`, `src/utils/dialogueSummary.ts`, `tests/run_all_tests.mjs`, `tests/sit/helpers.mjs`

---

## 5. Follow-Up Review Hardening (`fix/bilingual-b3-final-hardening` @ `d27d47a`) & Known Limitations

Following independent Phase A code review of `6259b61`, follow-up hardening commit [`d27d47ad9cecb9d8209dff7cab937058d4866849`](https://github.com/Mincow271104/Daidai/commit/d27d47ad9cecb9d8209dff7cab937058d4866849) (CI Run [`49082709519`](https://github.com/Mincow271104/Daidai/actions/runs/49082709519) `completed / success`) resolved two data-quality edge cases without schema migration (`PRAGMA user_version = 3`):
- **H1 — Local-First Word Context Safety:** Added `getTrustedLocalEnglishGloss()` (`src/services/offlineQuiz.ts`) and `resolveWordContextDisplay()` (`src/utils/wordContextUi.ts`, wired into `WordContextModal.tsx`) so English mode never falls back to `localVocab.vi`, CJK, Pinyin, or unverified `original_term` values, instead showing `components.wordContextLegacyNoEnglish` while preserving target Chinese, Pinyin, and manual `Deep AI Analysis`.
- **H2 — Unaccented Vietnamese Quiz Filtering:** Hardened `isUsableEnglishPrompt()` via `normalizeLatinForComparison()` (`NFC` + `NFD` combining marks + `đ`/`Đ -> d` + case/punctuation/whitespace normalization + accented `.vi` clauses) so unaccented Vietnamese (`"Xin chao"`/`"Xin chào"`, `"Duong pho"`/`"Đường phố"`) is rejected conservatively without rejecting valid short English words (`Go`, `Tea`, `Can`, `Ban`, `IT`).

- **Historical `vocabulary` Rows in `'en'` Mode:** Existing rows persisted with only `vocabulary.vi` and `original_term` equal to `tw_traditional` or Vietnamese text have no dedicated `en` glossary column under `PRAGMA user_version = 3`. B3 + H1/H2 refuse to synthesize or overwrite `vocabulary.vi` with English; those items safely use `'listen_to_tw'` or `'self_check'` quizzes and display an explicit unavailable notice locally until a future approved schema/migration adds durable English glosses.
- **Deferred to B4:** Live Gemini verification, native Android APK / iOS IPA builds, and physical-device / narrow-screen QA.
