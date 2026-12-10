# DaiDai 2.0 — Live Gemini Free-Tier Model Discovery, Benchmark & Fallback Repair

- **Base Code Baseline:** `feature/global-ux-polish-p1` @ [`e16ab086fa5005af625ccc2ecb60dd2a749d4a4a`](https://github.com/Mincow271104/Daidai/commit/e16ab086fa5005af625ccc2ecb60dd2a749d4a4a)
- **Fix Code Branch & Commit SHA:** `fix/gemini-model-fallback` @ [`708d085304fc1c62580ff7b5f74eb4f906772206`](https://github.com/Mincow271104/Daidai/commit/708d085304fc1c62580ff7b5f74eb4f906772206)
- **Research & Smoke-Test Date:** `2026-12-10`

---

## 1. Official Web Research & Free-Tier Policy (`2026-12-10`)

- **Official Sources Consulted:**
  - `https://ai.google.dev/gemini-api/docs/models` (`gemini-api-guides/models.md`, `models/*.md` via `gemini-api-docs` MCP)
  - `https://ai.google.dev/gemini-api/docs/pricing` (`gemini-api-guides/pricing.md` via `gemini-api-docs` MCP)
  - `https://ai.google.dev/gemini-api/docs/rate-limits`
- **Key Free-Tier Policy Findings:**
  - Free Tier requires no billing account; prompts and responses may be used by Google to improve products.
  - Quotas (RPM, TPM, RPD) are enforced **per project**, not per API key.
  - `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-3.8-flash`, `gemini-4-hydrogen`, `gemini-3.6-flash`, `gemini-3.5-flash`, `gemini-2.5-flash-lite`, and `gemma-4-*` show Free Tier availability in official pricing docs; however, `gemini-2.5-flash-lite` is restricted to prior active users and `gemini-2.5-flash` is deprecated.
  - Flagship `gemini-4-carbon`, `gemini-4-argon`, and `gemini-4-neon` are Paid-Tier only.

---

## 2. Runtime `models.list` Visibility & Controlled Smoke-Test Results

- **API Surface Used by DaiDai:** `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` with `x-goog-api-key` header.
- **Paginated `models.list` Enumeration (`pageSize=100`):** `68` total models returned on 1 page; `50` support `generateContent`.
- **Sequential Low-Cost Smoke Tests (`Reply with exactly: DAI-DAI-OK`, `maxOutputTokens: 16`, `temperature: 0`, <= 2 attempts per model):**

| Model ID | Original DaiDai Role | Lifecycle | Official Free Tier | `models.list` | HTTP Status | Latency (ms) | Retries | Outcome / Notes |
|---|---|---|---|---|---|---|---|---|
| `gemini-3.5-flash-lite` | `AI_CHAT_MODELS[0]` | GA | Yes | Yes | `200` | `748` | `0` | PASS (`DAI-DAI-OK`) |
| `gemini-flash-lite-latest` | `AI_CHAT_MODELS[1]` | Alias | Yes | Yes | `200` | `695` | `0` | PASS (`DAI-DAI-OK`) |
| `gemini-3.1-flash-lite` | `AI_CHAT_MODELS[2]` | GA | Yes | Yes | `503` | `750` | `1` | `UNAVAILABLE` (high demand) |
| `gemini-4-hydrogen` | Newly added | GA | Yes | Yes | `200` | `1297` | `0` | PASS (`200`; `16`-token cap consumed by default thinking) |
| `gemini-3.6-flash` | `MODEL_POOL` | GA | Yes | Yes | `200` | `1181` | `0` | PASS (`200`) |
| `gemini-3.5-flash` | `MODEL_POOL` | GA | Yes | Yes | `200` | `1243` | `0` | PASS (`200`) |
| `gemini-3.8-flash` | `MODEL_POOL` | GA | Yes | Yes | `200` | `11730` | `1` | PASS (`200`, slower) |
| `gemini-3.7-flash` | Newly audited | GA | Yes | Yes | `503` | `5310` | `1` | `UNAVAILABLE` (high demand) |
| `gemini-flash-latest` | `MODEL_POOL` | Alias | Yes | Yes | `503` | `2482` | `1` | `UNAVAILABLE` (high demand) |
| `gemini-2.5-flash-lite` | Excluded | Restricted | Yes (legacy) | Yes | `404` | `58` | `0` | `NOT_FOUND` (no longer available to new users) |
| `gemma-4-31b-it` | Excluded | Open | Yes | Yes | `NET_ERR` | `12009` | `1` | Timeout; non-Gemini instruction/schema behavior |
| `gemma-4-26b-a4b-it` | Excluded | Open | Yes | Yes | `200` | `1264` | `0` | Ignored exact output instruction; unsuitable for strict JSON schema |

---

## 3. Root-Cause Defects & Implemented Repairs (`708d085`)

1. **Raw Provider JSON Exposed to UI (`src/services/api.ts`):** `lastError` stored `body.slice(0, 150)` and `throw new Error(...)` leaked raw provider JSON directly into `AiChatScreen.tsx` `Alert.alert(...)`. Fixed with sanitized Vietnamese user-facing messages while keeping redacted `errorCategory` in developer diagnostics.
2. **400 & 401/403 Fallback Bug (`src/services/api.ts`):** `RETRYABLE` previously included `400`, and non-retryable throws inside `try { ... } catch (e)` were caught and treated as model fallback triggers. Fixed by tagging `nonRetryableGeminiError: true` on `401`/`403` and non-`thinkingConfig` `400` responses so they stop immediately without trying alternate models.
3. **429 Rapid Model Cycling & `Retry-After` (`src/services/geminiTransport.ts`, `src/services/api.ts`):** Added `parseRetryAfterMs()` and `isProjectWideQuota429()`; project-wide 429 exhaustion now stops cycling remaining models on the same key and surfaces the `Retry-After` wait hint.
4. **Expanded Authoritative Pool & Temporary Cooldown (`src/services/api.ts`):** Exported `GEMINI_FREE_TIER_MODEL_CATALOG`, `isEligibleDefaultGeminiModel()`, and `selectAuthoritativeModelPool()`, expanded `AI_CHAT_MODELS` to verified GA Free-Tier models (`gemini-3.5-flash-lite`, `gemini-flash-lite-latest`, `gemini-3.6-flash`, `gemini-4-hydrogen`, `gemini-3.5-flash`, `gemini-3.1-flash-lite`, `gemini-3.8-flash`), and added a 60s temporary `modelCooldownUntil` deprioritization on `503`/`429`.
5. **Paginated `models.list` (`src/services/modelCapabilities.ts`):** Added `nextPageToken` pagination (`pageSize=100`, up to 10 pages).

---

## 4. Verification Results

- **Mocked Deterministic Tests:** `node --test tests/gemini_model_fallback_test.mjs` -> `5/5` PASS.
- **Controlled Production Service Integration Check (`sendAiChatMessage` with transient in-memory key, zero SQLite persistence):** `ok: true`, `tw: "確認"`, `phrase_role: "vocab"`, `modelUsed: "gemini-3.5-flash-lite"`, `status: 200`, `latencyMs: 1404`, `httpAttempts: 1`, `sqliteKeysPersisted: null`.
- **Full Regression Suite (`npm test`):** All suites PASS (Package 2 `8/8`, Package 3 `7/7`, Package 4 `4/4`, Package 5 `4/4`, Stage E SIT `9/9`, UX-P1 `3/3`, Gemini Fallback `5/5`).
- **Static & Expo Checks:** `npx tsc --noEmit` (exit `0`), `npx expo-doctor` (`21/21`), `npx expo config --type public` (exit `0`), `npx expo install --check` (`Dependencies are up to date`), `git diff --check` (clean), secret scan (`0` matches).
- **Limitations:** Physical-device UI testing of the repaired fallback alert path remains deferred to PO testing; PO must revoke the temporary diagnostic API key used for this audit.
