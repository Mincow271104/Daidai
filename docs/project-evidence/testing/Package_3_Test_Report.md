# DaiDai 2.0 — Package 3 Test & Verification Report

**Date:** 2026-12-10  
**Public Academic Baseline:** [FINAL_PROJECT_PROPOSAL_PUBLIC.md](../final-submission/FINAL_PROJECT_PROPOSAL_PUBLIC.md) (§2.3, §3.3, §4, §5, §7)  
**Code Branch:** `feature/package-3-database-learning`  
**Code Commit SHA (Initial):** [`4981cfcfa2fb65ddaf486e2f07e8852b504bfda6`](https://github.com/Mincow271104/Daidai/commit/4981cfcfa2fb65ddaf486e2f07e8852b504bfda6)  
**Code Commit SHA (Review Corrections 1):** [`ff55094d9a0b8ba3d2b9ed440069e77e2cb0d125`](https://github.com/Mincow271104/Daidai/commit/ff55094d9a0b8ba3d2b9ed440069e77e2cb0d125)  
**Code Commit SHA (Final Corrections):** [`e4363ceb0976838d9c8307afd659691ee64cebb8`](https://github.com/Mincow271104/Daidai/commit/e4363ceb0976838d9c8307afd659691ee64cebb8)  
**Code Commit SHA (Acceptance Gap Closure):** [`1d47f2bb0d2ccf0cd7339714414402a6964f1948`](https://github.com/Mincow271104/Daidai/commit/1d47f2bb0d2ccf0cd7339714414402a6964f1948)  
**Code Commit SHA (Evidence Consistency Pass):** [`b6a2847f87672b26b836a83db0dd5ed9b6ed31eb`](https://github.com/Mincow271104/Daidai/commit/b6a2847f87672b26b836a83db0dd5ed9b6ed31eb)

---

## 1. Verification Matrix

| Test ID | Objective | Fixture / Environment | Exact Command | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|---|
| **T-P3-01** | Automated Package 2 security + Package 3 DB v3 migration (exact row counts & sorted PK `deepEqual` across all 14 tables including `app_settings`/`offline_phrases`/`user_topics` seed keys, FK links, `PRAGMA foreign_key_check`, v2->v3, rollback), strict 4-tuple identity, conservative offline quiz (`buildOfflineReviewSessionQuests`), real `repository.ts` `phrase_role`, and mocked Gemini boundary validators (`suggestTerms`, `generateQuests` S2T/code-switching + `items: null` / `wrong: null` / out-of-range fallback, Flash/Reasoning Chat) | Windows 11, Node v26.13.1 (`node:test` + real in-memory `node:sqlite` `DatabaseSync` + mocked Gemini `fetch`, commit `b6a2847`) | `npm test` | All Package 2 (8/8) and Package 3 (7/7) suites pass cleanly with zero `DB mock not expected` warnings, exit 0 | Package 2: `ALL_PASSED=8/8`; Package 3: `tests 7, pass 7, fail 0`; `NPM_TEST_EXIT=0` | **PASS** |
| **T-P3-02** | Python FastAPI Local GPU Bearer auth & persistence failure regression | Python 3 + `server/gpu_server.py` (`b6a2847`) | `python tests/test_gpu_auth.py` | 7/7 auth & persistence failure cases pass, exit 0 | `ALL_PASSED=7/7`, `PY_EXIT=0` | **PASS** |
| **T-P3-03** | TypeScript strict typecheck | Windows 11, `daidai-app/` (`b6a2847`) | `npx tsc --noEmit` | Exit 0, zero type errors | `TSC_EXIT=0` | **PASS** |
| **T-P3-04** | Expo SDK 57 dependency & config health | `daidai-app/` (`b6a2847`) | `npx expo-doctor` & `npx expo config --type public` | 21/21 checks pass, exit 0 | `21/21 checks passed` (`DOCTOR_EXIT=0`), `CONFIG_EXIT=0` | **PASS** |
| **T-P3-05** | Secret & `.env` tracking regression scan | `daidai-app/` (`b6a2847`) | `git ls-files .env` & `Select-String -Path "src\**\*.ts","src\**\*.tsx" -Pattern "EXPO_PUBLIC_GEMINI_API_KEY\|\?key="` | `.env` untracked; 0 matches | Empty output for both checks | **PASS** |
| **T-P3-06** | GitHub Actions Ubuntu CI (`test.yml`) with pinned Python deps (`tests/requirements-gpu-auth.txt`) | `ubuntu-latest`, Node 22 + Python 3.12 (`--no-deps -r tests/requirements-gpu-auth.txt`), commit `b6a2847` | Push to `feature/package-3-database-learning` (Run [`48357471289`](https://github.com/Mincow271104/Daidai/actions/runs/48357471289)) | `npm ci`, pinned pip install, `npm test`, `python tests/test_gpu_auth.py`, `tsc --noEmit`, `expo-doctor`, `expo config` succeed | Completed in 43s: `npm test` (`8/8` + `7/7`), `python tests/test_gpu_auth.py` (`ALL_PASSED=7/7`), `status: completed`, `conclusion: success` (`CI_WATCH_EXIT=0`). *(Note: prior Run `48353827190` did not run Python tests.)* | **PASS** |
| **T-P3-07** | Physical iPhone/Android runtime verification of Package 3 UI & Expo SQLite | Physical mobile build | Deferred under owner build policy (post-Package 5 + polish) | Runtime UI + Expo SQLite verified on device | Not executed (no IPA/APK built per owner policy) | **NOT TESTED** |
| **T-P3-08** | Dependency vulnerability audit (`npm audit` & `npm audit --json`) | `daidai-app/` (`e4363ce`, `package-lock.json` unchanged on `b6a2847`) | `npm audit` & `npm audit --json` | Zero critical/high vulnerabilities; residual moderate issues documented with exact exit code | Both commands exited `1` (`AUDIT_TEXT_EXIT=1`, `AUDIT_JSON_EXIT=1`): 5 moderate (`minimatch` via `@expo/fingerprint`/`expo@~57.0.34`, `uuid` via dev-only `@expo/ngrok`), 0 high, 0 critical. See [Package_3_Dependency_Audit.md](./Package_3_Dependency_Audit.md) | **PASS (WITH RESIDUAL MODERATE RISK; EXIT 1)** |

> **Test Environment Scope Distinction:**
> - **Node real SQLite & repository integration (`T-P3-01`):** Executes real SQLite statements via `node:sqlite` (`DatabaseSync` `:memory:`) and real `src/database/repository.ts` / `migrations.ts` / `dueQueries.ts` logic. It is **not** equivalent to `expo-sqlite` on physical iOS/Android hardware.
> - **Mocked Gemini boundary tests (`T-P3-01`):** Uses `setGeminiFetchOverrideForTest` with synthetic JSON payloads to test `translateInstantFirstPass`, `suggestTerms`, `generateQuests` (including `items: null`, `wrong: null`, and out-of-range fallback), and Flash/Reasoning `sendAiChatMessage` validation and code-switch preservation without calling live Gemini servers.
> - **Ubuntu CI (`T-P3-06`):** Executes the full automated suite and Expo static checks on `ubuntu-latest` Node 22.
> - **Physical-device runtime (`T-P3-07`):** Remains `NOT TESTED` under the owner-approved deferred build policy.
