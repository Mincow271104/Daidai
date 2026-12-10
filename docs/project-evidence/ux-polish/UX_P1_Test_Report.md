# DaiDai 2.0 — UX-P1 Test & Verification Report

- **Package:** `UX-P1` (Visual Foundation, Contrast, Safe Areas & Settings Readback)
- **Code Branch & Commit SHA:** `feature/global-ux-polish-p1` @ [`e16ab086fa5005af625ccc2ecb60dd2a749d4a4a`](https://github.com/Mincow271104/Daidai/commit/e16ab086fa5005af625ccc2ecb60dd2a749d4a4a)
- **Base Code Baseline:** `fix/stage-e-streak-date-sentinel` @ [`f501d647fa05c4e04631bb0354fb11d544b0fc44`](https://github.com/Mincow271104/Daidai/commit/f501d647fa05c4e04631bb0354fb11d544b0fc44)
- **Ubuntu CI Run:** [`48524772712`](https://github.com/Mincow271104/Daidai/actions/runs/48524772712) (`status: completed`, `conclusion: success`, `1m4s`, `headSha: e16ab086fa5005af625ccc2ecb60dd2a749d4a4a`)

---

## 1. Automated Execution Matrix (`e16ab08`, Local Windows & Ubuntu CI)

| Test ID | Exact Command | Purpose | Observed Result | Exit Code |
|---|---|---|---|---|
| `T-UXP1-01` | `node --test tests/ux_p1_foundation_test.mjs` | Focused UX-P1 verification: token definitions, WCAG `>=4.5:1` contrast math + 5 caller source checks, `OfflineNotice` top inset math + 6-tab `edges`, `quest_time` SQLite readback/restore parity + read-only guard | `3/3` PASS (`UX-P1-A & D`, `UX-P1-B`, `UX-P1-C & PO-UX-04`) | `0` |
| `T-UXP1-02` | `npx tsc --noEmit` | Full TypeScript strict typecheck across `App.tsx`, `src/`, `scripts/`, `eval/` | Clean (`0` errors) | `0` |
| `T-UXP1-03` | `npm run test:sit:01` | Startup hydration, `quest_time` notification scheduling (`21:15`), notification router | `1/1` PASS (`47.2 ms`) | `0` |
| `T-UXP1-04` | `npm run test:sit:06` | Backup/restore allowlist, `last_streak_date` sentinel/calendar check (`SIT-06`, `SIT-06B`) | `2/2` PASS (`59.2 ms` + `60.9 ms`) | `0` |
| `T-UXP1-05` | `npm run test:sit:07` | Cross-screen store synchronization and post-restore hydration + notifications | `1/1` PASS (`60.2 ms`) | `0` |
| `T-UXP1-06` | `npm test` | Full Node regression suite (`Package 2` `8/8`, `Package 3` `7/7`, `Package 4` `4/4`, `Package 5` `4/4`, `Stage E SIT` `9/9`, `UX-P1` `3/3`) | All suites PASS (`35/35` assertions/cases across 6 runners) | `0` |
| `T-UXP1-07` | `python tests/test_gpu_auth.py` | GPU server Bearer authentication & token fail-safe tests | `7/7` PASS | `0` |
| `T-UXP1-08` | `python tests/test_gpu_server_concurrency.py` | GPU FastAPI `/health` latency & `asyncio.Lock` concurrency checks *(stubbed Whisper)* | `4/4` PASS | `0` |
| `T-UXP1-09` | `npx expo-doctor` | Expo SDK 57 dependency & project health validation | `21/21 checks passed. No issues detected!` | `0` |
| `T-UXP1-10` | `npx expo config --type public` | Public Expo manifest validation | Valid config | `0` |
| `T-UXP1-11` | `npx expo install --check` | Expo dependency patch compatibility check | `Dependencies are up to date` | `0` |
| `T-UXP1-12` | `git diff --check` + secret scan (`Select-String`) | Whitespace & secret hygiene before commit | Clean (`0` issues, `0` matches) | `0` |
| `T-UXP1-CI` | GitHub Actions Run [`48524772712`](https://github.com/Mincow271104/Daidai/actions/runs/48524772712) | Ubuntu `ubuntu-latest` (Node 22 + Python 3.12): `npm ci`, minimal Python deps, `npm test`, Python suites, `tsc`, `expo-doctor`, `expo config` | `completed` / `success` (`1m4s`) | `0` |

---

## 2. WCAG 2.1 Selection Contrast Verification (`UX-001`)

Computed via `getContrastRatio()` in `src/theme/tokens.ts` (sRGB WCAG 2.1 relative luminance formula `(L1 + 0.05) / (L2 + 0.05)`) and asserted in `tests/ux_p1_foundation_test.mjs`:

| Highlight Background | Context / Caller(s) | Resolved Text Color (`resolveSelectedTextColor`) | Contrast Ratio | Threshold (`>= 4.5:1`) |
|---|---|---|---|---|
| `#EEF2FF` (`COLORS.primarySoft`) | `HomeScreen`, `AiChatScreen`, `FlashCard`, `ConfirmCard` | `#1E1B4B` (`COLORS.primaryInkOnSoft`) | **14.30:1** | PASS |
| `#E0E7FF` | `ConversationScreen` (`me` bubble) | `#1E1B4B` (`COLORS.primaryInkOnSoft`) | **12.98:1** | PASS |
| `#D1FAE5` (`COLORS.successSoftHighlight`) | `ConversationScreen` (`partner` bubble) | `#064E3B` (`COLORS.successInkOnSoft`) | **8.57:1** | PASS |
| `#FEF3C7` (`COLORS.warningSoft`) | `ConfirmCard` (`natural_tw` box) | `#78350F` (`COLORS.warningInkOnSoft`) | **8.15:1** | PASS |
| `#4F46E5` (`COLORS.primaryPressed`) | `ClickableSentence` default omitted `highlightColor` | `#FFFFFF` (`COLORS.textOnDark`) | **6.29:1** | PASS |
| `#6366F1` (`COLORS.primary`) | Arbitrary fallback indigo test case | `#000000` (selected over `#FFFFFF` 4.47:1) | **4.70:1** | PASS |

---

## 3. Focused Regression Cases (`tests/ux_p1_foundation_test.mjs`)

1. **Contrast & Source Wiring (`UX-P1-A & D`):** Confirmed all 19 core semantic tokens exist in `COLORS`, all 6 highlight pairs exceed `4.5:1`, explicit `selectedTextColor` override is honored, static `charTextSelected` `#FFFFFF` style is absent, all 5 production caller files continue rendering `<ClickableSentence>`, and `#10B981` emerald capture CTAs remain in `VoiceButton.tsx` and `QuestScreen.tsx`.
2. **Safe Area & `OfflineNotice` (`UX-P1-B`):** Verified `computeOfflineNoticePadding()` returns `{6, 6, 16, 16}` at `0px` top inset, `{53, 6, 16, 16}` at `47px` notch inset, `{65, 6, 44, 44}` at `59px` Dynamic Island + `44px` landscape insets, and `{6, 6, 16, 16}` on invalid/negative inputs; verified all 6 tab screens specify `edges={['top', 'left', 'right']}` with `react-native-safe-area-context` and `App.tsx` keeps `Conversation` first (`PO-UX-01`).
3. **Live `quest_time` Readback (`UX-P1-C & PO-UX-04`):** Verified SQLite default `'20:30'`, custom `'21:45'`, single-digit `'8:05' -> '08:05'`, invalid fallback `'bad-time' -> '20:30'` matching `parseQuestTime()`, backup restore round-trip (`'19:15'`), source presence of `getSetting('quest_time')` + `formatQuestTimeLabel`, removal of hardcoded `(20:30)`, and absence of `setSetting('quest_time', ...)` inside `ApiKeySettingsModal.tsx`.

---

## 4. Native Build Artifacts (PO Device Verification Ready)

Both native build artifacts were produced directly from `feature/global-ux-polish-p1` @ `e16ab086fa5005af625ccc2ecb60dd2a749d4a4a` with zero code or build-config changes:

| Platform | Build Process / Profile | Run / Build ID | Status | Artifact & Metadata |
|---|---|---|---|---|
| **iOS (Unsigned IPA)** | GitHub Actions `Build iOS IPA (Free Sideload)` (`.github/workflows/build-ios.yml`, `macos-26`) | Run [`48528415439`](https://github.com/Mincow271104/Daidai/actions/runs/48528415439) (`8m26s`) | `completed` / `success` | Artifact `daidai-ipa` (ID `16397574708`, `13,565,515` bytes, `sha256:9aac251c9b23f2f66c020f61fd0961c1282de24e5f40ef6f543b10a148ff8a95`, expires `2026-12-24T10:54:11Z`) |
| **Android (Preview APK)** | EAS Build (`npx eas-cli build --platform android --profile preview --non-interactive --no-wait`, account `mincow`) | Build [`ef7e774b-8e43-4767-9a86-d2d08b92271f`](https://expo.dev/accounts/mincow/projects/daidai-app/builds/ef7e774b-8e43-4767-9a86-d2d08b92271f) | `FINISHED` | [APK Download](https://expo.dev/artifacts/eas/IfELe5llDaRit1xwNVdRX541xuCRn8chb0XB8pp9yv0.apk) (`com.daidai.app`, SDK `57.0.0`, v`1.0.0` (`1`), expires `2026-12-24T10:46:26.232Z`) |

---

## 5. Safe-Area & `OfflineNotice` Source Layout Analysis (Runtime Verification Pending)

Inspected in `App.tsx`, `src/components/OfflineNotice.tsx`, and all six tab screens (`ConversationScreen.tsx`, `AiChatScreen.tsx`, `HomeScreen.tsx`, `VocabScreen.tsx`, `QuestScreen.tsx`, `FieldScreen.tsx`):

- **Normal online state (`OfflineNotice` returns `null`):** `<NavigationContainer>` occupies the full root container under `<SafeAreaProvider>`. Every tab screen renders `<SafeAreaView edges={['top', 'left', 'right']}>`, consuming `insets.top` once and omitting `'bottom'` so there is no doubled bottom gap above the `Tab.Navigator` bar (`height: 86 / paddingBottom: 24` on iOS, `66 / 8` on Android).
- **Offline / Restored banner visible (`isOffline || showRestored`):** `OfflineNotice` is a normal flow-layout sibling above `<NavigationContainer>` that applies `computeOfflineNoticePadding(insets.top, insets.left, insets.right)` (`paddingTop: insets.top + 6`), while child tab `SafeAreaView`s continue reading `insets.top` from `SafeAreaProvider`. Because no iOS Simulator or Android emulator/device is available on the Windows host, this runtime visual spacing could **not** be reproduced by the agent. Per UX-P1 verification policy, no speculative layout edit was made; the PO checklist (Section 6.B) explicitly tests for any duplicated top gap while the banner is visible.

---

## 6. PO Physical-Device Verification Checklist (`DEFERRED — NOT TESTED`)

All items below require execution by the Product Owner on the installed iOS IPA (`48528415439`) and/or Android APK (`ef7e774b-8e43-4767-9a86-d2d08b92271f`):

### A. Safe areas and navigation
| Check ID | Verification Scenario | Expected Result | Status |
|---|---|---|---|
| `PO-UXP1-A1` | Cold launch app | Opens on `Conversation` tab | **`DEFERRED — NOT TESTED`** |
| `PO-UXP1-A2` | Visit all 6 tabs | Each screen header clears status bar / notch / Dynamic Island | **`DEFERRED — NOT TESTED`** |
| `PO-UXP1-A3` | Check top & bottom spacing | No excessive top blank space; no doubled bottom gap above tab bar | **`DEFERRED — NOT TESTED`** |
| `PO-UXP1-A4` | Portrait / landscape & notched iPhone / Android | Clean horizontal & vertical clearance | **`DEFERRED — NOT TESTED`** |

### B. Offline banner
| Check ID | Verification Scenario | Expected Result | Status |
|---|---|---|---|
| `PO-UXP1-B1` | Enable Airplane Mode / disable network | `Không có kết nối Internet...` banner is readable, clears status bar, does not overlap header (note any extra top gap below banner) | **`DEFERRED — NOT TESTED`** |
| `PO-UXP1-B2` | Restore connectivity + switch tabs | `Đã kết nối lại Internet` appears ~2.5s then disappears with zero residual blank space across tabs | **`DEFERRED — NOT TESTED`** |

### C. Selected Chinese text (`>= 4.5:1` contrast)
| Check ID | Production Flow | Expected Result | Status |
|---|---|---|---|
| `PO-UXP1-C1` | `Home` transcription / learning text | Selected characters readable; tap/drag/word selection & scrolling work | **`DEFERRED — NOT TESTED`** |
| `PO-UXP1-C2` | `Conversation` — user's message | Selected characters readable on `#E0E7FF` highlight | **`DEFERRED — NOT TESTED`** |
| `PO-UXP1-C3` | `Conversation` — partner's message | Selected characters readable on `#D1FAE5` highlight | **`DEFERRED — NOT TESTED`** |
| `PO-UXP1-C4` | `AiChat` | Selected characters readable on `#EEF2FF` highlight | **`DEFERRED — NOT TESTED`** |
| `PO-UXP1-C5` | `FlashCard` | Selected characters readable on `#EEF2FF` highlight | **`DEFERRED — NOT TESTED`** |
| `PO-UXP1-C6` | `ConfirmCard` standard sentence | Selected characters readable on `#EEF2FF` highlight | **`DEFERRED — NOT TESTED`** |
| `PO-UXP1-C7` | `ConfirmCard` natural sentence (`natural_tw`) | Selected characters readable on `#FEF3C7` highlight | **`DEFERRED — NOT TESTED`** |

### D. Settings and notification time readback
| Check ID | Verification Scenario | Expected Result | Status |
|---|---|---|---|
| `PO-UXP1-D1` | Open Settings (`ApiKeySettingsModal`) | Evening reminder label reflects stored `quest_time` (e.g. `21:45` after restore/supported update) | **`DEFERRED — NOT TESTED`** |
| `PO-UXP1-D2` | Inspect Settings controls | Display is read-only; no time editor present; notification scheduling unchanged | **`DEFERRED — NOT TESTED`** |

### E. Brand and navigation invariants
| Check ID | Verification Scenario | Expected Result | Status |
|---|---|---|---|
| `PO-UXP1-E1` | Inspect `Home` voice CTA & `Quests` start CTA | Both remain emerald `#10B981` | **`DEFERRED — NOT TESTED`** |
| `PO-UXP1-E2` | Inspect bottom tab bar | 6 tabs in order (`Conversation`, `AiChat`, `Home`, `Vocab`, `Quests`, `Field`), `Conversation` default | **`DEFERRED — NOT TESTED`** |

---

## 7. Pre-Existing Scope & Limitation Disclosures

- No iOS Simulator or Android emulator/device (`adb` unavailable) exists on the Windows verification host; therefore all runtime visual checks (`PO-UXP1-A1`–`E2` and `DEV-01`–`DEV-04`) remain `DEFERRED — NOT TESTED` for PO execution.
- No live Gemini API evaluation (`SIT-LIVE-01`) was executed.
- No screenshots were captured (`screenshots/UX_P1/` was not created because no live device screenshots exist).
