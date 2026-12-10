# DaiDai 2.0 — Package 4 Test & Verification Report

**Date:** 2026-12-10  
**Public Academic Baseline:** [FINAL_PROJECT_PROPOSAL_PUBLIC.md](../final-submission/FINAL_PROJECT_PROPOSAL_PUBLIC.md) (§2.2, §3.4, §3.5, §4, §7)  
**Code Branch:** `feature/package-4-speech-conversation`  
**Code Commit SHA:** [`ee85b329e0ddd40980cea511b68bc413bf8d6b4a`](https://github.com/Mincow271104/Daidai/commit/ee85b329e0ddd40980cea511b68bc413bf8d6b4a)

---

## 1. Verification Matrix

| Test ID | Objective | Test Environment / Fixture | Exact Command / Case | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|---|
| **T-P4-01** | Automated Node suite: Package 2 Security + Package 3 DB/Learning + Package 4 (WP-04 recorder lifecycle, transient vs persistent audio cleanup, GPU parallel probe/30s negative cache, WP-07 2-turn/5-min context window, register prompt/cache isolation, `eval/taiwan_cases.json`, roleplay validation/summary/dedup) | Windows 11, Node v26.13.1 (`node:test` + `node:sqlite` `DatabaseSync` + mocked Gemini `fetch`, commit `ee85b32`) | `npm test` | All Package 2 (8/8), Package 3 (7/7), and Package 4 (4/4) suites pass, exit 0 | Package 2: `8/8`; Package 3: `7/7`; Package 4: `4/4`; `NPM_TEST_EXIT=0` | **PASS** |
| **T-P4-02** | Python FastAPI Local GPU Bearer auth & persistence failure regression | Python 3 + `server/gpu_server.py` (`ee85b32`) | `python tests/test_gpu_auth.py` | 7/7 auth & persistence failure cases pass, exit 0 | `ALL_PASSED=7/7`, `PY_AUTH_EXIT=0` | **PASS** |
| **T-P4-03** | Python FastAPI non-blocking inference (`/health` <100 ms during slow `/transcribe`), `asyncio.Lock` serialization, temp-file cleanup, safe `FIELD_PROMPTS` | Python 3 + `httpx.AsyncClient(ASGITransport)` + mocked `FakeSlowWhisperModel` (`ee85b32`) | `python tests/test_gpu_server_concurrency.py` | 4/4 concurrency/responsiveness cases pass, `/health` <100 ms, exit 0 | `ALL_PASSED=4/4` (`/health` responded in `3.20 ms` locally), `PY_CONC_EXIT=0` | **PASS** |
| **T-P4-04** | TypeScript strict typecheck | Windows 11, `daidai-app/` (`ee85b32`) | `npx tsc --noEmit` | Exit 0, zero type errors | `TSC_EXIT=0` | **PASS** |
| **T-P4-05** | Expo SDK 57 dependency & config health | `daidai-app/` (`ee85b32`) | `npx expo-doctor` & `npx expo config --type public` | 21/21 checks pass, exit 0 | `21/21 checks passed` (`DOCTOR_EXIT=0`), `CONFIG_EXIT=0` | **PASS** |
| **T-P4-06** | GitHub Actions Ubuntu CI (`test.yml`) running Node + both Python suites + Expo checks | `ubuntu-latest`, Node 22 + Python 3.12 (`--no-deps -r tests/requirements-gpu-auth.txt`), commit `ee85b32` | Push to `feature/package-4-speech-conversation` (Run [`48481291856`](https://github.com/Mincow271104/Daidai/actions/runs/48481291856)) | All 11 steps (`npm ci`, minimal pip, `npm test`, `test_gpu_auth.py`, `test_gpu_server_concurrency.py`, `tsc`, `expo-doctor`, `expo config`) succeed | Completed in 44s: `status: completed`, `conclusion: success` (`CI_WATCH_EXIT=0`) | **PASS** |
| **T-P4-07** | Physical iOS/Android audio preset benchmark & runtime walkthrough | Physical iPhone / Android hardware | Deferred under owner build policy (post-Package 5 + polish) | Empirical WER/CER, bitrate, file size, latency & UI walkthrough recorded | Not executed (`build-ios.yml` and EAS APK not triggered per owner policy) | **DEFERRED — NOT TESTED** |

> **Test Environment Scope Distinction:**
> - **Pure Unit & Lifecycle Helpers (`T-P4-01`):** `recorderLifecycle.ts`, `gpuDiscovery.ts`, `conversationContext.ts`, and `dialogueSummary.ts` execute deterministically in Node without native device hardware.
> - **Mocked Native / API Boundary Tests (`T-P4-01`):** `translateInstantFirstPass()` and `probeLocalGpuCandidates()` run against mocked `fetch` / `expo-file-system` boundaries; they verify prompt construction, cache-key isolation, and probe/negative-cache logic without calling live Gemini or physical microphones.
> - **Python ASGI Tests (`T-P4-02`, `T-P4-03`):** Exercise the real FastAPI `gpu_server.app` routes and `asyncio.Lock` / `asyncio.to_thread` concurrency with a mocked `FakeSlowWhisperModel` (not real CUDA/Whisper weights).
> - **Physical-Device Verification (`T-P4-07`):** Remains **DEFERRED — NOT TESTED**.
