# DaiDai 2.0 — Package 1 Verifiable Test & Evaluation Report

**Date:** 2026-12-09  
**Public Academic Baseline:** [FINAL_PROJECT_PROPOSAL_PUBLIC.md](../final-submission/FINAL_PROJECT_PROPOSAL_PUBLIC.md) (§4, §5, §6)  
**Code Branch:** `feature/package-1-app-foundation`  
**Latest Code Commit SHA:** [`0362adc81f8895ffbf9e2cbbc38215ed2095c251`](https://github.com/Mincow271104/Daidai/commit/0362adc81f8895ffbf9e2cbbc38215ed2095c251)  
**EAS Account / Project:** `mincow` / `@mincow/daidai-app` (`d309e291-361a-4d69-9e15-6360e2ee6c76`)

---

## 1. Test Execution Log

| Test ID | Objective | Preconditions & Environment | Exact Command / Procedure | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|---|
| **T-P1-01** | Verify TypeScript strict type safety across Package 1 code | Windows 11, Node LTS, `daidai-app/` (`55d3c8c` app code; unchanged in `0362adc` CI-only commit) | `npx tsc --noEmit` | Exit code 0, zero type errors | `TSC_EXIT=0` (zero errors) | **PASS** |
| **T-P1-02** | Verify Expo SDK 57 dependency & config health | `daidai-app/` after `npx expo install` & `eas init` | `npx expo-doctor` | 21/21 checks pass, exit 0 | `21/21 checks passed. No issues detected!`, `DOCTOR_EXIT=0` | **PASS** |
| **T-P1-03** | Validate resolved public Expo config & EAS linkage | `daidai-app/` with `app.json` + `eas.json` | `npx expo config --type public` | Exit 0; valid `sdkVersion: 57.0.0`, `projectId`, `owner: mincow` | Exit 0; `CONFIG_EXIT=0`, `projectId: d309e291-361a-4d69-9e15-6360e2ee6c76` | **PASS** |
| **T-P1-04a** | Cancel queued Android EAS build per reordered workflow | EAS account `mincow`, build `796fc3e6-8e96-4893-ab7e-03c65bdc811c` (`IN_QUEUE`) | `npx eas-cli@latest build:cancel 796fc3e6-8e96-4893-ab7e-03c65bdc811c` | Queued build cancelled cleanly without altering keystore/project | `√ Build canceled (CANCEL_EXIT=0)` | **PASS** |
| **T-P1-04b** | Final Android APK build (`eas.json` `preview`) | Owner iPhone regression completion & approval | `eas build --platform android --profile preview` | Installable Android `.apk` generated | Intentionally held until post-iPhone owner approval | **DEFERRED** |
| **T-P1-05a** | Previous iOS IPA workflow run reconciliation | Run `48328727625` on `55d3c8c` (`runs-on: macos-14`) | `gh run view 48328727625 --json status,conclusion,jobs` | Inspect why `macos-14` run did not execute | GitHub metadata: `status: completed`, `conclusion: cancelled`, `steps: []`; job annotation: `The configuration 'macos-14-arm64-us-default' is not supported` | **BLOCKED** *(superseded by `T-P1-05b`)* |
| **T-P1-05b** | Generate unsigned iOS IPA on `macos-26` | Commit [`0362adc`](https://github.com/Mincow271104/Daidai/commit/0362adc81f8895ffbf9e2cbbc38215ed2095c251) (`.github/workflows/build-ios.yml`) | `gh workflow run build-ios.yml --ref feature/package-1-app-foundation` (Run [`48330225188`](https://github.com/Mincow271104/Daidai/actions/runs/48330225188)) | `macos-26` runner compiles unsigned `.app`, packages `daidai.ipa`, uploads `daidai-ipa` | Completed in 8m25s (`WATCH_EXIT=0`) on `GitHub Actions 1000000132`, **Xcode 26.6 (`17F113`)**, **Swift 6.3**; `daidai-ipa` artifact ID `16300217097` (`13,389,977` bytes, contains `daidai.ipa`, expires `2026-12-23T15:10:46Z`) | **PASS** |
| **T-P1-06** | Automated unit & SQLite integration tests | Jest/Vitest test suite in `package.json` | Inspect `package.json` scripts | Automated test suite runs | `package.json` has no `test` or `lint` script (planned for Package 3 / `WP-03`) | **NOT TESTED** |
| **T-P1-07** | Real iPhone regression suite (11 runtime scenarios) | Physical iPhone + Sideloadly (`daidai.ipa` from `16300217097`) | Owner installed IPA via Sideloadly and executed Section 2 checklist | All 11 runtime scenarios pass on device | Owner-confirmed: all 11 functional regression scenarios were satisfactory. Minor UX/product polish items were noted and intentionally deferred to a consolidated polish session after Packages 1–5. *(Note: owner-reported physical-device result; iPhone model, iOS version, duration, and screenshots were not recorded.)* | **PASS** *(owner-reported)* |

> **Evidence Integrity Note:** `T-P1-01`–`T-P1-03` and `T-P1-05b` were verified directly by automated CLI/CI outputs; `T-P1-07` reflects owner-reported physical-device functional verification. No screenshots or device specs were fabricated. Final Package 1 acceptance remains pending consolidated polish (after Packages 1–5) and the final Android APK build (`T-P1-04b`).

---

## 2. Owner iPhone Regression Checklist (`T-P1-07` Procedure)

1. App startup & `useFieldStore` hydration before dependent screens render.
2. Navigation across all six tabs (`Conversation`, `AiChat`, `Home`, `Vocab`, `Quests`, `Field`).
3. Conversation creation, single `turn_count` increment, and Pass 2 persistence after reopening.
4. AI Chat BYOK config, Flash/Reasoning response, and session switching (no `loadSessions` loop).
5. Vocabulary saving & scope-aware deduplication (`domain` vs `communication`, `WordContextModal` active field).
6. Vocab review and FSRS behavior.
7. Quests, custom `quest_time` scheduling, and notification tap navigation (`Quests`, `Vocab`, `Home`).
8. Custom field creation/selection in `FieldScreen` / `FieldPickerModal` and persistence.
9. SQLite data persistence across force-close and relaunch.
10. Audio recording and microphone permissions (`expo-audio`).
11. Lifecycle backgrounding, resuming, and cold-start notification launch.
