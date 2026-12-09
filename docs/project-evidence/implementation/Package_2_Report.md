# DaiDai 2.0 — Package 2 Implementation Report: AI Infrastructure & Security

**Public Academic Baseline:** [FINAL_PROJECT_PROPOSAL_PUBLIC.md](../final-submission/FINAL_PROJECT_PROPOSAL_PUBLIC.md) (§2.1, §2.2, §3.5, §7 Risk 1)  
**Proposal Traceability:** [Proposal_Traceability.md](../final-submission/Proposal_Traceability.md)  
**Code Branch:** `feature/package-2-ai-security` (branched from `feature/package-1-app-foundation` @ `0362adc81f8895ffbf9e2cbbc38215ed2095c251`)  
**Code Commits:**
- Initial Package 2 implementation: [`57601e0929d07f1a76d8370fc7d319689e040bb8`](https://github.com/Mincow271104/Daidai/commit/57601e0929d07f1a76d8370fc7d319689e040bb8)
- Independent review security corrections: [`b9a9b331e27a8d05bb35de19ca3f6b2a550a9c69`](https://github.com/Mincow271104/Daidai/commit/b9a9b331e27a8d05bb35de19ca3f6b2a550a9c69)

**Review Status:** `REVIEW CORRECTIONS IMPLEMENTED & TESTED — AWAITING OWNER DEVICE VERIFICATION`

---

## 1. Change Record (Problem, Approach, Files, Outcome, Risks)

### A. SecureStore BYOK Key Storage & Safe Legacy Migration (`src/services/secureKeys.ts`)
- **Problem Addressed:** Gemini API keys were stored as comma-separated plaintext (`gemini_keys`) in SQLite `app_settings` and supplemented by `process.env.EXPO_PUBLIC_GEMINI_API_KEY`.
- **Technical Approach & Rationale:** Installed SDK 57-compatible `expo-secure-store`. `src/services/secureKeys.ts` stores an ordered metadata index (`daidai_gemini_key_index`) and each key separately (`daidai_gemini_key_<id>`), verifying every write via immediate readback. `loadAndMigrateGeminiKeys()` migrates legacy SQLite keys (`getLegacySqlApiKeys`) and calls `clearLegacySqlApiKeys()` **only** after readback verification succeeds. If migration fails, legacy SQLite data is preserved untouched, plaintext SQLite fallback is disabled, any **previously verified** SecureStore keys (`existingSecure`) are retained, and if none exist, `keys` is `[]` with the error surfaced via `getLastSecureStoreError()`. No SQLite schema changes were made.
- **Files Changed:** `package.json`, `package-lock.json`, `app.json`, `App.tsx`, `src/services/secureKeys.ts`, `src/database/repository.ts`, `src/components/ApiKeySettingsModal.tsx`.

### B. SHA-256 Fingerprinted Quota Ledger (`src/utils/keyFingerprint.ts`, `src/services/quotaTracker.ts`)
- **Problem Addressed (Review Finding):** `quotaTracker.ts` previously keyed `keyRecordsMap` and SQLite `app_settings` (`gemini_quota_ledger`) by raw Gemini API keys.
- **Technical Approach & Rationale:** Added a synchronous FIPS 180-4 SHA-256 helper (`src/utils/keyFingerprint.ts`, verified bit-for-bit against Node `crypto.createHash('sha256')`) producing `sha256:<64-hex>` fingerprints. `quotaTracker.ts` now keys `keyRecordsMap` and persisted `version: 2` ledger JSON strictly by SHA-256 fingerprint. Removed eager module-load DB reads and sequenced `initializeQuotaLedger(res.keys)` inside `ensureGeminiKeysInitialized()` after `loadAndMigrateGeminiKeys()` so legacy raw-key ledger entries matching verified SecureStore keys migrate to fingerprints, unmapped entries are scrubbed, and write failures scrub SQLite (`deleteRaw()`) rather than leaving raw keys behind.

### C. Gemini API Transport (`x-goog-api-key`), Retry Instrumentation & Taiwan Guardrails
- **Transport (`src/services/geminiTransport.ts`, `src/services/api.ts`):** Removed `EXPO_PUBLIC_GEMINI_API_KEY` fallback, moved `testGeminiApiKey` and `executeGeminiJsonPost` to `x-goog-api-key` HTTP headers (zero `?key=` query strings, zero logged credentials), updated 429/BYOK onboarding guidance, cloned `[...MODEL_POOL]` instead of mutating it, counted nested `thinkingConfig` retries as real HTTP attempts, and excluded pre-connection throws from quota increments.
- **Guardrails (`src/services/guardrails.ts`, `src/services/api.ts`):** Strengthened `SYSTEM_INSTRUCTION` for Taiwanese Traditional Chinese, English code-switching (`LINE`, `Slack`, `API`, etc.), and epistemic humility; added `validateTaiwanOutput()` soft warnings without fabricating Pinyin.

### D. Git Secret Audit & Local GPU Fail-Safe Authentication (`server/gpu_server.py`)
- **Secret Audit:** Untracked `.env` (`git rm --cached .env`), added `.env` and `server/gpu_auth_config.json` to `.gitignore`, and created `.env.example`. `git log --all -p -- .env` showed 5 historical lines with non-empty `EXPO_PUBLIC_GEMINI_API_KEY=`; owner key rotation in Google AI Studio is required (history was not rewritten).
- **Local GPU Auth (`server/gpu_server.py`):** Enforces persistent Bearer authentication (`DAIDAI_GPU_TOKEN` or `server/gpu_auth_config.json`) on LAN and Cloudflare Tunnel traffic (detecting proxy headers `CF-Connecting-IP`, `X-Forwarded-For`, `X-Real-IP`, `Forwarded`, `X-Forwarded-Host` and non-loopback `Host`), while keeping direct localhost no-auth dev mode unless `DAIDAI_REQUIRE_AUTH=1`. Updated `load_or_create_bearer_token()` to **fail safely** (`RuntimeError` with non-secret message) if persisting a newly generated token to `gpu_auth_config.json` fails.

### E. iOS IPA Workflow Dispatch (`build-ios.yml`) & Revised Build Policy
- Triggered `Build iOS IPA (Free Sideload)` on `feature/package-2-ai-security` (`b9a9b33`): Run ID [`48338194124`](https://github.com/Mincow271104/Daidai/actions/runs/48338194124).
- **GitHub Hosted Runner Incident:** GitHub reported a hosted `macos-26` (ARM64) runner acquisition failure (*"The job was not acquired by Runner of type hosted even after multiple attempts"*, *"Internal server error"*, *"Due to capacity constraints, jobs targeting macOS arm64 runners may experience longer queue times"*). No Xcode compilation steps ran, and no IPA artifact was produced — this was a GitHub infrastructure failure, not an application build failure.
- **Owner-Approved Build Policy:** Until Packages 1–5 and one consolidated UX polish session are completed, iOS IPA (`build-ios.yml`) and Android EAS APK builds are intentionally deferred; automated verification runs on `ubuntu-latest` (`test.yml`).

---

## 2. Limitations & Deferred Items
- Physical device runtime verification (`T-P2-07`) of Package 2 (`expo-secure-store`, `x-goog-api-key`, SHA-256 quota ledger on-device, live GPU Bearer auth) remains **NOT TESTED**.
- Historical `.env` commits in Git history remain visible until rotated/revoked in Google AI Studio by the owner.
- Packages 3–5, final Android APK build, global UX polish, and `master` merge remain deferred.
