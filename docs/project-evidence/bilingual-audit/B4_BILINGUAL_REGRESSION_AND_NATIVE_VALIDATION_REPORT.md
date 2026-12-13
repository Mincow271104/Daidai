# DaiDai 2.0 — Stage B4 Bilingual Regression, Native Builds & Submission Validation Report

- **Execution Date (Asia/Taipei, UTC+08:00):** `2026-12-13` (`16:05`–`16:22+08:00`)
- **Verified Code Baseline:** `fix/bilingual-b3-final-hardening` @ [`d27d47ad9cecb9d8209dff7cab937058d4866849`](https://github.com/Mincow271104/Daidai/commit/d27d47ad9cecb9d8209dff7cab937058d4866849) *(accepted Ubuntu CI Run [`49082709519`](https://github.com/Mincow271104/Daidai/actions/runs/49082709519) `completed / success`)*
- **Base Evidence Branch Head:** `docs/bilingual-readiness-audit` @ `16d3a42f32e648432087430ae40bd84150265223`
- **Overall B4 Gate Status:** **PARTIAL (`AUTOMATED REGRESSION, NATIVE IPA/APK BUILDS & InfoPlist.strings VERIFIED; LIVE GEMINI & PO PHYSICAL-DEVICE QA PENDING/BLOCKED`)** — Do not mark Stage B4 fully complete until Product Owner physical-device checks in [B4_PRODUCT_OWNER_DEVICE_QA_CHECKLIST.md](./B4_PRODUCT_OWNER_DEVICE_QA_CHECKLIST.md) are executed.

---

## 1. Toolchain & Execution Environment

- **Local Verification Host:** Windows (`win32-x64`), Timezone `China Standard Time` (UTC+08:00), Node.js `v26.13.1`, npm `11.20.0`, Python `3.14.3`, `eas-cli/28.3.1` (authenticated as `mincow`), `gh` CLI (authenticated as `Mincow271104`).
- **GitHub Actions iOS Build Host:** `macos-26` (`GitHub Actions 1000000159`), `Xcode 26.6` (`Build version 17F113`), `Apple Swift version 6.3.3` (`swiftlang-6.3.3.1.3 clang-2100.1.1.101`).
- **Physical Hardware Attached:** None (`adb` unavailable / no iOS or Android device attached locally).

---

## 2. Automated Regression & Static Verification Matrix (`d27d47ad9cecb9d8209dff7cab937058d4866849`)

| Check ID | Exact Command | Timestamp (`UTC+08:00`) | Exit Code | Actual Result |
|---|---|---|---|---|
| `B4-01` | `npm ci` | `2026-12-13T16:07:53+08:00` | `0` | `PASS` (544 packages installed cleanly from lockfile) |
| `B4-02` | `npm run test:sit:01` | `2026-12-13T16:10+08:00` | `0` | **`1/1` PASS** (`SIT-01`) |
| `B4-03` | `npm run test:sit:06` | `2026-12-13T16:10+08:00` | `0` | **`2/2` PASS** (`SIT-06`, `SIT-06B`) |
| `B4-04` | `npm run test:sit:08` | `2026-12-13T16:10+08:00` | `0` | **`1/1` PASS** (`SIT-08`) |
| `B4-05` | `runAiEvaluation({ live: false, writeReport: false, fixturePath: 'eval/taiwan_cases.json' })` | `2026-12-13T16:10:06+08:00` | `0` | **PASS (`dry-run`)** — `9/9` cases passed offline (details in Section 3) |
| `B4-06` | `node --test tests/bilingual_b1_foundation_test.mjs` | `2026-12-13T16:10:19+08:00` | `0` | **`7/7` PASS** (`B1.1`–`B1.4`) |
| `B4-07` | `node --test tests/bilingual_b2_ui_test.mjs` | `2026-12-13T16:10+08:00` | `0` | **`9/9` PASS** (`BL-01`–`BL-09`) |
| `B4-08` | `node --test tests/bilingual_b2_final_hardening_test.mjs` | `2026-12-13T16:10+08:00` | `0` | **`5/5` PASS** (`H1.1`–`H3`) |
| `B4-09` | `node --test tests/bilingual_b3_ai_localization_test.mjs` | `2026-12-13T16:10+08:00` | `0` | **`8/8` PASS** (`B3-01`–`B3-08`) |
| `B4-10` | `node --test tests/bilingual_b3_final_hardening_test.mjs` | `2026-12-13T16:10+08:00` | `0` | **`5/5` PASS** (`H1-01`–`H2-02`) |
| `B4-11` | `npm test` (`tests/run_all_tests.mjs`) | `2026-12-13T16:11+08:00` | `0` | **ALL PASS** (Package 2 `8/8`, Package 3 `7/7`, Package 4 `4/4`, Package 5 `4/4`, Stage E SIT `9/9`, UX-P1 `3/3`, Gemini Fallback `7/7`, B1 `7/7`, B2 `9/9`, B2 Hardening `5/5`, B3 `8/8`, B3 Hardening `5/5`) |
| `B4-12` | `npx tsc --noEmit` | `2026-12-13T16:11+08:00` | `0` | **PASS (`0` errors)** |
| `B4-13` | `python tests/test_gpu_auth.py` | `2026-12-13T16:11+08:00` | `0` | **`7/7` PASS** |
| `B4-14` | `python tests/test_gpu_server_concurrency.py` | `2026-12-13T16:11+08:00` | `0` | **`4/4` PASS** |
| `B4-15` | `npx expo-doctor` | `2026-12-13T16:11+08:00` | `0` | **`21/21` checks passed** |
| `B4-16` | `npx expo config --type public` | `2026-12-13T16:11+08:00` | `0` | **PASS** |
| `B4-17` | `npx expo install --check` | `2026-12-13T16:11+08:00` | `0` | **PASS** (`Dependencies are up to date`) |
| `B4-18` | `git diff --check` & `Select-String` secret scan on `d27d47a` changed paths | `2026-12-13T16:11:40+08:00` | `0` | **PASS** (`0` whitespace errors; `0` secrets; only existing log string `'...0 token:'` in `api.ts:1743`) |
| `B4-CI` | Ubuntu CI Run [`49082709519`](https://github.com/Mincow271104/Daidai/actions/runs/49082709519) *(historical baseline on same SHA `d27d47a`)* | — | `0` | **`completed / success`** |

---

## 3. AI Evaluation Summary (`scripts/run-ai-eval.ts` + `eval/taiwan_cases.json`)

- **Dry-Run Mode (`PASS`, Offline):**
  - Executed via compiled `scripts/run-ai-eval.js` (`runAiEvaluation({ live: false, writeReport: false })`).
  - **Commit SHA:** `d27d47ad9cecb9d8209dff7cab937058d4866849`
  - **Fixture SHA-256:** `5257668340269ba8b45a1cf49165454f046214b5880977d11a1edfc6f19173cc`
  - **Resolved Models:** `flash = gemini-3.5-flash-lite`, `reasoning = gemini-3.5-flash`
  - **Counts:** `attempted = 9`, `passed = 9`, `failed = 0`, `schemaValidCount = 8`, `schemaValidRate = 0.889`, `guardrailWarningCount = 3` (expected warning on `guard_simplified_warning`).
  - **Breakdown:** 3 `deterministic_context`, 2 `deterministic_guardrail`, 4 `dry_run_schema` (`flash_code_switch_pay`, `flash_zero_bloat_culture`, `reasoning_slack_quote`, `roleplay_convenience_store`), `tokenMetadataSource: unavailable_dry_run`.
- **Live Mode (`--live`):**
  - **Status:** **`BLOCKED — GEMINI_API_KEY NOT AVAILABLE IN EXECUTION ENVIRONMENT`** (`GEMINI_API_KEY_PRESENT=False` in process environment; per protocol, no key was requested in chat and `.env` was not read).

---

## 4. Native Build Verification (`d27d47ad9cecb9d8209dff7cab937058d4866849`)

### 4.1 iOS Unsigned IPA (GitHub Actions `build-ios.yml`)
- **Preflight Check:** Prior run `48330225188` built `0362adc81f8895ffbf9e2cbbc38215ed2095c251` (Package 1), so it was not reused.
- **Dispatched B4 Run:** [`49085359618`](https://github.com/Mincow271104/Daidai/actions/runs/49085359618) on `fix/bilingual-b3-final-hardening` (`head_sha = d27d47ad9cecb9d8209dff7cab937058d4866849`)
- **Runner & Toolchain:** `macos-26` (`GitHub Actions 1000000159`), `Xcode 26.6` (`Build version 17F113`), `Apple Swift version 6.3.3`
- **Status & Conclusion:** **`completed / success`**
- **Signing Status:** **Unsigned** (`CODE_SIGNING_ALLOWED=NO`, `CODE_SIGNING_REQUIRED=NO`, `CODE_SIGN_IDENTITY=""`) — requires Sideloadly or Apple signing/provisioning to install on a physical iPhone.
- **Artifact Details:**
  - Artifact Name / ID: `daidai-ipa` / `16663644106`
  - Archive Download URL: `https://api.github.com/repos/Mincow271104/Daidai/actions/artifacts/16663644106/zip` (`13,640,533` bytes)
  - Unpacked `daidai.ipa`: `13,768,237` bytes, SHA-256 `B7DDAF96F0A56E3076CB518EE426E3B4F826D6174359DE52AACCD507AD337F29`
  - Expires: `2026-12-27T08:15:49Z`

### 4.2 Generated `InfoPlist.strings` Verification (`Payload/DaiDai.app`)
Unpacked `daidai.ipa` locally and inspected the compiled bundle plists directly:
- **`Payload/DaiDai.app/Info.plist`:**
  - `CFBundleIdentifier`: `'com.daidai.app'`
  - `CFBundleShortVersionString`: `'1.0.0'`, `CFBundleVersion`: `'1'`
  - `CFBundleAllowMixedLocalizations`: `True`
- **`Payload/DaiDai.app/en.lproj/InfoPlist.strings` (`PASS`):**
  - `NSMicrophoneUsageDescription`: `'DaiDai needs microphone access to hear you speak and help you practice Taiwanese Mandarin.'`
  - `NSCameraUsageDescription`: `'DaiDai does not require camera access.'`
- **`Payload/DaiDai.app/vi.lproj/InfoPlist.strings` (`PASS`):**
  - `NSMicrophoneUsageDescription`: `'DaiDai cần mic để nghe sư phụ nói thuật ngữ tiếng Anh rồi dạy lại tiếng Đài Loan!'`
  - `NSCameraUsageDescription`: `'DaiDai không cần camera.'`

### 4.3 Android `preview` APK (EAS Build)
- **Preflight Check:** Prior recent builds `acd7d51b` (`b8b2c6c`) and `ef7e774b` (`e16ab08`) were older commits; `796fc3e6` (`4cee4f7`) was `CANCELED`. None existed for `d27d47a`.
- **Dispatched B4 Build:** [`fd8a548e-98c3-4c33-b3b3-239095f2e6c3`](https://expo.dev/accounts/mincow/projects/daidai-app/builds/fd8a548e-98c3-4c33-b3b3-239095f2e6c3) (`@mincow/daidai-app`, account `mincow`)
- **Profile & Identity:** `preview` (`distribution: INTERNAL`, `android.buildType: apk`), Package ID `com.daidai.app`, Version `1.0.0` (`appBuildVersion: "1"`), SDK `57.0.0`, `gitCommitHash: d27d47ad9cecb9d8209dff7cab937058d4866849`
- **Status:** **`FINISHED`** (`completedAt: 2026-12-13T08:14:56.692Z`, `expirationDate: 2026-12-27T08:07:47.730Z`)
- **Artifact URL:** `https://expo.dev/artifacts/eas/h2-GRP0KUXynestq5N5tlX-heUUArIZo1GCi3-icM5c.apk`
- **Downloaded Verification:** `94,566,364` bytes, SHA-256 `BED11F1FA54A66ABF17006CA686924719BC58EC4406C0E3C9B0038E0F53A2416` *(not installed/tested on a physical Android phone in this session)*.

---

## 5. Genuine Screenshot & Video Evidence Inventory

| Artifact ID | Scope | Status | Notes |
|---|---|---|---|
| `B3H_H1_legacy_wordcontext_en.png` | H1 legacy `頻寬` (`Băng thông`) in `'en'` mode | **`PENDING PO DEVICE ACTION`** | To capture on built APK/IPA |
| `B3H_H1_deep_ai_en.png` | H1 `Deep AI Analysis` in `'en'` mode | **`PENDING PO DEVICE ACTION`** | Requires PO BYOK key + network |
| `B3H_H2_unaccented_vi_quiz_en.png` | H2 unaccented VI quiz rejection vs valid EN | **`PENDING PO DEVICE ACTION`** | To capture on built APK/IPA |
| `B3H_vi_regression_sanity.png` | `'vi'` Word Context & quiz regression check | **`PENDING PO DEVICE ACTION`** | To capture on built APK/IPA |
| Live AI UI shots (Home, AI Tutor, Conversation, Roleplay) | Bilingual `'en'`/`'vi'` live UI outputs | **`PENDING PO DEVICE ACTION`** | Required for course submission PDF |
| YouTube Project Intro Video (`<= 3 min`) | Cover page link | **`PENDING PO DEVICE ACTION`** | `PENDING — TO BE PROVIDED AFTER RECORDING` |

---

## 6. Defects, Limitations & Unresolved Risks

1. **Physical Hardware & Live UI Untested on `d27d47a`:** No iPhone or Android device was attached during this run; visual layout wrapping, cold-restart rendering, OS permission prompts, live Gemini UI responses, and audio presets remain `PENDING PO DEVICE ACTION`.
2. **Live Gemini Eval Blocked in Execution Environment:** `GEMINI_API_KEY` is absent in the execution environment, so `scripts/run-ai-eval.ts --live` was not run (`BLOCKED`).
3. **Unsigned iOS IPA:** Run `49085359618` produces an unsigned IPA (`CODE_SIGNING_ALLOWED=NO`); PO must sideload via Sideloadly or sign with an Apple Developer profile.
4. **Preserved H2 & Schema v3 Trade-Offs:** Unaccented Vietnamese differing completely from `.vi` cannot be distinguished without an external dictionary; legacy rows without a trusted English source remain `'listen_to_tw'`/`'self_check'` in `'en'` mode (`PRAGMA user_version = 3`).

---

## 7. University Submission Evidence Value & Remaining Before Submission

- **Evidence Ready for Course Submission:** Verified end-to-end automated regression (`B4-01`–`B4-18` all exit `0`), reproducible offline AI evaluation (`9/9` dry-run), real unsigned iOS IPA + signed-distribution EAS Android APK built from exact accepted SHA `d27d47ad9cecb9d8209dff7cab937058d4866849`, and inspected `en.lproj`/`vi.lproj/InfoPlist.strings` inside `DaiDai.app`.
- **Remaining Before December 21, 2026 (23:59 UTC+08:00) PDF Export:**
  1. PO installs Android APK (`fd8a548e-98c3-4c33-b3b3-239095f2e6c3`) and/or sideloads iOS IPA (`49085359618`) and executes [B4_PRODUCT_OWNER_DEVICE_QA_CHECKLIST.md](./B4_PRODUCT_OWNER_DEVICE_QA_CHECKLIST.md).
  2. PO enters personal BYOK Gemini key on device (or runs `run-ai-eval.ts --live` locally) and captures genuine UI prompt + response screenshots.
  3. PO records the `<= 3 min` YouTube project introduction/demo video, verifies public/unlisted permissions, and exports the final English Project Presentation PDF.
