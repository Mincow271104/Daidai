# DaiDai 2.0 — Package 1 Test & Verification Report

**Date:** 2026-12-09  
**Code Branch:** `feature/package-1-app-foundation`  
**Latest Code Commit SHA:** `55d3c8c75b16c4664b58c9c01fcdfdcb7536c5e8`  
**EAS Account / Project:** `mincow` / `@mincow/daidai-app` (`d309e291-361a-4d69-9e15-6360e2ee6c76`)

---

## 1. Summary Matrix

| Check | Reported result | Status |
|---|---|---|
| TypeScript (`npx tsc --noEmit`) | Exit 0 (verified on `55d3c8c` state) | PASS |
| Expo Doctor (`npx expo-doctor`) | 21/21 checks passed, Exit 0 | PASS |
| Expo public config (`npx expo config --type public`) | Exit 0 (validated `projectId`, `owner: mincow`, SDK 57 plugins) | PASS |
| Automated unit/integration tests | No test framework in `package.json` | NOT TESTED |
| iOS IPA Cloud Workflow (`build-ios.yml`) | Dispatched on `feature/package-1-app-foundation` (Run `48328727625`) | IN PROGRESS / PENDING ARTIFACT |
| Real iPhone Sideloadly regression | Waiting for owner iPhone test execution | NOT TESTED |
| Final Android APK build (`eas.json` `preview`) | Queued build `796fc3e6` cancelled; deferred until post-iPhone owner approval | BLOCKED |

---

## 2. Executed Commands & Sanitized Logs

```powershell
# EAS initialization & cancellation of queued Android build
npx eas-cli@latest init --account mincow --non-interactive
# √ Created @mincow/daidai-app (ID: d309e291-361a-4d69-9e15-6360e2ee6c76)

npx eas-cli@latest build:cancel 796fc3e6-8e96-4893-ab7e-03c65bdc811c
# √ Build canceled (CANCEL_EXIT=0)

# Static validation
npx tsc --noEmit        # TSC_EXIT=0
npx expo-doctor         # 21/21 checks passed (DOCTOR_EXIT=0)
npx expo config --type public  # CONFIG_EXIT=0

# iOS IPA workflow dispatch
gh workflow run build-ios.yml --ref feature/package-1-app-foundation
# https://github.com/Mincow271104/Daidai/actions/runs/48328727625
```

---

## 3. Real iPhone Regression Checklist (Owner Execution Required)

1. Application startup and initialization (confirm saved field loads before dependent screens render).
2. Navigation between all six tabs (`Conversation`, `AiChat`, `Home`, `Vocab`, `Quests`, `Field`).
3. Conversation creation, message handling, single `turn_count` increment, and Pass 2 persistence after reopening.
4. AI Chat and BYOK configuration (`ApiKeySettingsModal`, Flash/Reasoning response, no `loadSessions` loop).
5. Saving vocabulary and scope-aware duplicate prevention (`domain` vs `communication`, `WordContextModal` active field).
6. Vocab review and FSRS behavior.
7. Quests, custom `quest_time` scheduling, and notification tap navigation (`Quests`, `Vocab`, `Home`).
8. Field custom fields creation/selection in `FieldScreen` & `FieldPickerModal` and persistence.
9. SQLite data persistence after force-closing and restarting the app.
10. Audio recording and microphone permissions (`expo-audio`).
11. App lifecycle: backgrounding, resuming, and cold-start notification tap handling.
