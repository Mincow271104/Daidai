# DaiDai 2.0 — Consolidated Audit Automated Tests, Static Checks & Native Build Results

- **Code Branch & Final Audit SHA:** `fix/bilingual-core-functionality-audit` @ [`1146cb55385041373277d32823476b795d1b813c`](https://github.com/Mincow271104/Daidai/commit/1146cb55385041373277d32823476b795d1b813c)
- **Ubuntu CI Run:** [`49091046315`](https://github.com/Mincow271104/Daidai/actions/runs/49091046315) — **`completed / success`** (`1m55s` on `ubuntu-latest`, Node `22`, Python `3.12`)

---

## 1. Local Full Validation Suite (`1146cb5`)

| Check | Exact Command | Result | Observed Details |
|---|---|---|---|
| New Consolidated Suite (`REC-01..18`, `LOC-01..10`, `AI-LOC-01..08`) | `node --test tests/bilingual_core_functionality_audit_test.mjs` | **PASS (`36/36`)** | 18 recorder/STT failure & VAD tests + 10 localization/dict/quota/repo/notif tests + 8 AI prompt/schema/cache/race tests (`0` fail, `0` skip) |
| Full Automated Node Suite (`npm test`) | `npm test` (`tests/run_all_tests.mjs`, 14 suites) | **ALL PASS** | Package 2 (`8/8`), Package 3 (`7/7`), Package 4 (`4/4`), Package 5 (`4/4`), Stage E SIT (`9/9` incl. `SIT-01..08`), UX-P1 (`3/3`), Gemini Fallback (`7/7`), B1 (`7/7`), B2 (`9/9`), B2 Hardening (`5/5`), B3 (`8/8`), B3 Hardening (`5/5`), Consolidated Audit (`36/36`) — `0` failed, `0` skipped |
| TypeScript Compiler Check | `npx tsc --noEmit` | **PASS (`exit 0`)** | Zero TypeScript errors across `App.tsx`, `src/`, and `scripts/` |
| Python GPU Auth Suite | `python tests/test_gpu_auth.py` | **PASS (`7/7`, exit `0`)** | Localhost dev mode, LAN/Tunnel 401 enforcement, fail-safe token persistence |
| Python GPU Concurrency Suite | `python tests/test_gpu_server_concurrency.py` | **PASS (`4/4`, exit `0`)** | Prompt hint safety, non-blocking `/health` (`1.90ms`), serialized Lock (`max_concurrent=1`), cleanup in `finally` |
| Expo Project Health | `npx expo-doctor` | **PASS (`21/21`, exit `0`)** | `21/21 checks passed. No issues detected!` |
| Expo Dependency Alignment | `npx expo install --check` | **PASS (`exit 0`)** | `Dependencies are up to date` |
| Expo Public Config | `npx expo config --type public` | **PASS (`exit 0`)** | Valid `com.daidai.app` Android/iOS config + `locales.vi` + `locales.en` + `CFBundleAllowMixedLocalizations: true` |
| Diff Whitespace & Secret Scan | `git diff --check` + `Select-String` secret patterns | **PASS (`exit 0`)** | `0` whitespace/conflict errors; `0` secrets/tokens/keys in diff |
| Live Gemini E2E (`run-ai-eval.ts --live`) | Checked `GEMINI_API_KEY` env | **`BLOCKED`** | `GEMINI_API_KEY` absent in process environment; offline `SIT-08` contract passed (`9` fixtures validated in `npm test`) |

---

## 2. GitHub Actions CI & Native Build Artifacts (`1146cb55385041373277d32823476b795d1b813c`)

### 2.1 Ubuntu CI (`test.yml`)
- **Run ID & URL:** [`49091046315`](https://github.com/Mincow271104/Daidai/actions/runs/49091046315)
- **Status / Conclusion:** `completed` / **`success`** (`1m55s`)
- **Steps Passed:** Checkout -> Node 22 -> Python 3.12 -> `npm ci` -> minimal Python deps -> `npm test` (all 14 suites incl. `bilingual_core_functionality_audit_test.mjs`) -> `test_gpu_auth.py` -> `test_gpu_server_concurrency.py` -> `npx tsc --noEmit` -> `npx expo-doctor` -> `npx expo config --type public`.

### 2.2 Android `preview` APK (EAS Build — Account `mincow`)
- **Build ID:** [`492e826b-f9bc-4dd7-b40f-23ff352a2be6`](https://expo.dev/accounts/mincow/projects/daidai-app/builds/492e826b-f9bc-4dd7-b40f-23ff352a2be6)
- **Git Commit:** `1146cb55385041373277d32823476b795d1b813c` (`distribution: INTERNAL`, `android.buildType: apk`, `com.daidai.app`, SDK `57.0.0`)
- **Status:** **`FINISHED`** (`completedAt: 2026-12-13T09:17:09.331Z`, expires `2026-12-27T09:10:16.062Z`)
- **Artifact URL:** `https://expo.dev/artifacts/eas/qoGwCQO-knbmtJLfcj7dQc87P9-eXg5YuSITqOIBtPY.apk`
- **Verified File Metrics:** `94,600,024` bytes, SHA-256 `695E450CF7826864A466B6BA21EC340A220283135EFE6EC652DE2D45738A9F21`

### 2.3 iOS Unsigned IPA (GitHub Actions `build-ios.yml`)
- **Run ID & URL:** [`49091076038`](https://github.com/Mincow271104/Daidai/actions/runs/49091076038)
- **Status / Conclusion:** `completed` / **`success`** (`7m42s` on `macos-26`)
- **Artifact Details:** `daidai-ipa` (`id: 16667335502`, zip `13,655,996` bytes, expires `2026-12-27T09:17:38Z`)
- **Unpacked `daidai.ipa`:** `13,784,113` bytes, SHA-256 `6D4C87B3CAEC15B127B25E3C5F460675A4F20D0A21B1C82B4FE8A883424369CE`
- **Bundle Localization Inspection (`Payload/DaiDai.app`):**
  - `CFBundleIdentifier`: `com.daidai.app`, `CFBundleShortVersionString`: `1.0.0`, `CFBundleVersion`: `1`, `CFBundleAllowMixedLocalizations`: `True`
  - `en.lproj/InfoPlist.strings`: `{'NSCameraUsageDescription': 'DaiDai does not require camera access.', 'NSMicrophoneUsageDescription': 'DaiDai needs microphone access to hear you speak and help you practice Taiwanese Mandarin.'}`
  - `vi.lproj/InfoPlist.strings`: `{'NSCameraUsageDescription': 'DaiDai không cần camera.', 'NSMicrophoneUsageDescription': 'DaiDai cần mic để nghe sư phụ nói thuật ngữ tiếng Anh rồi dạy lại tiếng Đài Loan!'}`

---

## 3. Physical-Device Runtime Boundary

- No physical iPhone or Android device was attached to the build machine (`adb` / hardware tests `NOT TESTED`). All end-user device regression items are ready for Product Owner verification in [PRODUCT_OWNER_DEVICE_QA.md](./PRODUCT_OWNER_DEVICE_QA.md).
