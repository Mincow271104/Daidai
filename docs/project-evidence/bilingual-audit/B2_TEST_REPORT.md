# DaiDai 2.0 — Package B2 Test & Verification Report

- **Code Branch & Commit SHA:** `feature/bilingual-b2-ui-localization` @ [`776a16781daa5bd7b4438cab441d243e0fffcde1`](https://github.com/Mincow271104/Daidai/commit/776a16781daa5bd7b4438cab441d243e0fffcde1)
- **Final Hardening Commit SHA:** `fix/bilingual-b2-final-hardening` @ [`3969932ba18c9badd497e24bd10942c8ce3bcc3e`](https://github.com/Mincow271104/Daidai/commit/3969932ba18c9badd497e24bd10942c8ce3bcc3e) *(see [B2_FINAL_HARDENING_TEST_REPORT.md](./B2_FINAL_HARDENING_TEST_REPORT.md) for H1–H3 & updated `BL-06` checks)*
- **Verification Scope:** Automated unit, integration, TypeScript, Expo SDK 57 manifest/dependency, Python GPU server, and diff/secret hygiene checks on Windows verification host. No live Gemini API calls, native builds, or physical-device/simulator QA were executed.

---

## 1. Automated & Static Verification Results

| Check ID | Exact Command | Exit Code | Result | Scope & Evidence |
|---|---|---|---|---|
| `T-B2-01` | `node --test tests/bilingual_b2_ui_test.mjs` | `0` | **`9/9` PASS** | Covers `BL-01` recursive key & placeholder parity + English pluralization (`0`, `1`, `2+`) + non-silent missing key; `BL-02` selector persistence, cold restart, failed write, rapid concurrent taps, notif failure non-rollback; `BL-03` all 6 screens + `App.tsx` + localized components subscribing to `useTranslation` with 100% key resolution in `vi` & `en`; `BL-04` static catalogs (`FIELDS`, `TOPICS`, `PHRASES`, `56` `OFFLINE_PHRASES`, `SCENARIOS`, custom preservation); `BL-05` service errors & `similarity` / `analyticsRepo`; `BL-06` explicit `vi-VN`/`en-US` date/time & invalid timestamp handling; `BL-07` mocked notifications (`vi`/`en`, `zh-TW`/`Pinyin` preserved, unrelated notifications untouched, zero permission re-requests); `BL-08` `app.json` `locales.vi`/`en` config; `BL-09` 9-table snapshot preservation across `vi -> en -> vi` + `user_version = 3` |
| `T-B2-02` | `node --test tests/bilingual_b1_foundation_test.mjs` | `0` | **`7/7` PASS** | B1 Option D resolver, `localeStore`, P1 startup isolation, P2 post-restore locale sync & partial-success warning (`formatBackupRestoreAlert` verified in `'en'`), F1/F2 concurrency, valid-checksummed `app_language: 'fr'` non-overwrite |
| `T-B2-03` | `npm run test:sit:01` | `0` | **`1/1` PASS** | Startup hydration & notification route resolution regression |
| `T-B2-04` | `npm run test:sit:06` | `0` | **`2/2` PASS** | `SIT-06` & `SIT-06B` backup/restore settings allowlist & streak validation |
| `T-B2-05` | `npm test` (`tests/run_all_tests.mjs`) | `0` | **ALL PASS** | Package 2 (`8/8`), Package 3 (`7/7`), Package 4 (`4/4`), Package 5 (`4/4`), Stage E SIT (`9/9`), UX-P1 (`3/3`), Gemini Fallback (`7/7`), Bilingual B1 (`7/7`), Bilingual B2 (`9/9`) |
| `T-B2-06` | `python tests/test_gpu_auth.py` | `0` | **`7/7` PASS** | Local GPU Bearer authentication regression |
| `T-B2-07` | `python tests/test_gpu_server_concurrency.py` | `0` | **`4/4` PASS** | Local GPU concurrency & temp-file cleanup regression |
| `T-B2-08` | `npx tsc --noEmit` | `0` | **PASS (`0` errors)** | Full TypeScript strict compilation incl. `DeepStringRecord<typeof vi>` parity |
| `T-B2-09` | `npx expo-doctor` | `0` | **`21/21` PASS** | Expo SDK 57 dependency & manifest health |
| `T-B2-10` | `npx expo config --type public` | `0` | **PASS** | Public Expo config valid with `locales.vi` & `locales.en` |
| `T-B2-11` | `npx expo install --check` | `0` | **PASS** | `Dependencies are up to date` |
| `T-B2-12` | `git diff --check` + `Select-String` secret scan | `0` | **PASS** | Clean whitespace; zero leaked API keys/tokens |

---

## 2. Automated vs. Manual/Device Validation Boundary

- **Automated-Verified Now:** Dictionary parity, selector persistence/concurrency, screen/component key resolution, static catalog lookup without DB mutation, date/time formatting, mocked notification rescheduling, iOS `app.json` static `locales` config, and 9-table learning-data preservation.
- **Manual / Physical-Device / Native Validation (Deferred to B4 — NOT EXECUTED):** Visual layout inspection on narrow iPhone/Android screens, real-device `vi`/`en` switching walkthrough across all 6 tabs, real OS notification banner inspection, native `InfoPlist.strings` verification on built IPA/APK.
- **B3 AI Evaluations (`--live` / mocked B3):** Not started; deferred to B3.
