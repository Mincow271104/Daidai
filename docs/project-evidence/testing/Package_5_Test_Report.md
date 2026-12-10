# DaiDai 2.0 — Package 5 Test & Verification Report

**Code Branch:** `feature/package-5-analytics-backup-evaluation`  
**Code Commit SHA:** [`5f88386723f0d8c75bd736e2d99687e9b0c5af93`](https://github.com/Mincow271104/Daidai/commit/5f88386723f0d8c75bd736e2d99687e9b0c5af93)  
**Ubuntu CI Run:** [`48483744110`](https://github.com/Mincow271104/Daidai/actions/runs/48483744110) (`completed`, `success`, 50s)  
**Owner-Approved Build Policy:** Native iOS IPA (`build-ios.yml`) and Android EAS APK builds remain deferred until Packages 1–5 and consolidated UX polish complete.

---

## 1. Automated Verification Summary

| Test ID | Scope & Objective | Command / Procedure | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|
| `T-P5-01` | Analytics & Weakest-Topic Threshold | `npm test` (`tests/package5_analytics_backup_eval_test.mjs`) | Totals, `dueCount`/`notDueCount` parity, 7d/30d local windows, empty DB, missed words vs `fsrsLapses`, and `< 3` threshold verified | 1/1 subtest passed (`16.2 ms`) | **PASS** |
| `T-P5-02` | Relevance-Matched Feedback Ranking | `npm test` (`tests/package5_analytics_backup_eval_test.mjs`) | Keyword + CJK bigram ranking, `field_key` priority/exclusion, and `[]` on zero overlap | 1/1 subtest passed (`1.5 ms`) | **PASS** |
| `T-P5-03` | Backup Export, SHA-256 Tamper Rejection & Transactional Restore | `npm test` (`tests/package5_analytics_backup_eval_test.mjs`) | Secret/cache/`audio_uri` exclusion, SHA-256 tamper rejection, fresh round-trip, idempotent re-import (`0` new inserts), 4-tuple dedup + FSRS preservation + FK integrity | 1/1 subtest passed (`29.9 ms`) | **PASS** |
| `T-P5-04` | Pronunciation History, Diagnostics Privacy & AI Eval Dry-Run | `npm test` (`tests/package5_analytics_backup_eval_test.mjs`) | Pronunciation attempt persistence/trend, bounded 50-entry privacy-safe diagnostics, and `run-ai-eval.ts --dry-run` validation | 1/1 subtest passed (`78.0 ms`) | **PASS** |
| `T-P5-05` | Full Regression Suite (Packages 2–5 + Python GPU Tests) | `npm test`, `python tests/test_gpu_auth.py`, `python tests/test_gpu_server_concurrency.py` | Package 2 (`8/8`), Package 3 (`7/7`), Package 4 (`4/4`), Package 5 (`4/4`), GPU auth (`7/7`), GPU concurrency (`4/4`) pass | All suites passed with exit code `0` | **PASS** |
| `T-P5-06` | TypeScript, Expo Doctor, Expo Config & Dependency Check | `npx tsc --noEmit`, `npx expo-doctor`, `npx expo config --type public`, `npx expo install --check`, `npm audit` | Zero TS errors, `21/21` Expo Doctor, valid public config, SDK 57 deps up to date | `TSC_EXIT=0`, `DOCTOR_EXIT=0` (`21/21`), `CONFIG_EXIT=0`, `INSTALL_CHECK_EXIT=0`; `npm audit` exit `1` (5 pre-existing moderate transitive advisories) | **PASS** *(pre-existing moderate audit advisories)* |
| `T-P5-07` | Ubuntu GitHub Actions CI | Push to `feature/package-5-analytics-backup-evaluation` | Automated workflow runs Node tests, both Python suites, `tsc`, `expo-doctor`, `expo config` | Run [`48483744110`](https://github.com/Mincow271104/Daidai/actions/runs/48483744110) `completed` / `success` | **PASS** |
| `T-P5-08` | Live Gemini AI Evaluation (`--live`) | `run-ai-eval.ts --live` with authorized `GEMINI_API_KEY` | Live accuracy/guardrail metrics across `taiwan_cases.json` | Not executed (`LIVE EVALUATION NOT RUN — DEDICATED KEY / OWNER AUTHORIZATION NOT AVAILABLE`) | **NOT RUN** |
| `T-P5-09` | Physical Device UI Walkthrough (Analytics, Backup Share/Pick, Pronunciation History, Diagnostics) | Manual physical iOS/Android verification after consolidated polish | End-to-end UI, share sheet, file picker, and microphone verification on hardware | Deferred per owner-approved post-Package 5 build/test policy | **DEFERRED — NOT TESTED** |

---

## 2. Exact Verification Outputs (`5f88386`)

- `npx tsc --noEmit` -> `TSC_EXIT=0`
- `npm test` -> `NPM_TEST_EXIT=0`:
  - Package 2 Security Suite: `ALL_PASSED=8/8`
  - Package 3 Database, FSRS, Offline Quiz & AI Validation Suite: `7/7` passed
  - Package 4 Speech Reliability & Context-Aware Conversation Suite: `4/4` passed
  - Package 5 Analytics, Backup, Pronunciation History & AI Eval Suite: `4/4` passed
- `python tests/test_gpu_auth.py` -> `ALL_PASSED=7/7`, `PY_AUTH_EXIT=0`
- `python tests/test_gpu_server_concurrency.py` -> `ALL_PASSED=4/4`, `PY_CONC_EXIT=0`
- `npx expo-doctor` -> `21/21 checks passed. No issues detected!`, `DOCTOR_EXIT=0`
- `npx expo config --type public` -> `CONFIG_EXIT=0`
- `npx expo install --check` -> `Dependencies are up to date`, `INSTALL_CHECK_EXIT=0`
- `npm audit` -> `5 moderate severity vulnerabilities` (`minimatch`, `uuid`), `AUDIT_EXIT=1` (unchanged from Package 3–4 baseline)
