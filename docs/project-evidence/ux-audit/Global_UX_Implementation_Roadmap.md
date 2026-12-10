# DaiDai 2.0 — Global UX Implementation Roadmap

**Target Code Baseline:** `fix/stage-e-streak-date-sentinel` @ [`f501d647fa05c4e04631bb0354fb11d544b0fc44`](https://github.com/Mincow271104/Daidai/commit/f501d647fa05c4e04631bb0354fb11d544b0fc44)
**Stage E Evidence Reference:** `docs/stage-e-streak-date-sentinel-evidence` @ [`7c9fc8a255df71caf2aa7408ed1dc6426c59833b`](https://github.com/Mincow271104/Daidai/commit/7c9fc8a255df71caf2aa7408ed1dc6426c59833b)
**Current Progress Status:** `UX-P1 IMPLEMENTED & CI-VERIFIED (e16ab08) — DEVICE CHECK DEFERRED; UX-P2/P3/P4 PENDING PO GO-AHEAD`
**Approved PO Policy Reference:** [`Global_UX_PO_Decisions.md`](../decisions/Global_UX_PO_Decisions.md) (`PO-UX-01`..`PO-UX-07`)

---

## 1. Non-Negotiable Architecture & Functional Invariants

All UX Polish packages (`UX-P1` through `UX-P4`) MUST preserve:
1. **Six-Tab React Navigation v7 Architecture** (`Conversation`, `AiChat`, `Home`, `Vocab`, `Quests`, `Field` in `App.tsx`) and existing notification routing targets (`Quests`, `Vocab`, `Home`).
2. **SQLite `user_version = 3` Schema & Data Compatibility:** Zero schema migrations, zero table/column changes, backward-compatible `app_settings` and 4-tuple vocabulary identity.
3. **Core Learning, FSRS, Quiz, & Analytics Logic:** `fsrs.ts`, `offlineQuiz.ts`, `dueQueries.ts`, `analyticsRepo.ts`, `pronunciationRepo.ts` calculations unchanged.
4. **Package 2 Security & BYOK Boundaries:** `expo-secure-store` isolation, SHA-256 quota ledger fingerprints, `x-goog-api-key` headers, non-sensitive `diagnostics.ts`, GPU Bearer token handling.
5. **Stage E Backup & Notification Semantics:** 13-key allowlisted `backupService.ts` restore override (`overwrittenSettings`), `last_streak_date` `''` sentinel/calendar check, `parseQuestTime()`, and FSRS conflict preservation.

---

## 2. Dependency-Ordered Implementation Packages

```mermaid
flowchart LR
  P0["PO Review & Decisions\n(PO-UX-01 .. PO-UX-07)"] --> P1["UX-P1: Critical Contrast,\nSafe Areas & Settings Parity"]
  P1 --> P2["UX-P2: Error Recovery,\nDelete Confirms & Voice/BYOK"]
  P2 --> P3["UX-P3: Modal Ergonomics,\nState Parity & Hub Links"]
  P3 --> P4["UX-P4: Cross-Tab Visual Harmony,\nMicrocopy & A11y Pass"]
  P4 --> GATE["Final Verification,\nConsolidated Native Builds (IPA+APK)\n& Physical Device Testing (DEV-01..04 + UX-020..024)"]
```

### Package `UX-P1` — Critical Contrast, Safe Areas, Notifications Readback & Shared Tokens *(Status: `IMPLEMENTED — AUTOMATED VERIFIED; DEVICE VERIFICATION DEFERRED` @ `e16ab08`, CI `48524772712`)*
- **User-Facing Objective:** Eliminate unreadable selected Chinese text (`UX-001`), prevent status-bar/notch overlap on offline banners and screen bottoms (`UX-006`), show accurate read-only live `quest_time` in Settings (`UX-008`, `PO-UX-04`), and establish lightweight shared design tokens (`src/theme/tokens.ts`) without touching business logic or recoloring emerald `#10B981` capture CTAs (`PO-UX-05`).
- **Implemented Scope & Target Files (`e16ab08`):**
  - Created `src/theme/tokens.ts` (`COLORS`, WCAG luminance/contrast resolver, `computeOfflineNoticePadding`) preserving `#FFFDF9`, `#6366F1`, `#4F46E5`, and `#10B981` roles.
  - Updated `src/components/ClickableSentence.tsx` (`resolvedSelectedTextColor`, `selectedTextColor` override, `COLORS.primaryPressed` default; verified across `HomeScreen.tsx`, `ConversationScreen.tsx`, `AiChatScreen.tsx`, `FlashCard.tsx`, `ConfirmCard.tsx`).
  - Updated `src/components/OfflineNotice.tsx` (`useSafeAreaInsets()`) and standardized `<SafeAreaView edges={['top', 'left', 'right']}>` in `HomeScreen.tsx`, `VocabScreen.tsx`, `FieldScreen.tsx` + tokens in `App.tsx`.
  - Updated `src/services/notifications.ts` (`parseQuestTime` + `formatQuestTimeLabel`) and `src/components/ApiKeySettingsModal.tsx` for read-only live `quest_time` display (strictly no time editor per `PO-UX-04`).
- **Explicit Exclusions Preserved:** `PO-UX-01` cold-start tab `Conversation` untouched; `PO-UX-02`, `PO-UX-03`, `PO-UX-07` deferred to `UX-P2`–`UX-P4`; `PO-UX-06` custom-field deletion excluded.
- **Verification Completed:** `UX-P1` suite (`3/3`), `npm test`, `npx tsc --noEmit`, `SIT-01`/`06`/`07`, Python GPU auth/concurrency, `expo-doctor` (`21/21`), and Ubuntu CI `48524772712` all passed. Physical-device rendering check remains deferred to post-polish device gate.

### Package `UX-P2` — Error Recovery, Destructive Confirmations & Voice/BYOK Hardening *(Status: `APPROVED DESIGN — PENDING IMPLEMENTATION`)*
- **User-Facing Objective:** Ensure no AI, STT, or save failure is ever silent, expose Settings directly from `AiChatScreen`, protect users from accidental 1-tap deletions, localize technical English schema errors, and close voice capture dead zones.
- **Exact Scope & Target Files:**
  - `src/screens/AiChatScreen.tsx`: Add header `settingsBtn` + `<ApiKeySettingsModal>`, `'Mở Cài đặt'` action on key/quota alert, user-visible feedback on `handleVoiceTranscribe`/`handleSubmitNegativeFeedback`/`handleSaveToVocab` failures, `ensureOnline` + Cancel + `<500ms` guard on mic recording.
  - `src/screens/ConversationScreen.tsx`: Surface actionable `Alert.alert` / `'Mở Cài đặt'` in `processAndTranslateAudio` `catch` (`UX-003`).
  - `src/components/NativeFeedbackModal.tsx` & `src/components/WordContextModal.tsx`: Show visible error alerts instead of `console.warn`-only catches; map technical validation strings cleanly at UI alert boundaries (`UX-015`).
  - `src/components/VoiceButton.tsx`, `src/screens/HomeScreen.tsx`, `src/components/SpeakPractice.tsx`: Fix `<500ms` transient file cleanup + short-clip hint (`UX-005`) and handle missing device metering safely without false `no_speech` errors.
  - Confirmation `Alert.alert` on destructive deletes in `VocabScreen.tsx`, `ConversationScreen.tsx`, `AiChatScreen.tsx`, `ApiKeySettingsModal.tsx`, `DialogueModal.tsx` (per **`PO-UX-03`**).
- **Explicit Exclusions:** Do NOT alter `diagnostics.ts` ring-buffer schema, `cleanupTransientAudioFile` contract, or `validators.ts` thrown errors tested by Package 3/5 unit tests.
- **Dependencies:** `UX-P1` + **`PO-UX-03`**.
- **Acceptance Criteria:**
  1. Triggering `ConversationScreen` / `AiChatScreen` voice or text flows with zero keys shows clear Settings action (`⚙️`).
  2. `SpeakPractice` cleans up `<500ms` audio files and does not record `0%` `no_speech` when metering telemetry is unavailable.
  3. Every permanent delete button prompts confirmation before mutating SQLite/SecureStore.
- **Regression & Rollback:** Run `npm test` (especially `package3`, `package4`, `SIT-02`, `SIT-04`, `SIT-05`), Python GPU auth/concurrency tests, and add focused Node unit assertions for `<500ms` & missing-metering cleanup if appropriate.

### Package `UX-P3` — Modal Ergonomics, Nested Modal Safety & Domain/Vocab/Quest Parity *(Status: `APPROVED DESIGN — PENDING IMPLEMENTATION`)*
- **User-Facing Objective:** Fix modal keyboard coverage, remove iOS-risky nested `<Modal>` stacking, add back-navigation & offline safety to Roleplay, and eliminate state/label glitches in `FieldScreen`, `VocabScreen`, `FlashCard`, and `QuestScreen`.
- **Exact Scope & Target Files:**
  - `src/components/WordContextModal.tsx`: Un-nest `<TopicPickerModal>` from `<WordContextModal>`'s `<Modal>` and prevent full-sheet height collapse during `"Phân tích sâu với AI"` (`UX-012`).
  - `src/components/DialogueModal.tsx` & `src/screens/QuestScreen.tsx`: Add Back button in `in_dialogue`, fix `modalTitle` truncation & `characterRoleWrapper` wrapping, add `ensureOnline()` on AI scenario creation/run, wire `QuestScreen` quick scenario chips to `initialScenarioId`/`openCreateCustom` (`UX-011`, `UX-013`).
  - Add `<KeyboardAvoidingView>` to `DialogueModal.tsx`, `NativeFeedbackModal.tsx`, `MoveTopicModal.tsx`, `FieldScreen.tsx` add-field modal (`UX-014`).
  - `src/screens/QuestScreen.tsx`: Separate `'error'` vs `'empty'` `SessionStatus`, surface `refreshCounts()` failure, replace raw `${field}` on L429 with `getField(field).label`.
  - `src/components/FlashCard.tsx`: Use `getField(category).label` in `getCategoryLabel()` (`UX-009`).
  - `src/screens/FieldScreen.tsx`: Restrict `isTermAdded()` to `scope === 'domain'` 4-tuple check matching `handleAddTerm` (`UX-009`).
  - `src/screens/VocabScreen.tsx`: Expose Bookmark (`favorites`) filter toggle per approved **`PO-UX-07`**.
- **Explicit Exclusions:** Custom-field deletion is **explicitly excluded (`PO-UX-06`)**; do NOT modify FSRS scoring math.
- **Dependencies:** `UX-P2` + **`PO-UX-06`**, **`PO-UX-07`**.
- **Acceptance Criteria:**
  1. `WordContextModal` topic picker opens smoothly without nested `<Modal>` rendering; all 4 form modals keep inputs visible above software keyboard.
  2. Custom fields display human labels in `QuestScreen` and `FlashCard`; `FieldScreen` does not mark a `communication`-only term as saved in `domain`.
  3. `QuestScreen` quick scenario chips open the corresponding roleplay item or custom form directly.
- **Regression & Rollback:** Run full `npm test` + `SIT-03`, `SIT-07`, `tsc`, `expo-doctor`.

### Package `UX-P4` — Cross-Tab Visual Harmony, Microcopy Cleanup & Accessibility Pass *(Status: `APPROVED DESIGN — PENDING IMPLEMENTATION`)*
- **User-Facing Objective:** Unify headers, bottom-sheet transitions, margins, button/icon rules (`PO-UX-02`: consistent Vietnamese labels + `home` icon for `Home`; `PO-UX-05`: `#6366F1` primary action harmonization preserving `#10B981` capture CTAs), Split-Screen ergonomics, `QuestCard` post-answer scroll visibility, and add baseline `accessibilityRole`/`accessibilityLabel`/`accessibilityState` attributes across all 6 tabs and modals.
- **Exact Scope & Target Files:**
  - `App.tsx` & all 6 screen headers: Unify header height/padding/title weight, align `Kho từ` / `Ngành nghề` labels & initial launch tab per **`PO-UX-01`**, **`PO-UX-02`**.
  - Unify bottom-sheet modals (`ApiKeySettingsModal`, `FieldPickerModal`, `TopicPickerModal`, `WordContextModal`) to `animationType="slide"`, unify `HomeScreen` `16px` horizontal gutters, unify `#6366F1` vs `#4F46E5` usage per **`PO-UX-05`**.
  - Clean duplicate text symbols (`VoiceButton.tsx:148`, `ConversationScreen.tsx:930`, `DialogueModal.tsx:595,614–618`), refine Split-Screen Partner bilingual label + Cancel mic pill (`UX-018`), persist saved card visual indicator in `AiChatScreen` + use `activeSessionIdRef.current` in `ConversationScreen:316` (`UX-016`).
  - Ensure `QuestScreen` scrolls smoothly or keeps `QuestCard` FSRS rating bar visible (`UX-021`), and add `accessibilityRole`/`accessibilityLabel`/`accessibilityState` + `stopPropagation()` cleanups (`UX-019`).
- **Explicit Exclusions:** Zero visual dark-mode addition, zero new tabs or analytics metrics, zero live Gemini eval changes.
- **Dependencies:** `UX-P3` + **`PO-UX-01`**, **`PO-UX-02`**, **`PO-UX-05`**.
- **Acceptance Criteria:**
  1. All 6 screens share consistent header chrome, `16px` gutters, safe-area rules, and bottom-sheet `slide` transitions.
  2. All icon-only controls across tabs/modals carry non-empty `accessibilityLabel` and `accessibilityRole`.
  3. Full static & automated regression suite (`npm test`, Python suites, `tsc`, `expo-doctor`, `expo config --type public`, Ubuntu CI) passes cleanly.

---

## 3. Consolidated Post-Polish Verification & Build Gate

After **stop gate verification of `UX-P1`..`UX-P4`**:
1. Run full automated suite locally and on Ubuntu CI (`npm test`, `test_gpu_auth.py`, `test_gpu_server_concurrency.py`, `tsc`, `expo-doctor`, `expo config`, secret scan).
2. Re-enable/execute final iOS IPA (`build-ios.yml`) and EAS Android preview APK build (`eas build --platform android --profile preview`).
3. Execute combined physical-device regression covering **`DEV-01`–`DEV-04` + `UX-020`–`UX-024`** (including compact screen sizes, VoiceOver/TalkBack spot-check, audio preset benchmark, and real screenshots).
4. Record screenshots and physical-device sign-off in `docs/project-evidence/screenshots/` before final Master's submission.
