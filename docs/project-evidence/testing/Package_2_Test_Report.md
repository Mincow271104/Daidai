# DaiDai 2.0 — Package 2 Test & Security Verification Report

**Date:** 2026-12-09  
**Public Academic Baseline:** [FINAL_PROJECT_PROPOSAL_PUBLIC.md](../final-submission/FINAL_PROJECT_PROPOSAL_PUBLIC.md) (§3.5, §4, §7)  
**Code Branch:** `feature/package-2-ai-security`  
**Code Commit SHA:** [`57601e0929d07f1a76d8370fc7d319689e040bb8`](https://github.com/Mincow271104/Daidai/commit/57601e0929d07f1a76d8370fc7d319689e040bb8)

---

## 1. Verification Matrix

| Test ID | Objective | Preconditions & Environment | Exact Command / Procedure | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|---|
| **T-P2-01** | TypeScript strict compilation after Package 2 changes | Windows 11, Node LTS, `daidai-app/` on `feature/package-2-ai-security` | `npx tsc --noEmit` | Exit 0, zero type errors | `TSC_EXIT=0` | **PASS** |
| **T-P2-02** | Expo SDK 57 & `expo-secure-store` config health | `daidai-app/` after `npx expo install expo-secure-store` | `npx expo-doctor` & `npx expo config --type public` | 21/21 checks pass, exit 0 | `21/21 checks passed` (`DOCTOR_EXIT=0`), `CONFIG_EXIT=0` | **PASS** |
| **T-P2-03** | SecureStore migration, readback verification, failure non-fallback & GPU token storage | Compiled `secureKeys.ts` with in-memory `SecureStorageAdapter` & mocked legacy SQLite source (Node v26.13.1) | Compiled via `tsc --ignoreConfig` to scratch & ran Node assertions (Tests 1–3) | Migration verifies readback & clears SQLite; corrupted readback preserves SQLite & returns `[]`; GPU token verifies readback | All 3 assertions passed (`NODE_SEC_EXIT=0`) | **PASS** |
| **T-P2-04** | Gemini `x-goog-api-key` header, zero URL key exposure, nested retry & pre-connection counting | Compiled `geminiTransport.ts` with mock `fetch` (Node v26.13.1) | Node assertions (Test 4) + `Select-String` scan for `?key=` and `EXPO_PUBLIC_GEMINI_API_KEY` in `src/` | Header contains `x-goog-api-key`, URL omits `?key=`, nested retry counts `2` attempts (`1` retry), pre-conn throw counts `0` attempts | Passed (`NODE_SEC_EXIT=0`); 0 `?key=` or env-key matches in `src/` | **PASS** |
| **T-P2-05** | Taiwan Mandarin guardrails (code-switching & Simplified/missing-Pinyin flags) | Compiled `guardrails.ts` (Node v26.13.1) | Node assertions (Test 5) | Preserves `LINE API`; flags Simplified characters & missing Pinyin | Passed (`NODE_SEC_EXIT=0`) | **PASS** |
| **T-P2-06** | FastAPI Local GPU Bearer auth (localhost dev vs LAN vs Cloudflare Tunnel vs malformed/invalid/valid token) | Python `server/gpu_server.py` + Starlette `Request` test suite | Inline Python test invoking `gpu_server.verify_bearer_auth` across 6 cases | Direct localhost allowed; LAN/Tunnel without token, malformed header, or wrong token → HTTP 401; valid Bearer token → allowed | All 6 cases passed (`PY_AUTH_EXIT=0`) | **PASS** |
| **T-P2-07** | Physical device runtime verification (`expo-secure-store` Keychain/Keystore, live Gemini calls, live GPU tunnel) | Physical iPhone/Android build of `feature/package-2-ai-security` | Owner runtime verification on device | Live SecureStore + API calls succeed on hardware | Not yet executed on physical device | **NOT TESTED** |
