# DaiDai 2.0 — UX-P1 Implementation Report (Visual Foundation, Contrast, Safe Areas & Settings Readback)

- **Package:** `UX-P1` (First package of Global UX Polish)
- **Code Branch & Commit SHA:** `feature/global-ux-polish-p1` @ [`e16ab086fa5005af625ccc2ecb60dd2a749d4a4a`](https://github.com/Mincow271104/Daidai/commit/e16ab086fa5005af625ccc2ecb60dd2a749d4a4a)
- **Base Code Baseline:** `fix/stage-e-streak-date-sentinel` @ [`f501d647fa05c4e04631bb0354fb11d544b0fc44`](https://github.com/Mincow271104/Daidai/commit/f501d647fa05c4e04631bb0354fb11d544b0fc44)
- **Ubuntu CI Evidence:** Run [`48524772712`](https://github.com/Mincow271104/Daidai/actions/runs/48524772712) (`completed`, `success`, 1m4s — `headSha: e16ab086fa5005af625ccc2ecb60dd2a749d4a4a`)
- **Audit Reference:** `docs/global-ux-audit-planning` @ [`b6c0099645f97d6d656755abedf6aaf39ebb4477`](https://github.com/Mincow271104/Daidai/commit/b6c0099645f97d6d656755abedf6aaf39ebb4477)

---

## 1. Purpose & Bound Product Owner Decisions

`UX-P1` stabilizes critical visual legibility, safe-area boundaries, live notification time readback, and lightweight design tokenization without altering core navigation, database schema, FSRS/learning logic, BYOK security, or notification scheduling.

Relevant approved decisions from [`Global_UX_PO_Decisions.md`](../decisions/Global_UX_PO_Decisions.md):
- **`PO-UX-01` (Preserved):** Keep `Conversation` as the cold-start default tab; `initialRouteName="Home"` is NOT added.
- **`PO-UX-04` (Implemented — Read-Only):** Dynamically read and display stored `quest_time` in `ApiKeySettingsModal`; no time picker, editor, or new setting control added.
- **`PO-UX-05` (Preserved in Tokens & Code):** Keep `#10B981` emerald for `Home` `VoiceButton` capture CTA and `Quests` start-practice CTA; standardize `#6366F1` as the primary brand accent.
- **`PO-UX-06` (Excluded):** Custom-field deletion remains out of Global UX Polish scope.
- **`PO-UX-02`, `PO-UX-03`, `PO-UX-07`:** Approved and intentionally deferred to `UX-P2`–`UX-P4`.

---

## 2. Summary of Implemented Changes (Before -> After)

### Task A — Selected Chinese Text Contrast (`UX-001`)
- **Before:** `src/components/ClickableSentence.tsx` applied static `charTextSelected: { color: '#FFFFFF' }` on every selected character while all 5 callers (`HomeScreen`, `ConversationScreen`, `AiChatScreen`, `FlashCard`, `ConfirmCard`) supplied pale pastel `highlightColor` values (`#EEF2FF`, `#E0E7FF`, `#D1FAE5`, `#FEF3C7`), producing ~1.1:1 unreadable white-on-pastel contrast. Moreover, default omitted `highlightColor` (`#6366F1`) with `#FFFFFF` yielded `4.47:1` (`< 4.5:1`).
- **After:** Added WCAG relative-luminance contrast helpers and semantic ink resolution (`resolveSelectedTextColor()`) in `src/theme/tokens.ts`, updated `ClickableSentence.tsx` to bind `isSelected && { color: resolvedSelectedTextColor }` (with optional `selectedTextColor` override prop and accessible default dark indigo `COLORS.primaryPressed` = `#4F46E5`, where `#FFFFFF` achieves `6.29:1`), and verified all 5 callers remain unchanged and achieve `8.15:1`–`14.30:1` contrast. Gestures, `PanResponder` char coordinates, `useScrollLockStore`, and floating pill actions remain untouched.

### Task B — Offline Notice & Six-Tab Safe Area Contract (`UX-006`)
- **Before:** `OfflineNotice.tsx` sat under `<SafeAreaProvider>` above `<NavigationContainer>` with fixed `paddingVertical: 6`, risking overlap under iOS notches / Android status bars; `HomeScreen`, `VocabScreen`, and `FieldScreen` omitted `edges={['top', 'left', 'right']}` on `<SafeAreaView>`, causing redundant bottom inset padding above the bottom tab bar unlike `ConversationScreen`, `AiChatScreen`, and `QuestScreen`. Also `OfflineNotice`'s `prevOfflineRef` update occurred after early return on recovery transition.
- **After:** `OfflineNotice.tsx` reads `useSafeAreaInsets()` and applies pure helper `computeOfflineNoticePadding(insets.top, insets.left, insets.right)` without altering `App.tsx` navigation tree order. `HomeScreen.tsx`, `VocabScreen.tsx`, and `FieldScreen.tsx` now standardize on `<SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>`.

### Task C — Read-Only Live `quest_time` Display (`UX-008`, `PO-UX-04`)
- **Before:** `ApiKeySettingsModal.tsx` hardcoded `'Nhắc ôn tập buổi tối (20:30)'`, even when `quest_time` in SQLite `app_settings` had a custom or backup-restored value such as `21:45`.
- **After:** Exported existing `parseQuestTime()` and added `formatQuestTimeLabel()` in `src/services/notifications.ts` (reusing the exact same regex/range fallback rules with zero schedule change). `ApiKeySettingsModal.tsx` reads `getSetting('quest_time')` inside `loadSettings()` whenever the modal opens and renders ``Nhắc ôn tập buổi tối (${questTimeDisplay})`` in read-only text.

### Task D — Lightweight Shared Design Tokens (`src/theme/tokens.ts`)
- **Created:** `src/theme/tokens.ts` exporting typed `COLORS` (`canvas`, `surface`, `surfaceSubtle`, `surfaceMuted`, `border`, `borderSubtle`, `textPrimary`, `textSecondary`, `textMuted`, `textPlaceholder`, `textOnDark`, `primary`, `primaryPressed`, `primarySoft`, `primaryBorder`, `primaryInkOnSoft`, `success`, `successDark`, `successSoft`, `successSoftHighlight`, `successBorder`, `successInkOnSoft`, `warning`, `warningSoft`, `warningInkOnSoft`, `danger`, `dangerDark`, `dangerSoft`, `dangerBorder`, `dangerInkOnSoft`), `getRelativeLuminance()`, `getContrastRatio()`, `resolveSelectedTextColor()`, and `computeOfflineNoticePadding()`.
- **Applied Conservatively:** Used directly in `src/theme/tokens.ts`, `ClickableSentence.tsx`, `OfflineNotice.tsx`, `App.tsx` (theme + tab bar + loading view), and root `safe` containers of `HomeScreen.tsx`, `VocabScreen.tsx`, and `FieldScreen.tsx` without mass-restyling unrelated components or altering `#10B981` capture CTAs.

---

## 3. Exact Files Changed (`feature/global-ux-polish-p1` @ `e16ab08`)

1. `src/theme/tokens.ts` *(new — 155 L)* — Shared color tokens, WCAG contrast helpers, OfflineNotice safe padding calculation.
2. `src/components/ClickableSentence.tsx` — High-contrast `resolvedSelectedTextColor`, `selectedTextColor` prop, accessible `COLORS.primaryPressed` default.
3. `src/components/OfflineNotice.tsx` — `useSafeAreaInsets()` top/horizontal safe clearance + `prevOfflineRef` transition fix.
4. `App.tsx` — Adopted `COLORS` in `NAV_THEME`, loading view, and tab bar tint tokens (preserved 6 tabs and `Conversation` default tab).
5. `src/screens/HomeScreen.tsx` — Added `edges={['top', 'left', 'right']}` and `COLORS.canvas`.
6. `src/screens/VocabScreen.tsx` — Added `edges={['top', 'left', 'right']}` and `COLORS.canvas`.
7. `src/screens/FieldScreen.tsx` — Added `edges={['top', 'left', 'right']}` and `COLORS.canvas`.
8. `src/services/notifications.ts` — Exported `parseQuestTime()` and `formatQuestTimeLabel()` without modifying schedule logic.
9. `src/components/ApiKeySettingsModal.tsx` — Loaded live `quest_time` via `getSetting('quest_time')` and formatted read-only display.
10. `tests/sit/helpers.mjs` — Added `src/theme/tokens.ts` to SIT TypeScript compilation list.
11. `tests/ux_p1_foundation_test.mjs` *(new — 203 L)* — Focused tests for `UX-P1` Tasks A, B, C, D and `PO-UX-01`/`04`/`05`.
12. `tests/run_all_tests.mjs` — Included `tests/ux_p1_foundation_test.mjs` in `npm test`.

---

## 4. Architecture Invariants Preserved & Limitations

- **Preserved:** 6-tab React Navigation layout (`Conversation` first), SQLite `user_version = 3` schema, FSRS calculations, BYOK `expo-secure-store` & SHA-256 quota fingerprints, `backupService.ts` 13-key restore semantics, notification routing/scheduling, and `#10B981` capture CTAs.
- **Limitations & Deferred Checks:** Windows CLI + Ubuntu CI verified contrast math, token integrity, safe-area helper logic, `quest_time` DB readback, TypeScript, and Expo config. Live iOS/Android rendering, physical notch/Dynamic Island visual overlap, and physical-device walkthrough remain **`DEFERRED — NOT TESTED`** until consolidated native builds post-Polish.
