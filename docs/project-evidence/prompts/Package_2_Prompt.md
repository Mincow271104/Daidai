# Package 2 Prompt — Scope Summary

> **Note:** Not a verbatim copy of the original prompt; authoritative prompts are retained in the owner/advisor session. Issued to Gemini Hydrogen 4 on 2026-12-09.

## Initial Package 2 Scope (`57601e0`)
- Branch `feature/package-2-ai-security` from `feature/package-1-app-foundation` (`0362adc81f8895ffbf9e2cbbc38215ed2095c251`).
- Archive owner-confirmed Package 1 iPhone 11/11 functional test results (`T-P1-07`) and deferred UX polish on `docs/daidai-development-evidence`.
- Implement `expo-secure-store` BYOK storage (one entry per key, write + readback verification, clear legacy SQLite only after verified migration, disable plaintext SQLite fallback on failure, no SQLite schema change).
- Switch Gemini API calls to `x-goog-api-key` HTTP header, remove URL `?key=` query strings and `EXPO_PUBLIC_GEMINI_API_KEY` fallback, and update BYOK onboarding.
- Audit Git secrets/config (untrack `.env`, add `.env.example`, report historical `.env` exposure for owner rotation without printing secrets or rewriting history).
- Harden `server/gpu_server.py` with Bearer authentication for LAN and Cloudflare Tunnel traffic (retaining direct localhost no-auth dev mode).
- Audit/fix nested HTTP retry counting (`geminiTransport.ts`), `MODEL_POOL` cloning, and Taiwan Mandarin guardrails (`guardrails.ts`).

## Package 2 Independent Review Corrections (`b9a9b33`)
- Eliminate raw API keys from `src/services/quotaTracker.ts` (`keyRecordsMap` and SQLite `gemini_quota_ledger`) using a one-way SHA-256 fingerprint (`src/utils/keyFingerprint.ts`) with safe legacy ledger migration/scrubbing sequenced after SecureStore migration.
- Fail safely in `server/gpu_server.py` `load_or_create_bearer_token()` if newly generated token persistence to `gpu_auth_config.json` fails.
- Commit reproducible security test files (`tests/package2_security_test.mjs`, `tests/test_gpu_auth.py`), trigger `build-ios.yml` on `feature/package-2-ai-security`, and correct Package 1 & Package 2 evidence records.
- **Exclusions:** No Package 3/4/5 features, no Android APK build, no global UX polish, no merge into `master`.
