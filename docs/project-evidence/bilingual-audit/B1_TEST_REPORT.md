# DaiDai 2.0 — Package B1 Test & Verification Report

- **Code Branch & Commit SHA:** `feature/bilingual-b1-foundation` @ [`44bc782e4cbc5b445f7a73194e3c194d2bae5b9c`](https://github.com/Mincow271104/Daidai/commit/44bc782e4cbc5b445f7a73194e3c194d2bae5b9c)
- **Verification Scope:** Automated unit, integration, TypeScript, Expo configuration, and hygiene checks on Windows verification host. No live Gemini API calls, native builds, or physical-device tests were executed.

---

## 1. Automated & Static Check Results

| Check ID | Exact Command | Result | Scope & Evidence |
|---|---|---|---|
| `T-B1-01` | `node --test tests/bilingual_b1_foundation_test.mjs` | **`7/7` PASS** | Covers `B1.1` resolver (`vi`, `en`, `null`, `ja`, `en-US`, `VI`, `''`, `123`, `{}`), `B1.2` store hydration/persistence/cold-restart/idempotency, `B1.2b` SQLite read/write failure fallback & non-falsification, `B1.3` Option D non-OS-detection + behavioral startup bootstrap isolation (`runAppBootstrap`), `B1.3b` behavioral async post-restore sync + `PostRestoreLocaleResult` propagation + partial-success warning (`formatBackupRestoreAlert`), `B1.3c` F1/F2 concurrent refresh + `forceHydrateLocale` early-start/awaited-completion + data/notif failure isolation + failed-restore no-op, `B1.4` backup export/restore + legacy omission + valid-checksummed invalid `app_language: 'fr'` non-overwrite + tampered-checksum rejection + SecureStore secret exclusion + `user_version = 3` + `vocabulary` preservation |
| `T-B1-02` | `npm run test:sit:01` | **`1/1` PASS** | Startup hydration & notification routing regression |
| `T-B1-03` | `npm run test:sit:06` | **`2/2` PASS** | `SIT-06` & `SIT-06B` backup/restore settings allowlist & streak validation |
| `T-B1-04` | `npm test` | **ALL PASS** | Package 2 (`8/8`), Package 3 (`7/7`), Package 4 (`4/4`), Package 5 (`4/4`), Stage E SIT (`9/9`), UX-P1 (`3/3`), Gemini Fallback (`7/7`), Bilingual B1 (`7/7`) |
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
