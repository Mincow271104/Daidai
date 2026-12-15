# DaiDai 2.0 — AI Latency & Field Suggestions Remediation Implementation Report

- **Date (Taipei / UTC):** `2026-12-15`
- **Project Framing:** Academic Course Prototype *(not publicly released; see [COURSE_PROJECT_SCOPE_AND_SUBMISSION_STATUS.md](../course-project-scope-and-submission-status/COURSE_PROJECT_SCOPE_AND_SUBMISSION_STATUS.md))*
- **Code Branch & Verified Commit:** [`fix/ai-latency-field-suggestions-reliability`](https://github.com/Mincow271104/Daidai/tree/fix/ai-latency-field-suggestions-reliability) @ [`bbe91095b837626d1a3a1f9a72cda1995efeff8f`](https://github.com/Mincow271104/Daidai/commit/bbe91095b837626d1a3a1f9a72cda1995efeff8f)
- **Parent Baseline Commit:** [`0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994`](https://github.com/Mincow271104/Daidai/commit/0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994) (`fix/cloud-audio-benchmark-and-privacy-corrections`)
- **Audit Baseline Documented On:** `docs/ai-latency-and-field-suggestions-audit` @ `f5dcd68d706d1b17f0fea770ec7509b94a2b0671`
- **Evidence Branch:** `docs/ai-latency-field-suggestions-fix-evidence`
- **Ubuntu CI Run:** [`49566190039`](https://github.com/Mincow271104/Daidai/actions/runs/49566190039) (`completed / success`, `1m08s`)
- **iOS Unsigned IPA Run:** [`49566475877`](https://github.com/Mincow271104/Daidai/actions/runs/49566475877) (`completed / success`, `7m49s`, artifact `daidai-ipa` ID `16894612298`)

---

## 1. Executive Summary

Following the root-cause audit (`AI-AUD-01` through `AI-AUD-11`) on `0bf3b16`, this remediation pass resolved all 11 identified AI latency, `gemini-3.5-flash-lite` 503 fallback hang, `suggestTerms()` `SUGGEST_TERMS_ALL_INVALID` validation, `FieldScreen` race/cache/focus-gating, and cross-screen cancellation defects on branch `fix/ai-latency-field-suggestions-reliability` (`bbe9109`).

Key engineering invariants preserved:
- Existing **6-tab** navigation structure (`Conversation`, `AI Chat`, `Home`, `Vocabulary`, `Quests`, `Field`).
- Bilingual **`vi` + `en` -> `zh-TW`** Traditional Chinese UI/AI pipeline, Pinyin alignment, and English code-switching preservation.
- **BYOK** Gemini client model (`expo-secure-store`, `x-goog-api-key` header, SHA-256 quota fingerprints, `0` leaked credentials).
- Strict **privacy allowlist** in `src/services/diagnostics.ts`.
- Experimental **`audio_one_call_enabled = '0'`** (OFF by default).
- Untouched `FINAL_PROJECT_PROPOSAL.md`.

---

## 2. Scope & Modified Modules (`17` Files, `+3,069 / -344` Lines)

| File | Audit Issue(s) | Key Implemented Changes |
|---|---|---|
| `src/services/api.ts` | `AI-AUD-01, 02, 03, 04, 08, 09, 10` | Added `FIELD_TERM_SUGGESTIONS`, `LIGHTWEIGHT_LOOKUP`, `ROLEPLAY_GENERATION`, `AI_CHAT`, and `AI_CHAT_REASONING` profiles in `GEMINI_TASK_PROFILES`; promoted `gemini-3.1-flash-lite` ahead of heavy Flash/Hydrogen models; tightened `classifyGemini429()` billing match; added `AbortError` timeout cooldown (`!signal?.aborted`) and overload (`>=500`) cooldown; added `callGeminiWithMeta()`, `TERM_ITEM_SCHEMA.pinyin` schema constraint, `2048`-token ceiling for `count >= 10`, partial-valid preservation (`sanitizeAndValidateSuggestedTerms()`), bounded 1-retry truncation/format recovery, `MAX_TOKENS_TRUNCATION`, shared `deadlineAtMs` across Reasoning Mode Pass 1 & Pass 2 (returning partial Pass 1 draft with `metadata.partial_reasoning = true` on Pass 2 timeout/error), and `persistentCapabilityStore` backed by `ai_cache`. |
| `src/services/fieldSuggestionsController.ts` *(new)* | `AI-AUD-05, 06, 07` | Extracted `FieldSuggestionRequestManager`, `executeFieldSuggestionLoad()`, `buildFieldExclusionWords()`, 15-min per-field + per-locale cache (`memory + ai_cache`), save eviction (`removeSavedTermFromFieldCache()`), manual Refresh invalidation (`invalidateFieldSuggestionsCache()`), monotonic `requestId`, and `AbortController` cancellation. |
| `src/screens/FieldScreen.tsx` | `AI-AUD-02, 05, 06, 07` | Wired `useIsFocused()` gating, `FieldSuggestionRequestManager`, scoped `getAllVocabulary('domain')` exclusion builder, loading cancel button (`Cancel`), localized inline retryable banner (eliminating raw `SUGGEST_TERMS_ALL_INVALID` alerts), and `lastLoadedFieldRef` update strictly on success. |
| `src/services/validators.ts` | `AI-AUD-02` | Added `sanitizeParentheticalHanziFromPinyin()` deterministic cleanup and hardened `validateVocabTerm()` to reject empty/whitespace Pinyin cleanly alongside CJK/Hanzi detection. |
| `src/services/aiPrompts.ts` | `AI-AUD-02` | Strengthened `buildSuggestTermsPrompt()` with explicit Latin tone-marked Pinyin & zero-Hanzi instructions. |
| `src/services/diagnostics.ts` | `AI-AUD-03` | Expanded `DiagnosticTask`, added `parse_validation_ms` stage span, allowlisted `SUGGEST_TERMS_INVALID`, `SUGGEST_TERMS_ALL_INVALID`, `MAX_TOKENS_TRUNCATION`, `max_tokens_truncation`, `truncation_recovery`, and bounded validation/recovery warning regexes. |
| `src/services/modelCapabilities.ts` & `src/database/repository.ts` | `AI-AUD-10` | Added SHA-256 fingerprint-keyed in-flight `/models` deduplication (`inFlightDiscovery`), optional `PersistentModelCapabilityStore` (`cap_models:v1:<sha256>` in `ai_cache`), `pendingPersistentClear` invalidation barrier, and `repository.deleteCacheByPrefix()`. |
| `src/screens/AiChatScreen.tsx` | `AI-AUD-08` | Added `AbortController` + monotonic request ID + unmount/session-switch cancellation + partial-reasoning Pass 1 UI notice (`aiChat.partialReasoningNote`). |
| `src/components/WordContextModal.tsx` | `AI-AUD-09` | Added `AbortController` + active word/open guard + request ID tracking for auto lookup and `handleDeepAnalyzeAI` (`explainWordInContext` + `classifyTopicForContent`). |
| `src/components/DialogueModal.tsx` & `src/screens/HomeScreen.tsx` | `AI-AUD-11` | Wired `AbortController` cleanup on modal close / unmount (`DialogueModal`) and unmount (`HomeScreen` paste-text path). |
| `src/i18n/en.ts` & `src/i18n/vi.ts` | `AI-AUD-02, 05, 06, 08` | Added bilingual keys `field.validationRetryMsg`, `field.noNewAfterFilter`, `field.retryBtn`, `field.cancelBtn`, `field.cachedBanner`, and `aiChat.partialReasoningNote`. |
| `tests/ai_latency_field_reliability_test.mjs` *(new)*, `tests/run_all_tests.mjs`, `tests/bilingual_core_functionality_audit_test.mjs` | Gate A–C | Added comprehensive `T-REL-01..10` suite, registered it in `run_all_tests.mjs`, and synchronized `AI-LOC-08` static assertion with `fieldSuggestionsController.ts`. |

---

## 3. Verification Summary

- **Automated Test Suites (`npm test` + Python):** **`143/143` unique assertions PASS** (`132` JS/Node across `15` suites including `9` Stage E SIT cases and `10` new `T-REL-01..10` reliability/privacy tests, plus `7` Python GPU Auth + `4` Python GPU Concurrency).
- **Static & Config Gates:** `npx tsc --noEmit` PASS, `npx expo-doctor` `21/21` PASS, `npx expo install --check` PASS, `npx expo config --type public` PASS, `git diff --check` PASS, and zero secrets detected across the `106,360`-byte diff + untracked source/test files.
- **GitHub Actions CI:** [`49566190039`](https://github.com/Mincow271104/Daidai/actions/runs/49566190039) `completed / success` (`1m08s`) on exact commit `bbe9109`.
- **iOS Unsigned IPA Build:** [`49566475877`](https://github.com/Mincow271104/Daidai/actions/runs/49566475877) `completed / success` (`7m49s`), producing `daidai.ipa` (`13,825,833` bytes, SHA-256 `0BB8E9E76B1914F20DF19CA890CBA77331475B532E711B1130229570AD944BFB`, `CODESIG_COUNT=0`).
- **Scope Boundary Note:** Live broadband probes confirmed 503 failover and minimal-thinking speedups on the workstation (`2026-12-15`), whereas **physical iPhone 4G/LTE & Android device verification (`PO-AI-FIX-01..13`) remains `PENDING` Product Owner installation and testing**.
