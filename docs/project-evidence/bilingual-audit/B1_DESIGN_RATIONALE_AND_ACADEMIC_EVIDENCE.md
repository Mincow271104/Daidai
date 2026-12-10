# DaiDai 2.0 — Package B1 Design Rationale & Academic Evidence

- **Code Reference:** `feature/bilingual-b1-foundation` @ [`44bc782e4cbc5b445f7a73194e3c194d2bae5b9c`](https://github.com/Mincow271104/Daidai/commit/44bc782e4cbc5b445f7a73194e3c194d2bae5b9c)

---

## 1. Problem Statement & Option D Rationale

DaiDai 2.0 teaches Taiwanese Mandarin (`zh-TW`) while its interface and AI explanations were originally authored solely in Vietnamese (`vi`). Supporting English (`en`) requires separating **App Language** (`vi | en`) from **Learning Language** (`zh-TW`) without mutating persisted user learning data.

Earlier preflight analysis showed that inferring "fresh install vs. legacy upgrade" from `PRAGMA user_version`, `app_settings` presence, learning-data row counts, or `SecureStore` keys risks false positives on pre-versioned, partially initialized, or recreated databases. Accordingly, the Product Owner selected **Option D**: use a valid persisted `app_language` (`vi` or `en`) when available, and otherwise default conservatively to `vi` without OS-locale auto-detection. This trades automatic English onboarding for zero false-positive risk across upgrades and edge cases.

---

## 2. Architecture & Data-Integrity Rationale

- **Single Source of Truth:** `src/i18n/locale.ts` provides `isSupportedAppLanguage()` and `resolveAppLanguage()`, shared by `src/store/localeStore.ts`, `App.tsx`, and `src/services/backupService.ts`.
- **Zero-Mutation Persistence:** Storing `app_language` in existing `app_settings` (`user_version = 3`) avoids SQLite schema migrations. Switching or restoring `app_language` never rewrites `vocabulary`, `fsrs_state`, `quest_history`, `conversation_*`, or `ai_chat_*`.
- **No-Flash Startup Gate:** `App.tsx` gates rendering behind `isReady` while `runAppBootstrap()` executes `initDatabase()` and `useLocaleStore.getState().hydrate()` in isolation from Gemini/Field/Notification failures, using `markDbInitFailure()` on DB open failure so startup never hangs or falsely claims persistence.

---

## 3. Requirement-to-Evidence Traceability

| Requirement | Design / Implementation | Verification Evidence |
|---|---|---|
| Exact `vi \| en` type & central resolver | `src/i18n/types.ts`, `src/i18n/locale.ts` | `T-B1-01` (`B1.1` PASS) |
| Option D fallback (no OS detection) | `resolveAppLanguage()`, `useLocaleStore.hydrate()` | `T-B1-01` (`B1.2`, `B1.3` PASS) |
| Failure safety & non-falsified save state | `persisted` flag + `try/catch` in `localeStore.ts` | `T-B1-01` (`B1.2b` PASS) |
| No-flash startup gate & isolation | `runAppBootstrap()` in `App.tsx` before `setIsReady(true)` | `T-B1-01` (`B1.3` behavioral PASS), `T-B1-02` (`SIT-01` PASS) |
| Backup export/restore compatibility & concurrent async sync | `backupService.ts` allowlist + `runBackupRestoreWithSync()`, `runQuestPostRestoreSync()`, `formatBackupRestoreAlert()` | `T-B1-01` (`B1.3b`, `B1.3c`, `B1.4` PASS), `T-B1-03` (`SIT-06` PASS) |
| Zero schema/dep changes | `user_version = 3`, `package.json` unchanged | `T-B1-01`, `T-B1-06` (`21/21` PASS) |

---

## 4. Copy-Ready Academic Project Summary

> To support a bilingual (`vi`/`en`) user interface and AI tutoring experience while preserving Taiwanese Mandarin (`zh-TW`) learning data integrity, DaiDai 2.0 implements a decoupled App Language foundation (`Package B1`). Rather than relying on fragile first-install heuristics or OS-locale auto-detection—which can misclassify legacy, partially initialized, or recreated SQLite databases—the system enforces a deterministic saved-preference/fallback rule (`Option D`): persisted `'vi'` or `'en'` preferences in SQLite `app_settings` take precedence, while missing, invalid, or unreadable values fall back safely to `'vi'`. A centralized Zustand store (`useLocaleStore`) hydrates synchronously within the root startup gate (`App.tsx`) prior to mounting navigation, preventing transient language flashes without blocking startup on storage failures. Backup compatibility is preserved without schema migration (`user_version = 3`) by allowlisting `app_language` under strict validation in `backupService.ts`, ensuring legacy backups never erase local preferences and SecureStore credentials remain excluded from exports.
