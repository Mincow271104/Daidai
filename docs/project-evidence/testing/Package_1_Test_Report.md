# DaiDai 2.0 — Package 1 Verifiable Test & Evaluation Report

**Date:** 2026-12-09  
**Academic Baseline:** `FINAL_PROJECT_PROPOSAL.md` (§4, §5, §6)  
**Code Branch:** `feature/package-1-app-foundation`  
**Latest Code Commit SHA:** `55d3c8c75b16c4664b58c9c01fcdfdcb7536c5e8`  
**EAS Account / Project:** `mincow` / `@mincow/daidai-app` (`d309e291-361a-4d69-9e15-6360e2ee6c76`)

---

## 1. Test Execution Log

| Test ID | Objective | Preconditions & Environment | Exact Command / Procedure | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|---|
| **T-P1-01** | Verify TypeScript strict type safety across all Package 1 edits | Windows 11, Node LTS, `daidai-app/` on `feature/package-1-app-foundation` (`55d3c8c` state) | `npx tsc --noEmit` | Exit code 0, zero type errors | `TSC_EXIT=0` (zero errors) | **PASS** |
| **T-P1-02** | Verify Expo SDK 57 dependency & config health | `daidai-app/` after `npx expo install` & `eas init` | `npx expo-doctor` | 21/21 checks pass, exit 0 | `21/21 checks passed. No issues detected!`, `DOCTOR_EXIT=0` | **PASS** |
| **T-P1-03** | Validate resolved public Expo config & EAS linkage | `daidai-app/` with `app.json` + `eas.json` | `npx expo config --type public` | Exit 0; valid `sdkVersion: 57.0.0`, `projectId`, `owner: mincow`, light UI style | Exit 0; `CONFIG_EXIT=0`, `projectId: d309e291-361a-4d69-9e15-6360e2ee6c76` | **PASS** |
| **T-P1-04** | Handle queued Android EAS build per reordered plan | EAS account `mincow`, build `796fc3e6-8e96-4893-ab7e-03c65bdc811c` | `npx eas-cli@latest build:view 796fc3e6... --json` then `eas build:cancel 796fc3e6...` | Confirm `IN_QUEUE`, cancel without touching keystore/project, defer final APK | `status: "IN_QUEUE"`, `√ Build canceled (CANCEL_EXIT=0)`. Final APK build not restarted. | **BLOCKED** *(intentionally deferred)* |
| **T-P1-05** | Generate unsigned iOS IPA via GitHub Actions for Sideloadly | GitHub CLI `Mincow271104`, branch `feature/package-1-app-foundation` (`55d3c8c`) | `gh workflow run build-ios.yml --ref feature/package-1-app-foundation` (`48328727625`) | macOS runner compiles `daidai.ipa` artifact | Failed in 1s: `The configuration 'macos-14-arm64-us-default' is not supported` | **BLOCKED** |
| **T-P1-06** | Automated unit & SQLite integration tests | Jest/Vitest test suite in `package.json` | Inspect `package.json` scripts | Automated test suite runs | `package.json` has no `test` or `lint` script (planned for Package 3 / `WP-03`) | **NOT TESTED** |
| **T-P1-07** | Real iPhone regression suite (11 runtime scenarios) | Physical iPhone + Sideloadly `.ipa` | Owner installs IPA & executes Section 2 checklist | All 11 runtime scenarios pass on device | Waiting on `T-P1-05` unblock & owner execution | **NOT TESTED** |

> **Evidence Integrity Note:** Static TypeScript compilation (`T-P1-01`) verifies type contracts only and does not prove runtime SQLite, UI, or notification behavior. No physical-device testing has been performed yet.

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
