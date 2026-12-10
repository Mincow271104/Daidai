# DaiDai 2.0 — Package B1 Test & Verification Report

- **Code Branch & Commit SHA:** `feature/bilingual-b1-foundation` @ [`7cf45c712c3ef3e9fece41f033b3865c596bb2ac`](https://github.com/Mincow271104/Daidai/commit/7cf45c712c3ef3e9fece41f033b3865c596bb2ac)
- **Verification Scope:** Automated unit, integration, TypeScript, Expo configuration, and hygiene checks on Windows verification host. No live Gemini API calls, native builds, or physical-device tests were executed.

---

## 1. Automated & Static Check Results

| Check ID | Exact Command | Result | Scope & Evidence |
|---|---|---|---|
| `T-B1-01` | `node --test tests/bilingual_b1_foundation_test.mjs` | **`6/6` PASS** | Covers `B1.1` resolver (`vi`, `en`, `null`, `ja`, `en-US`, `VI`, `''`, `123`, `{}`), `B1.2` store hydration/persistence/cold-restart/idempotency, `B1.2b` SQLite read/write failure fallback & non-falsification, `B1.3` Option D non-OS-detection + behavioral startup bootstrap isolation (`runAppBootstrap` across Gemini/Field/Notification failures, deferred `hydrateLocale`, locale read failure, and `initDatabase()` crash via `markDbInitFailure`), `B1.3b` behavioral async post-restore sync (`runBackupRestoreWithSync` + `runQuestPostRestoreSync` deferred ordering, post-restore locale failure warning, cancelled restore), `B1.4` backup export/restore + legacy omission + **valid-checksummed invalid `app_language: 'fr'`** non-overwrite + tampered-checksum rejection + SecureStore secret exclusion + `user_version = 3` + `vocabulary` preservation |
| `T-B1-02` | `npm run test:sit:01` | **`1/1` PASS** | Startup hydration & notification routing regression |
| `T-B1-03` | `npm run test:sit:06` | **`2/2` PASS** | `SIT-06` & `SIT-06B` backup/restore settings allowlist & streak validation |
| `T-B1-04` | `npm test` | **ALL PASS** | Package 2 (`8/8`), Package 3 (`7/7`), Package 4 (`4/4`), Package 5 (`4/4`), Stage E SIT (`9/9`), UX-P1 (`3/3`), Gemini Fallback (`7/7`), Bilingual B1 (`6/6`) |
| `T-B1-05` | `npx tsc --noEmit` | **PASS (`0` errors)** | Full TypeScript strict typecheck |
| `T-B1-06` | `npx expo-doctor` | **`21/21` PASS** | Expo SDK 57 dependency & manifest health |
| `T-B1-07` | `npx expo config --type public` | **PASS (exit `0`)** | Public Expo config valid |
| `T-B1-08` | `npx expo install --check` | **PASS** | `Dependencies are up to date` |
| `T-B1-09` | `git diff --check` + secret scan (`Select-String`) | **PASS** | Clean whitespace; `SECRET_SCAN_CLEAN=0` |

---

## 2. Deferred / Not-Executed Checks

- **UI Language Toggle & Translated Screens (`B2`):** Not implemented in B1; deferred to B2/B4.
- **AI Prompt & Cache Localization (`B3`):** Not implemented in B1; deferred to B3/B4.
- **Native Builds & Physical-Device Testing (`B4`):** Deferred per B1 scope (`DEFERRED — NOT TESTED`).
- **Live Gemini API Calls:** Explicitly prohibited in B1 (`NOT RUN`).
