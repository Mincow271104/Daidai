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

## 4. Physical-Device & Manual Verification Checklist (`DEFERRED — NOT TESTED`)

Per PO build policy, live native IPA/APK rendering checks were **not** executed during `UX-P1` and remain deferred until consolidated post-polish builds:

| Check ID | Visual / Runtime Verification Scenario | Status |
|---|---|---|
| `M-UXP1-01` | Tap & drag Chinese text selection in all 5 flows (`Home`, `Conversation` Me/Partner, `AiChat`, `FlashCard`, `ConfirmCard` primary + natural box) and inspect rendered foreground readability | **`DEFERRED — NOT TESTED`** |
| `M-UXP1-02` | Toggle Airplane Mode / Wi-Fi to confirm `OfflineNotice` offline + restored banner clears iPhone notch/Dynamic Island and Android status bar cleanly | **`DEFERRED — NOT TESTED`** |
| `M-UXP1-03` | Switch across all 6 bottom tabs on notched iPhone + Android edge-to-edge to verify consistent top clearance and no doubled bottom gap above tab bar | **`DEFERRED — NOT TESTED`** |
| `M-UXP1-04` | Open Settings after seeding/restoring `quest_time='21:45'` (or `'19:15'`) to verify read-only `(21:45)` label renders cleanly with no editor controls | **`DEFERRED — NOT TESTED`** |
| `M-UXP1-05` | Cold-launch app to verify `Conversation` remains default initial tab and `Home` mic / `Quests` start buttons retain `#10B981` emerald color | **`DEFERRED — NOT TESTED`** |

---

## 5. Pre-Existing Scope & Limitation Disclosures

- No live Gemini API evaluation (`SIT-LIVE-01`) or physical-device hardware check (`DEV-01`–`DEV-04`) was executed.
- No screenshots were captured (`screenshots/UX_P1/` was not created because no live device screenshots exist).
