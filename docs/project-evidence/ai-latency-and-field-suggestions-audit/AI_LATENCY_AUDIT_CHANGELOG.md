# DaiDai 2.0 — AI Latency & Field Suggestions Audit Changelog

- **Audit Branch:** `docs/ai-latency-and-field-suggestions-audit`
- **Documentation Parent:** `origin/docs/course-submission-functional-test-pass` @ `9f1f8383edf943fdd983e902c3bd25b6b9fbbc51`
- **Audited Code Baseline:** `fix/cloud-audio-benchmark-and-privacy-corrections` @ `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994`
- **Audit Scope:** Strictly read-only root-cause investigation and documentation (`0` source code, test, dependency, or configuration edits).

---

## Timeline & Executed Verification Steps (`2026-12-15`)

1. **Baseline Provenance Verification:**
   - Verified clean code baseline at `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994` (`FINAL_PROJECT_PROPOSAL.md` untracked and left untouched).
   - Verified documentation parent `origin/docs/course-submission-functional-test-pass` at `9f1f8383edf943fdd983e902c3bd25b6b9fbbc51`.
   - Branched `docs/ai-latency-and-field-suggestions-audit` from `9f1f838`.
2. **Source Inspection Completed (`0bf3b16`):**
   - `src/screens/FieldScreen.tsx`, `src/store/fieldStore.ts`, `src/constants/fields.ts`, `src/components/FieldPickerModal.tsx`
   - `src/services/api.ts` (`GEMINI_FREE_TIER_MODEL_CATALOG`, `GEMINI_TASK_PROFILES`, `resolveSupportedThinkingLevel`, `classifyGemini429`, `repairTruncatedJson`, `cleanAndParseJson`, `callGemini`, `suggestTerms`, `explainWordInContext`, `classifyTopicForContent`, `analyzeChunks`, `sendAiChatMessage`, `analyzeText`, `processAudio`, `processAudioOneCall`, `translateInstantFirstPass`, `translateAudioTurnOneCall`, `analyzeBackgroundSecondPass`, `generateFullDialogueScenario`, `generateDialogueTurn`, `generateQuests`)
   - `src/services/aiPrompts.ts`, `src/services/validators.ts`, `src/services/guardrails.ts`, `src/services/modelCapabilities.ts`, `src/services/geminiTransport.ts`, `src/services/diagnostics.ts`, `src/services/network.ts`, `src/services/secureKeys.ts`, `src/services/offlineQuiz.ts`, `src/database/repository.ts`, `src/i18n/en.ts`, `src/i18n/vi.ts`
   - `src/screens/HomeScreen.tsx`, `src/screens/ConversationScreen.tsx`, `src/screens/AiChatScreen.tsx`, `src/screens/QuestScreen.tsx`, `src/components/WordContextModal.tsx`, `src/components/DialogueModal.tsx`, `src/components/ApiKeySettingsModal.tsx`
3. **Privacy-Safe Ephemeral Live Gemini Endpoint Probes (`2026-12-15`):**
   - Key passed in-memory only and cleared immediately; zero key fragments, raw JSON payloads, prompts, or user strings persisted.
   - Observed: `/models?pageSize=100` -> HTTP `200` (`132 ms`, `70` models, `51` `generateContent`, `9/9` catalog match).
   - Observed: 9-model `suggestTerms` sweep (exact `thinkingLevel: OMITTED`, `maxOutputTokens: 1024`) -> `gemini-3.5-flash-lite` intermittent HTTP `503` vs `4676 ms` `200`; all 6 non-lite models (`gemini-3.6-flash`, `gemini-4-hydrogen`, `gemini-3.5-flash`, `gemini-3.8-flash`, `gemini-3.7-flash`, `gemini-flash-latest`) timed out at `14,002–14,012 ms` (`AbortError`).
   - Observed: `gemini-3.6-flash` with `thinkingLevel: 'minimal'` completed in `3,514 ms` (HTTP `200`, `14/14` valid terms), confirming omitted `thinkingConfig` as a primary driver of fallback stalls.
4. **Documentation Package Written on `docs/ai-latency-and-field-suggestions-audit`:**
   - Added 8 audit reports under `docs/project-evidence/ai-latency-and-field-suggestions-audit/`
   - Archived prompt at `docs/project-evidence/prompts/DaiDai_2.0_AI_Latency_and_Field_Suggestions_Root_Cause_Audit_Prompt.md`
   - Updated navigation links in `docs/project-evidence/README.md` and `docs/project-evidence/final-submission/Project_Evidence_Index.md`
