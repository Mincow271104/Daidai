# DaiDai 2.0 — Package B2 Design Rationale & Academic Evidence

- **Code Reference:** `feature/bilingual-b2-ui-localization` @ [`776a16781daa5bd7b4438cab441d243e0fffcde1`](https://github.com/Mincow271104/Daidai/commit/776a16781daa5bd7b4438cab441d243e0fffcde1)

---

## 1. Problem Statement: Decoupling App Language from Learning Language

In a language-learning application targeting Taiwanese Mandarin (`zh-TW`) for Vietnamese and international learners, UI localization cannot simply translate all displayed text. Target-language sentences, vocabulary items, Pinyin, user-created study topics/fields, and persisted Vietnamese glosses (`vocabulary.vi`) must remain invariant when the learner switches the interface between Vietnamese (`vi`) and English (`en`).

---

## 2. Key Architectural Decisions & Rationale

1. **Compile-Time + Runtime Parity (`src/i18n/vi.ts`, `src/i18n/en.ts`, `BL-01`):**
   - Typing `en` against `DeepStringRecord<typeof vi>` enforces structural parity at compile time without introducing external i18n runtime dependencies, while `BL-01` verifies placeholder parity and explicit `[missing:...]` markers so Vietnamese never leaks silently in English mode.
2. **Runtime Hook Decoupling (`src/i18n/runtime.ts`):**
   - Separating `getRuntimeAppLanguage()` / `useRuntimeAppLanguage()` from direct `zustand` imports allows non-React domain services (`backupService.ts`, `quotaTracker.ts`, `notifications.ts`, `analyticsRepo.ts`) to resolve localized messages in standalone Node test environments while preserving reactive Zustand re-rendering in React Native screens.
3. **Stable-Key Static Catalog Localization:**
   - Built-in fields (`FIELDS`), default topics (`DEFAULT_TOPICS`), mascot phrases (`PHRASES`), and built-in roleplay scenarios (`SCENARIOS`) map display labels by immutable key (`daily`, `it`, `work`, `cafe`, etc.) rather than rewriting SQLite rows. Legacy Vietnamese labels stored in `user_topics` do not leak into English mode, and user-created custom entries remain verbatim.
4. **Notification Refresh Safety & Native Permission Boundary:**
   - Changing App Language in `ApiKeySettingsModal` persists via `useLocaleStore.setAppLanguage()` first and then invokes `syncAllSmartNotifications()` without re-requesting permissions, sending test alerts, or cancelling non-DaiDai scheduled notifications. Static `expo.locales` in `app.json` configures iOS `InfoPlist.strings` for OS-level permission prompts, explicitly distinguishing OS-selected permission language from runtime App Language.

---

## 3. Requirement-to-Design-to-Test Traceability

| Requirement | Design / Implementation | Automated Verification |
|---|---|---|
| Typed `vi`/`en` dictionary + pluralization | `src/i18n/{vi,en,index,runtime}.ts` | `T-B2-01` (`BL-01` PASS), `T-B2-08` (`tsc` PASS) |
| Accessible App Language selector + notif sync | `ApiKeySettingsModal.tsx`, `localeSettingsFlow.ts` | `T-B2-01` (`BL-02`, `BL-07` PASS) |
| 6 tabs, 6 screens, 16 components localized | `App.tsx`, `src/screens/*.tsx`, `src/components/*.tsx` | `T-B2-01` (`BL-03` PASS) |
| Built-in catalogs localized; custom/zh-TW preserved | `fields.ts`, `topics.ts`, `phrases.ts`, `offlinePhrases.ts`, `scenarios.ts` | `T-B2-01` (`BL-04`, `BL-09` PASS) |
| App-facing service & error localization | `backupService.ts`, `network.ts`, `useRecorder.ts`, `analyticsRepo.ts`, `similarity.ts`, `dialogueSummary.ts` | `T-B2-01` (`BL-05` PASS) |
| Explicit `vi-VN` / `en-US` date/time formatting | `src/i18n/format.ts` | `T-B2-01` (`BL-06` PASS) |
| iOS `vi`/`en` permission strings config | `app.json` `expo.locales` | `T-B2-01` (`BL-08` PASS), `T-B2-09`–`T-B2-10` |

---

## 4. Trade-Offs & Known Limitations

- **Persisted Vietnamese Glosses (`vocabulary.vi`):** Existing saved vocabulary items retain their stored Vietnamese glosses; B2 displays them honestly rather than fabricating unverified English translations (B3 addresses bilingual AI generation).
- **Device Layout & Native `InfoPlist.strings`:** Visual wrapping on narrow screens and built iOS/Android runtime behavior remain unverified until B4 native builds and physical-device QA.

---

## 5. Copy-Ready Academic Summary

> Package B2 delivers full interface and built-in catalog localization (`vi`/`en`) for DaiDai 2.0 while preserving Taiwanese Mandarin (`zh-TW`) learning content, Pinyin, and user-generated records. A zero-dependency typed dictionary layer (`src/i18n/`) enforces compile-time and test-time key/placeholder parity alongside explicit English pluralization and `vi-VN`/`en-US` date formatting. An accessible App Language selector in `ApiKeySettingsModal.tsx` persists preferences via the B1 Option D store, triggers non-destructive smart-notification rescheduling, and updates all six navigation tabs, six screens, and sixteen reusable UI components immediately without restarting or mutating SQLite learning tables (`user_version = 3` unchanged).
