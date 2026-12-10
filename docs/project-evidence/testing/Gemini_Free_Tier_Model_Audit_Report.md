# DaiDai 2.0 — Gemini Free-Tier Model Discovery, Benchmark & Fallback Hardening (Consolidated Evidence)

- **Base UX-P1 Code Baseline:** `feature/global-ux-polish-p1` @ [`e16ab086fa5005af625ccc2ecb60dd2a749d4a4a`](https://github.com/Mincow271104/Daidai/commit/e16ab086fa5005af625ccc2ecb60dd2a749d4a4a)
- **Initial Fallback Implementation:** `fix/gemini-model-fallback` @ [`708d085304fc1c62580ff7b5f74eb4f906772206`](https://github.com/Mincow271104/Daidai/commit/708d085304fc1c62580ff7b5f74eb4f906772206)
- **Hardened Code Commit (Latest):** `fix/gemini-model-fallback` @ [`b8b2c6cba5d9619d24b35122bb2bc4ad6f619a1a`](https://github.com/Mincow271104/Daidai/commit/b8b2c6cba5d9619d24b35122bb2bc4ad6f619a1a)
- **Live Catalog & Smoke-Test Date (Historical Observation):** `2026-12-10`

---

## 1. Problem Statement & Original Three DaiDai AI Chat Models

During live usage, DaiDai's AI Chat surfaced raw Google HTTP `503 UNAVAILABLE` JSON in `Alert.alert(...)` when `gemini-3.1-flash-lite` experienced transient overload. Inspection of `src/services/api.ts` showed the original `AI_CHAT_MODELS` list contained only three models:
1. `gemini-3.5-flash-lite` (retained as primary; GA, Free Tier, `200 OK` in `748 ms` on `2026-12-10`).
2. `gemini-flash-lite-latest` (retained as fallback #1; official alias, Free Tier, `200 OK` in `695 ms` on `2026-12-10`).
3. `gemini-3.1-flash-lite` (demoted below healthy GA Flash/Hydrogen backups; GA, Free Tier, `503 UNAVAILABLE` during `2026-12-10` test window).

---

## 2. Official Free-Tier Research & `models.list` Limitations (`2026-12-10`)

- **Official Sources:**
  - `https://ai.google.dev/gemini-api/docs/models`
  - `https://ai.google.dev/gemini-api/docs/pricing`
  - `https://ai.google.dev/gemini-api/docs/rate-limits`
- **Free-Tier Policy:**
  - No billing required; prompts/responses may be used by Google to improve products.
  - Quotas (RPM, TPM, RPD) are enforced **per Google Cloud project**, not per API key.
  - Official pricing docs confirm `Free of charge` Free-Tier availability for `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-3.6-flash`, `gemini-3.5-flash`, `gemini-3.7-flash`, `gemini-3.8-flash`, `gemini-4-hydrogen`, `gemini-2.5-flash-lite` (legacy-restricted), and `gemma-4-*`. Flagships (`gemini-4-carbon`, `gemini-4-argon`, `gemini-4-neon`) are Paid-Tier only; `gemini-2.5-flash` is deprecated.
- **Discovery vs. Eligibility Separation:**
  - Runtime `GET /v1beta/models?pageSize=100` (paginated via `nextPageToken` in `src/services/modelCapabilities.ts`) returned `68` models (`50` supporting `generateContent`).
  - `models.list` proves visibility and supported methods only—it does **not** prove Free-Tier eligibility or current health. Therefore `GEMINI_FREE_TIER_MODEL_CATALOG` in `src/services/api.ts` explicitly separates official Free-Tier/lifecycle metadata from runtime `models.list` visibility, and `isEligibleDefaultGeminiModel()` rejects `preview`, `experimental`, `deprecated`, `retiredOrRestricted`, paid-only, and non-`generateContent` models.

---

## 3. Historical Smoke-Test Observations (`2026-12-10`)

Sequential low-cost probes (`Reply with exactly: DAI-DAI-OK`, `maxOutputTokens: 16`, `temperature: 0`, <= 2 attempts/model; historical point-in-time observations, not continuous SLA guarantees):

| Model ID | Role / Decision | Lifecycle | Official Free Tier | `models.list` | HTTP Status | Latency (ms) | Retries | Outcome |
|---|---|---|---|---|---|---|---|---|
| `gemini-3.5-flash-lite` | Primary (`AI_CHAT_MODELS[0]`) | GA | Yes | Yes | `200` | `748` | `0` | PASS (`DAI-DAI-OK`) |
| `gemini-flash-lite-latest` | Fallback #1 (`AI_CHAT_MODELS[1]`) | Alias | Yes | Yes | `200` | `695` | `0` | PASS (`DAI-DAI-OK`) |
| `gemini-3.6-flash` | Fallback #2 | GA | Yes | Yes | `200` | `1181` | `0` | PASS (`200`) |
| `gemini-4-hydrogen` | Fallback #3 | GA | Yes | Yes | `200` | `1297` | `0` | PASS (`200`; `16`-token cap used by default thinking) |
| `gemini-3.5-flash` | Fallback #4 | GA | Yes | Yes | `200` | `1243` | `0` | PASS (`200`) |
| `gemini-3.1-flash-lite` | Fallback #5 (demoted) | GA | Yes | Yes | `503` | `750` | `1` | `UNAVAILABLE` (high demand) |
| `gemini-3.8-flash` | Fallback #6 | GA | Yes | Yes | `200` | `11730` | `1` | PASS (`200`, slower) |
| `gemini-3.7-flash` | `MODEL_POOL` only | GA | Yes | Yes | `503` | `5310` | `1` | `UNAVAILABLE` |
| `gemini-flash-latest` | `MODEL_POOL` only | Alias | Yes | Yes | `503` | `2482` | `1` | `UNAVAILABLE` |
| `gemini-2.5-flash-lite` | Excluded | Restricted | Legacy | Yes | `404` | `58` | `0` | `NOT_FOUND` (no longer available to new users) |
| `gemma-4-31b-it` | Excluded | Open | Yes | Yes | `NET_ERR` | `12009` | `1` | Timeout; non-Gemini schema behavior |
| `gemma-4-26b-a4b-it` | Excluded | Open | Yes | Yes | `200` | `1264` | `0` | Ignored exact-output constraint; unsuitable for strict JSON |

---

## 4. Root-Cause Analysis & Final Hardened Architecture (`b8b2c6c`)

1. **Sanitized User-Facing Errors (`src/services/api.ts`):** Raw provider JSON (`body.slice(0, 150)`) is no longer propagated into thrown `Error.message` values shown in `Alert.alert`; redacted `errorCategory` remains in developer diagnostics only.
2. **Authoritative Single-Source Pool (`src/services/api.ts`):** `MODEL_POOL` and `AI_CHAT_MODELS` are derived through `selectAuthoritativeModelPool()` and `GEMINI_FREE_TIER_MODEL_CATALOG` in `src/services/api.ts` (zero duplicate hardcoded pools elsewhere in `src/` or `eval/`).
3. **Paginated Discovery (`src/services/modelCapabilities.ts`):** `getAvailableModelsForKey()` iterates `nextPageToken` (`pageSize=100`, up to 10 pages).
4. **Structured HTTP 429 Policy (`classifyGemini429` + `parseRetryAfterMs`):**
   - `billing_or_tier` (`BILLING_*` / `FREE_TIER_DISABLED`): stops immediately (`nonRetryableGeminiError: true`), no model cycling or key rotation.
   - `project_wide` (`QuotaFailure` `PerDay` / `per_project` / `generate_content_free_tier_requests`) & `ambiguous`: stops model cycling **and** does not rotate BYOK keys (DaiDai cannot verify distinct Google Cloud projects from client-side BYOK keys).
   - `model_specific` (`QuotaFailure` with `model` dimension / `per_model`): marks model cooldown and falls back boundedly to the next eligible model.
   - `short_lived_rpm` (per-minute throttling): preserves multi-key BYOK rotation (`SIT-02`) when `keys.length > 1`, and stops rapid model cycling when `retryAfterMs > 2000`.
5. **Bounded Per-Request Snapshot & Cooldown (`orderModelsByCooldown`, `attemptedModelsThisKey`):**
   - Each request builds a deduplicated snapshot via `orderModelsByCooldown()` and tracks `attemptedModelsThisKey` so a failed/cooled-down model is never attempted twice in the same request (`400 thinkingConfig` single same-model retry remains bounded).
   - `60_000 ms` temporary cooldown (`modelCooldownUntil`) deprioritizes failing models on subsequent requests without permanent removal, automatically restoring them after expiry.
6. **Non-Retryable `400` / `401` / `403`:** Tagged with `nonRetryableGeminiError: true` so `catch (e)` rethrows immediately with zero alternate-model attempts.

---

## 5. Verification Matrix (Automated, Integration, Build & Device)

| Check Category | Exact Command / Reference | Result | Scope & Notes |
|---|---|---|---|
| **Gemini Fallback Unit Suite** | `node --test tests/gemini_model_fallback_test.mjs` | **`7/7` PASS** | Mocked transport; covers 503/500/timeout fallback, `429` (`project_wide`, `ambiguous`, `model_specific`, `billing_or_tier`, `Retry-After`), `401`/`403`/`400`, deduplicated snapshot, cooldown expiry, and catalog exclusion |
| **Full Regression Suite** | `npm test` | **ALL PASS** | Package 2 (`8/8`), Package 3 (`7/7`), Package 4 (`4/4`), Package 5 (`4/4`), Stage E SIT (`9/9` incl. `SIT-02` multi-key RPM rotation), UX-P1 (`3/3`), Gemini Fallback (`7/7`) |
| **Static & Expo Checks** | `npx tsc --noEmit`, `npx expo-doctor`, `npx expo config --type public`, `npx expo install --check`, `git diff --check`, secret scan | **ALL PASS** | `0` TS errors, `21/21` Expo Doctor, valid config, dependencies up to date, `SECRET_SCAN_CLEAN=0` |
| **Controlled Production Integration** | `sendAiChatMessage('Từ 確認 nghĩa là gì?', [], [], 'flash')` *(run on `708d085` with transient in-memory key)* | **PASS (`200`, `1404 ms`)** | Proves production request/JSON schema path works end-to-end with zero SQLite key persistence (`gemini_api_key = null`); does not benchmark answer quality |
| **iOS IPA Build (`b8b2c6c`)** | GitHub Actions `Build iOS IPA (Free Sideload)` Run [`48544143274`](https://github.com/Mincow271104/Daidai/actions/runs/48544143274) | **`completed` / `success` (`7m46s`)** | Artifact `daidai-ipa` (ID `16405587229`, `13,570,995` bytes, `sha256:78744fa7dbe900f0dc28784a2ec1dcee4e9199f6d62e487ba00edcd0f794bdec`, expires `2026-12-24T12:25:40Z`) |
| **Android Preview APK (`b8b2c6c`)** | EAS Build `preview` (`com.daidai.app`, SDK `57.0.0`, v`1.0.0` (`1`)) | **`FINISHED`** | Build ID [`acd7d51b-ace7-424f-8d90-f6bfa3417d00`](https://expo.dev/accounts/mincow/projects/daidai-app/builds/acd7d51b-ace7-424f-8d90-f6bfa3417d00); [APK Download](https://expo.dev/artifacts/eas/E11-UJZvStGD5nAKxmBeVGmDzy4cZKIU3lGXSqt3PfE.apk) (expires `2026-12-24T12:18:35.933Z`) |
| **Physical-Device Verification** | PO execution on iOS IPA (`48544143274`) / Android APK (`acd7d51b-...`) | **`DEFERRED — NOT TESTED`** | Pending PO installation and live chat verification |

---

## 6. Limitations & PO Acceptance Checklist

- **Limitations:** Historical `2026-12-10` smoke-test statuses are point-in-time observations, not continuous uptime guarantees; a single-prompt smoke test does not evaluate pedagogical quality; physical-device UI verification has not yet been performed on `b8b2c6c`.
- **PO Actions:**
  - [ ] Confirm the temporary diagnostic API key used during the `2026-12-10` audit has been revoked in Google AI Studio.
  - [ ] Install the fresh Android APK (`acd7d51b-ace7-424f-8d90-f6bfa3417d00`) and/or iOS IPA (`48544143274`) and test AI Chat (Flash & Reasoning) with a valid BYOK key.
  - [ ] Confirm no raw provider JSON appears if a model returns a transient error, and verify UX-P1 safe-area/contrast items alongside this build.
