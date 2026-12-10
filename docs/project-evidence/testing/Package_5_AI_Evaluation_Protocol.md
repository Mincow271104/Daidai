# DaiDai 2.0 — Package 5 AI Evaluation Protocol

**Dataset:** `eval/taiwan_cases.json`  
**Runner:** `scripts/run-ai-eval.ts`

---

## 1. Case Categories in `eval/taiwan_cases.json`

1. `context_cases` (3 cases preserved verbatim from Package 4): Context-window follow-up resolution (`2`-turn / `5`-minute TTL) and polite/casual register checks.
2. `flash_cases` (4 cases): Fast Taiwanese Mandarin term/phrase translation (`金融卡`, `捷運`, `LINE Pay`, `微糖少冰`) with expected code-switching preservation.
3. `reasoning_cases` (2 cases): Deeper Taiwanese vs. Mainland usage explanations (`金融卡 vs 銀行卡`, `捷運 vs 地鐵`).
4. `roleplay_cases` (2 cases): Situational Taiwan roleplay turns (`convenience_store`, `rental_housing`).
5. `guardrail_cases` (4 cases): Guardrail boundary tests covering Simplified Chinese warning detection, safe S2T normalization, and English code-switching preservation (`LINE Pay`, `Slack`, `API`).

## 2. Execution Modes

- **Default (`--dry-run`):** Executes offline with zero network calls or API keys. Validates dataset structure, exercises `validateTaiwanOutput()` and `normalizeSafeTraditionalCjk()` against guardrail/flash cases, and verifies non-empty expectations. Executed automatically in `tests/package5_analytics_backup_eval_test.mjs` (`npm test` & Ubuntu CI).
- **Opt-In Live (`--live`):** Requires explicit `GEMINI_API_KEY` environment variable. Calls Gemini `generateContent` using the `x-goog-api-key` header and evaluates responses with `validateTaiwanOutput()`. Never executed in `npm test` or CI.
- **Current Live Status:** `LIVE EVALUATION NOT RUN — DEDICATED KEY / OWNER AUTHORIZATION NOT AVAILABLE`.
