# DaiDai 2.0 — Package B3 Design Rationale & Academic Evidence

- **Initial Code Reference:** `feature/bilingual-b3-ai-localization` @ [`6259b61437356c16d62c4fc4da9789fe077d6bb8`](https://github.com/Mincow271104/Daidai/commit/6259b61437356c16d62c4fc4da9789fe077d6bb8)
- **Final Hardening Reference:** `fix/bilingual-b3-final-hardening` @ [`d27d47ad9cecb9d8209dff7cab937058d4866849`](https://github.com/Mincow271104/Daidai/commit/d27d47ad9cecb9d8209dff7cab937058d4866849) *(see [B3_FINAL_HARDENING_DESIGN_RATIONALE.md](./B3_FINAL_HARDENING_DESIGN_RATIONALE.md))*

---

## 1. Problem Statement: Multilingual Instruction Control Under Immutable Learning Data

Adding bilingual (`vi` / `en`) support to an AI-powered language-learning application creates four non-trivial engineering hazards beyond UI string replacement:
1. **Prompt–Output Drift:** Naive translation of prompts can alter Traditional Chinese (`zh-TW`) accuracy, Taiwanese register constraints, or Pinyin spacing rules.
2. **Mid-Flight Locale Race Conditions:** Dual-pass pipelines (`translateInstantFirstPass` -> `analyzeBackgroundSecondPass`, Reasoning Pass 1 -> Pass 2) execute over seconds asynchronously; toggling `App Language` mid-flight can mix Vietnamese Pass 1 state with English Pass 2 prompts.
3. **Cross-Locale Cache Pollution:** Locale-blind keys in SQLite `ai_cache` allow stale Vietnamese explanations to leak after switching to English.
4. **Destructive Schema Side Effects:** Overwriting persisted `vocabulary.vi` with English or forcing an unapproved SQLite migration (`PRAGMA user_version`) risks corrupting existing learners' study records and backup interoperability.

---

## 2. Key Architectural Decisions & Rationale

1. **Isolated Prompt Factory with Invariant `zh-TW` Rules (`src/services/aiPrompts.ts`):**
   - Separating prompt construction from transport/retry/quota state in `api.ts` allows deterministic static and unit verification of `'vi'` vs `'en'` instructions while keeping `CHINESE_SPEECH_SYSTEM_INSTRUCTION` English-invariant for pure Chinese speech recognition.
   - JSON contracts preserve Taiwanese Mandarin rules (`tw`, `tw_traditional`, `sentence_tw`, `translation_tw`, `natural_tw`, spaced `pinyin`) across both locales.
2. **Invocation-Time Locale Snapshotting (`snapshotLang`):**
   - Every async workflow captures `requestLang = snapshotLang(lang)` at entry and forwards that immutable snapshot across Pass 1, Pass 2, and error formatting (`taggedError`), guaranteeing internal consistency even when global UI locale changes mid-flight.
3. **Zero-Fallback `b3:v1:<lang>:` Cache Versioning + Neutral Exception:**
   - Prepending `b3:v1:<lang>:` to all locale-sensitive `ai_cache` keys prevents silent cross-locale leaks from pre-B3 unscoped caches while retaining `topic_clf:<norm>` as a canonical, locale-neutral classification cache.
4. **Dual-Locale Semantic `phrase_role` Resolution (`src/utils/aiChatUi.ts`):**
   - Validating explicit `phrase_role` values strictly before applying balanced English + Vietnamese heuristic indicators prevents English AI Tutor responses from collapsing to default `'vocab'` cards without falsely triggering `'quote'` on unrelated analytical prose.
5. **Conservative Additive Types & Quiz Safety (`src/types/index.ts`, `offlineQuiz.ts`, `dialogueSummary.ts`):**
   - Adding optional English fields (`ChunkAnalysisItem.en`, `WordContextExplanation.{general_meaning_vi, general_meaning_en, example_en}`, `DialogueOption.explanation_en`) preserves backward compatibility with `user_version = 3` and existing backups.
   - Disabling `tw_to_vi` / `listen_to_vi` and `.vi` quiz fallbacks under `'en'` prevents mislabeled Vietnamese prompts while keeping legacy `vocabulary.vi` untouched.

---

## 3. Requirement-to-Design-to-Test Traceability

| Requirement | Design / Implementation | Automated Verification |
|---|---|---|
| Reconcile live AI workflow inventory | 17 `callGemini` + 7 indirect/local/quiz workflows mapped | `B3_AI_WORKFLOW_TRACEABILITY_MATRIX.md`, `AI_PROMPT_INVENTORY.md` |
| Invocation-time `requestLang` & no mid-flight mixing | `snapshotLang()`, threaded Pass 1 -> Pass 2 + screens | `B3-01` & `B3-03` (`bilingual_b3_ai_localization_test.mjs`) |
| `vi`/`en` prompt & schema localization + `zh-TW` invariant | `src/services/aiPrompts.ts`, `src/types/index.ts`, `api.ts` | `B3-01`, `B3-02`, `tsc --noEmit` |
| Zero mutation of `vocabulary.vi` & zero schema v4 | Additive optional fields; legacy `.vi` kept untouched | `B3-02`, `B3-07`, `B3-08`, `BL-09` |
| `ai_cache` locale isolation & `topic_clf:*` neutrality | `b3:v1:<lang>:*` keys in `api.ts` & `conversationContext.ts` | `B3-04` (`bilingual_b3_ai_localization_test.mjs`) |
| Dual-locale `phrase_role`, badges & dialogue summaries | `src/utils/aiChatUi.ts`, `src/utils/dialogueSummary.ts` | `B3-05` (`bilingual_b3_ai_localization_test.mjs`) |
| English-safe quizzes & localized API error messages | `src/services/offlineQuiz.ts`, `QuestCard.tsx`, `taggedError()` | `B3-06`, `B3-07`, `H2-01`–`H2-02` |
| Trusted local-first Word Context English contract (`H1`) & unaccented VI quiz rejection (`H2`) | `getTrustedLocalEnglishGloss()`, `normalizeLatinForComparison()`, `wordContextUi.ts`, `WordContextModal.tsx` | `H1-01`–`H1-03`, `H2-01`–`H2-02` (`5/5` PASS) |

---

## 4. Hardening Rationale & Documented Limitations (`H1` & `H2`)

- **Strict v3 Source Contract over ASCII Assumption (`H1`):** Under `PRAGMA user_version = 3`, only `suggestion`, `dialogue`, and `voice`/`paste` sentence rows contractually store English in `original_term`. Unverified legacy/conversation/chat entries leave `en_in_context: ''` and show an explicit unavailable notice in `WordContextModal` rather than exposing `.vi` or `zh-TW` as English.
- **Conservative Accent-Insensitive Filtering (`H2`):** `normalizeLatinForComparison()` folds `NFC`/`NFD`, combining marks `\u0300-\u036f`, `đ`/`Đ -> d`, case, punctuation, and whitespace to reject unaccented Vietnamese (`"Xin chao"`/`"Xin chào"`, `"Duong pho"`/`"Đường phố"`) while preserving valid short English words (`Go`, `Tea`, `Can`, `Ban`, `IT`). Known trade-off: completely unrelated ASCII strings lacking an English-vs-Vietnamese dictionary lookup rely on H1 source-trust boundaries when no `.vi` match exists.

---

## 5. Copy-Ready Academic Summary

> Package B3 completes AI-pipeline and learning-engine bilingualization for DaiDai 2.0 by introducing an isolated prompt-builder module (`src/services/aiPrompts.ts`), immutable invocation-time locale snapshotting (`vi` | `en`) across single-pass and dual-pass Gemini workflows, strict `b3:v1:<lang>:` SQLite `ai_cache` key namespacing without legacy fallback, dual-locale `phrase_role` classification (`src/utils/aiChatUi.ts`), localized API error taxonomy preserving BYOK/429/retry safety, and English-safe quiz generation (`src/services/offlineQuiz.ts`). Across all workflows, target-language Taiwanese Mandarin (`zh-TW`) and Hanyu Pinyin remain invariant and persisted Vietnamese study rows (`vocabulary.vi` under `PRAGMA user_version = 3`) are neither overwritten nor schema-migrated. Mocked integration and static validation confirm zero regressions across Packages 2–5, Stage E SIT, UX-P1, Gemini Fallback, B1, B2, and B3 test suites.
