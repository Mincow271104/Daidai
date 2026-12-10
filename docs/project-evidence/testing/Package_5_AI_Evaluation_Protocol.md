# DaiDai 2.0 — Package 5 AI Evaluation Protocol

**Dataset:** `eval/taiwan_cases.json`  
**Runner:** `scripts/run-ai-eval.ts`

---

## 1. Case Categories in `eval/taiwan_cases.json` (9 Total Synthetic Cases)

1. `cases` (`context_cases`, **3 cases** preserved verbatim from Package 4): Context-window follow-up resolution (`2`-turn / `5`-minute TTL) verified against local heuristics (`isContextDependentUtterance`, `selectEligibleContextTurns`).
2. `flash_cases` (**2 cases**): `flash_code_switch_pay` (expected token `LINE Pay`) and `flash_zero_bloat_culture` (`allow_empty_tw: true`).
3. `reasoning_cases` (**1 case**): `reasoning_slack_quote` (expected tokens `Slack`, `API`).
4. `roleplay_cases` (**1 case**): `roleplay_convenience_store` (`7-Eleven` EasyCard + carrier barcode scenario).
5. `guardrail_cases` (**2 cases**): `guard_simplified_warning` and `guard_valid_tw_codeswitch` covering Simplified detection, Mainland lexical warnings, and `LINE Pay` preservation.

*(Note from System Integration Stage D review: In code baseline `5f88386`, `scripts/run-ai-eval.ts` `--dry-run` validates local context/guardrail heuristics plus synthetic literal JSON shapes rather than production translation prompts, and `must_preserve_tokens`/`expected_mode` assertions are scheduled to be added in the approved System Integration test execution phase.)*

## 2. Execution Modes

- **Default (`--dry-run`):** Executes offline with zero network calls or API keys. Validates dataset structure, exercises `validateTaiwanOutput()` and `normalizeSafeTraditionalCjk()` against guardrail/flash cases, and verifies non-empty expectations. Executed automatically in `tests/package5_analytics_backup_eval_test.mjs` (`npm test` & Ubuntu CI).
- **Opt-In Live (`--live`):** Requires explicit `GEMINI_API_KEY` environment variable. Calls Gemini `generateContent` using the `x-goog-api-key` header and evaluates responses with `validateTaiwanOutput()`. Never executed in `npm test` or CI.
- **Current Live Status:** `LIVE EVALUATION NOT RUN — DEDICATED KEY / OWNER AUTHORIZATION NOT AVAILABLE`.
