# DaiDai 2.0 — Package 2 Implementation Report: AI Infrastructure & Security

**Public Academic Baseline:** [FINAL_PROJECT_PROPOSAL_PUBLIC.md](../final-submission/FINAL_PROJECT_PROPOSAL_PUBLIC.md) (§2.1, §2.2, §3.5, §7 Risk 1)  
**Proposal Traceability:** [Proposal_Traceability.md](../final-submission/Proposal_Traceability.md)  
**Code Branch:** `feature/package-2-ai-security` (branched from `feature/package-1-app-foundation` @ `0362adc81f8895ffbf9e2cbbc38215ed2095c251`)  
**Code Commit SHA:** [`57601e0929d07f1a76d8370fc7d319689e040bb8`](https://github.com/Mincow271104/Daidai/commit/57601e0929d07f1a76d8370fc7d319689e040bb8)  
**Review Status:** `IMPLEMENTED & SECURITY-VERIFIED — AWAITING OWNER DEVICE VERIFICATION`

---

## 1. Change Record (Problem, Approach, Files, Outcome, Risks)

### A. SecureStore BYOK Key Storage & Safe Legacy Migration (`src/services/secureKeys.ts`)
- **Problem Addressed:** Gemini API keys were previously stored as a comma-separated plaintext string (`gemini_keys`) in SQLite `app_settings` and supplemented by `process.env.EXPO_PUBLIC_GEMINI_API_KEY`.
- **Technical Approach & Rationale:** Installed SDK 57-compatible `expo-secure-store`, created `src/services/secureKeys.ts` storing an ordered metadata index (`daidai_gemini_key_index`) and each key in its own SecureStore slot (`daidai_gemini_key_<id>`). Every write is verified by immediate readback. `loadAndMigrateGeminiKeys()` migrates legacy SQLite keys (`getLegacySqlApiKeys`) into SecureStore and calls `clearLegacySqlApiKeys()` **only** after full readback verification succeeds; on failure, legacy SQLite keys remain preserved as a migration source and plaintext fallback is disabled (`keys: []`, error surfaced via `getLastSecureStoreError()`). No SQLite schema changes were made.
- **Files Changed:** `package.json`, `package-lock.json`, `app.json`, `App.tsx`, `src/services/secureKeys.ts`, `src/database/repository.ts`, `src/components/ApiKeySettingsModal.tsx`.

### B. Gemini API Transport (`x-goog-api-key`) & BYOK Onboarding (`src/services/geminiTransport.ts`, `src/services/api.ts`)
- **Problem Addressed:** `testGeminiApiKey` and `callGemini` sent API keys in URL query strings (`?key=...`), and `getGeminiKeys()` fell back to `EXPO_PUBLIC_GEMINI_API_KEY`.
- **Technical Approach & Rationale:** Verified against official Gemini API documentation (`x-goog-api-key` header). Removed `EXPO_PUBLIC_GEMINI_API_KEY` completely, moved `testGeminiApiKey` and `executeGeminiJsonPost` to send `x-goog-api-key` in HTTP headers, never logged credential headers, and updated 429/BYOK onboarding guidance in `api.ts` and `ApiKeySettingsModal.tsx`.

### C. Git Secret & `.env` Configuration Audit
- **Findings (Sanitized):**
  - `.env` was tracked in Git (`HEAD` contained empty values, but `git log --all -p -- .env` showed 5 historical lines with non-empty `EXPO_PUBLIC_GEMINI_API_KEY=` values).
  - `git log --all -S "AIzaSy"` matched only short placeholder strings in `ApiKeySettingsModal.tsx` (0 real-length `AIzaSy...` keys in source code).
- **Resolution:** Untracked `.env` (`git rm --cached .env`), added `.env` and `server/gpu_auth_config.json` to `.gitignore`, and created `.env.example`. Deleting/untracking `.env` does **not** remove historical Git commits; the owner should rotate/revoke any old keys previously committed to `.env` in Google AI Studio.

### D. Local GPU Server Bearer Authentication (`server/gpu_server.py`, `src/services/api.ts`, `src/components/ApiKeySettingsModal.tsx`)
- **Problem Addressed:** `server/gpu_server.py` had no authentication on `/health` or `/transcribe`, exposing LAN and Cloudflare Tunnel endpoints (`--public`).
- **Technical Approach & Rationale:** Added persistent server-side Bearer token management (`DAIDAI_GPU_TOKEN` env var or auto-generated `server/gpu_auth_config.json` via `secrets.token_urlsafe(32)`, never printed to stdout). Added `is_direct_localhost_request()` + `verify_bearer_auth()` using `secrets.compare_digest()`. Direct localhost (`127.0.0.1` / `::1` with no forwarding headers `X-Forwarded-For` / `CF-Connecting-IP` / `X-Real-IP` and loopback `Host`) retains no-auth local dev mode (unless `DAIDAI_REQUIRE_AUTH=1`); all LAN and Cloudflare Tunnel requests require `Authorization: Bearer <token>`. Mobile client stores optional Local GPU Bearer token in SecureStore and sends it in `pingServer` and `FileSystem.uploadAsync`.

### E. AI Retry & HTTP Instrumentation + Taiwan Mandarin Guardrails
- **Retry & Instrumentation (`src/services/geminiTransport.ts`, `src/services/api.ts`, `src/services/quotaTracker.ts`):** Centralized HTTP attempts in `executeGeminiJsonPost()` so nested retries (e.g., stripping unsupported `thinkingConfig` on HTTP 400) are counted as real HTTP attempts, pre-connection network failures do not increment quota counters, `MODEL_POOL` is cloned rather than mutated in-place, and `quotaTracker.ts` limits are documented as advisory local estimates.
- **Taiwan Guardrails (`src/services/guardrails.ts`, `src/services/api.ts`):** Strengthened `SYSTEM_INSTRUCTION` to preserve Taiwanese English code-switching (`LINE`, `Slack`, `API`, etc.) and epistemic humility, and added `validateTaiwanOutput()` to flag Simplified characters or missing Pinyin without fabricating Pinyin.

---

## 2. Limitations & Deferred Items
- Physical iPhone/Android runtime verification of Package 2 code (`expo-secure-store`, `x-goog-api-key`, Local GPU Bearer auth) remains **NOT TESTED** until owner device testing.
- Historical Git `.env` key exposure requires owner key rotation in Google AI Studio (history was intentionally not rewritten).
- Package 3 (`PRAGMA user_version` migrations, `phrase_role`, FSRS, Jest test suite), Package 4, Package 5, global UX polish, and final Android APK build remain deferred.
