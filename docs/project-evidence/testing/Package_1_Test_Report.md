# DaiDai 2.0 — Package 1 Test & Verification Report

**Date:** 2026-12-09  
**Code Branch:** `feature/package-1-app-foundation`  
**Code Commit SHA:** `3f17d47863966525941994e2098b9271938dffb8`

---

## 1. Summary Matrix

| Check | Reported result | Status |
|---|---|---|
| TypeScript (`npx tsc --noEmit`) | Exit 0 | Passed |
| Expo Doctor (`npx expo-doctor`) | 21/21 checks passed (Exit 0) | Passed |
| Expo public config (`npx expo config --type public`) | Exit 0 | Passed |
| Android APK build (`eas build --platform android --profile preview --non-interactive`) | EAS Project ID missing (`EAS_BUILD_EXIT=1`) | Blocked |
| Physical-device regression | Not executed | Pending |
| iOS physical build | Not executed | Pending |

---

## 2. Executed Commands & Sanitized Logs

### TypeScript & Expo Doctor
```powershell
npx tsc --noEmit
# TSC_EXIT=0

npx expo-doctor
# Running 21 checks on your project...
# 21/21 checks passed. No issues detected!
# DOCTOR_EXIT=0
```

### Expo Public Config
```powershell
npx expo config --type public
# Exited with code 0; validated SDK 57.0.0, userInterfaceStyle: "light",
# plugins: expo-notifications, expo-splash-screen, expo-sqlite, expo-audio, expo-font, expo-asset
```

### EAS Android Preview Build Check
```powershell
npx eas-cli@latest whoami
# mincow (Owner) / mincows-team (Owner), EAS_EXIT=0

npx eas-cli@latest build --platform android --profile preview --non-interactive
# EAS project not configured. This command cannot configure it in non-interactive mode.
# To link an existing project: eas init --id <project-id> --non-interactive
# To create a new project: eas init --account <account-name> --non-interactive
# Error: build command failed.
# EAS_BUILD_EXIT=1
```

### Lint / Unit Tests
- `package.json` currently has no `lint` or `test` scripts configured (automated test framework is scheduled for Package 3).

---

## 3. Pending Manual Device Regression Checklist

1. App startup hydration of saved `field` from `useFieldStore` before dependent screens render.
2. Switching between built-in fields and user-created custom fields in `FieldPickerModal`.
3. Conversation session `turn_count` increments by exactly `1` per inserted message.
4. Background Pass 2 (`chunks`, `terms`, `natural_note`) persists across leaving and reopening a conversation.
5. AI Chat vocabulary saving deduplicates via `termExists`, sets `scope: 'communication'`, and preserves available `vi`/metadata.
6. `WordContextModal` in AI Chat uses the active field from `useFieldStore`.
7. AI Chat session switching does not trigger repeated `loadSessions` loops.
8. Notification tap navigation works for foreground, background, and cold-start launches without duplicate navigation.
9. Changing `quest_time` updates the scheduled evening quest notification time.
10. Android `.apk` installation and startup on physical device after `eas init`.
