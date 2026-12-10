# DaiDai 2.0 — Global UX Audit Report

**Repository:** https://github.com/Mincow271104/Daidai
**Audited Code Baseline:** `fix/stage-e-streak-date-sentinel` @ [`f501d647fa05c4e04631bb0354fb11d544b0fc44`](https://github.com/Mincow271104/Daidai/commit/f501d647fa05c4e04631bb0354fb11d544b0fc44)
**Latest Stage E Evidence:** `docs/stage-e-streak-date-sentinel-evidence` @ [`7c9fc8a255df71caf2aa7408ed1dc6426c59833b`](https://github.com/Mincow271104/Daidai/commit/7c9fc8a255df71caf2aa7408ed1dc6426c59833b)
**Audit Branch:** `docs/global-ux-audit-planning`
**Audit Date:** 2026-12-10
**Methodology Scope:** **Source Inspection & Architecture Reconciliation Only (`NO IMPLEMENTATION`, `NO RUNTIME DEVICE LAUNCH`)**

---

## 1. Executive Summary, Scope & Limitations

### 1.1 Purpose
DaiDai 2.0 has completed Packages 1–5 and Stage E system integration testing (`SIT-01`..`SIT-08`, `SIT-06B`, Python GPU suites, and Ubuntu CI Run `48496083929`). Before entering the consolidated Global UX Polish implementation phase and final iOS IPA / Android APK builds, this audit inspects every screen, modal, shared UI component, store, and user-facing service boundary at exact commit `f501d647fa05c4e04631bb0354fb11d544b0fc44`.

### 1.2 Baseline & Branch Topology Note
- `fix/stage-e-streak-date-sentinel` (`f501d64`) holds the verified application source code (`App.tsx`, `src/`, `assets/`), whereas academic evidence (`docs/project-evidence/`) resides on the separated documentation branch `docs/stage-e-streak-date-sentinel-evidence` (`7c9fc8a`).
- Per Product Owner confirmation, `docs/global-ux-audit-planning` is branched from `7c9fc8a255df71caf2aa7408ed1dc6426c59833b` so that the four new `ux-audit/` deliverables and the `Project_Evidence_Index.md` update coexist cleanly with valid relative links while auditing code from `f501d64`.

### 1.3 Audit Method & Honesty Boundaries
- **Verification Labels Used Throughout:**
  - `INSPECTED IN SOURCE`: Directly verified in `App.tsx`, `src/screens/*.tsx`, `src/components/*.tsx`, `src/hooks/useRecorder.ts`, `src/store/*.ts`, `src/constants/*.ts`, `src/services/*.ts`, and `src/database/*.ts` at `f501d64`.
  - `NEEDS RUNTIME VERIFICATION`: Behavior suspected from source patterns that cannot be proven without live iOS/Android rendering, touch gestures, or hardware audio.
  - `NOT INSPECTED — REQUIRES DEVICE VERIFICATION`: Physical-device screenshots, keyboard heights, notch/Dynamic Island clearance, and VoiceOver/TalkBack focus traversal were **not** executed in this CLI phase (`Package_1`–`Package_5` screenshot READMEs confirm screenshots remain `NOT CAPTURED`).
- **Key Summary:** DaiDai's core learning, offline-quiz, security, and backup features are functionally strong, but its rapid 5-package evolution left **1 P0 contrast defect**, **8 P1 usability/safety gaps**, and **10 P2 cross-screen consistency & accessibility gaps**, plus **5 runtime hypotheses** to check once built.

---

## 2. Complete Screen & Shared Component Inventory (`INSPECTED IN SOURCE`)

### 2.1 Application Shell & Navigation (`App.tsx`, `OfflineNotice.tsx`)
- **Structure (`App.tsx:100–213`):** `<SafeAreaProvider>` → `<StatusBar style="dark" />` → `<OfflineNotice />` → `<NavigationContainer>` → React Navigation v7 `<Tab.Navigator>` with 6 bottom tabs:
  1. `Conversation` (`Hội thoại`, `message-circle`) — *de facto cold-start screen (`initialRouteName` omitted)*
  2. `AiChat` (`Trợ lý AI`, `message-square`)
  3. `Home` (`Học tập`, `mic`)
  4. `Vocab` (`Kho từ`, `book-open`)
  5. `Quests` (`Bài tập`, `award`)
  6. `Field` (`Ngành nghề`, `briefcase`)
- **Technical Constraints Relevant to UX:** Startup executes `initDatabase()`, `ensureGeminiKeysInitialized()`, `useFieldStore.getState().load()`, notification permission/sync, and `createNotificationResponseRouter()` (`App.tsx:53–88`). All 6-tab routes and notification targets (`Quests`, `Vocab`, `Home`) must remain unchanged.

### 2.2 Six-Tab Screen Inventory

| Tab / Route | Purpose & Primary Goal | Key User Actions & Displayed Data | Entry / Exit Routes | States (`Loading / Empty / Error / Disabled / Success`) | Shared Components Used | UX / Technical Constraints |
|---|---|---|---|---|---|---|
| **1. `Conversation`** (`ConversationScreen.tsx`, 2066 L) | Real-time bilingual workplace interpreter (`Tôi nói` VI/EN ↔ `Họ nói` zh-TW) + face-to-face inverted Split-Screen. | Record me/partner mic (VAD 1.5s), toggle `Lịch sự`/`Thân mật` register, toggle Split-Screen, tap words to inspect, save sentences/terms, report unnatural phrasing (`Góp ý bản xứ`), manage up to 5 sessions, open Settings/Field. | Default launch tab; opens `FieldPickerModal`, `WordContextModal`, `NativeFeedbackModal`, `ApiKeySettingsModal`, History sheet. | Loading (`processingBubble`); Empty (`emptyBox` callout); **Missing visual Error alert/banner (`UX-003`)**; Disabled (`disabled={isProcessing}`); Success (Haptics + bubble appended). | `ClickableSentence`, `WordContextModal`, `FieldPickerModal`, `NativeFeedbackModal`, `ApiKeySettingsModal`, `useRecorder`. | Dual-pass architecture (Pass 1 instant, Pass 2 background enrichment persisted via `updateConversationMessageAnalysis`); transient audio deleted in `finally`; max 5 sessions pruned in SQLite. |
| **2. `AiChat`** (`AiChatScreen.tsx`, 1904 L) | Contextual Taiwanese Mandarin tutor supporting `Flash` vs `Reasoning` modes and user-correction learning. | Switch `Flash`/`Reasoning`, type or dictate prompt, expand/collapse `Reasoning` sections (`thought`, `variations`, `vocab`, `culture`), tap Chinese text for lookup, rate `Chuẩn`/`Chưa chuẩn` (opens correction modal), save card to `communication` vocab, manage 5 sessions. | Tab 2; **missing Settings button (`UX-002`)**; opens `WordContextModal`, History & Feedback centered modals. | Loading (`loadingRow` + mic spinner); Empty (`emptyWrap`); Error (`Alert` on chat send, **silent on voice/feedback/save `UX-003`**); Disabled (`sendBtnDisabled`, `micBtn`); Success (2.5s top toast). | `ClickableSentence`, `WordContextModal`, `useRecorder`. | Persists `ai_chat_mode` in `app_settings`; `sendAiChatMessage` uses rolling 4-msg history + top 4 relevant `ai_chat_feedback` entries; save button stays `+` (`UX-016`). |
| **3. `Home`** (`HomeScreen.tsx`, 620 L) | Quick voice/paste phrase capture, extraction of sentences (`communication`) & domain terms (`domain`), and recent item review. | Switch field badge, open Settings, tap circular green mic (`VoiceButton`), paste clipboard text, review/edit/select in `ConfirmCard`, tap recognized zh-TW words, view newly added or top 3 recent `FlashCard`s. | Tab 3 (`Học tập`); notification route for `quota_warning`; opens `FieldPickerModal`, `ApiKeySettingsModal`, `WordContextModal`, `ConfirmCard`. | Loading (`processingRow` + spinner); Empty (`emptyText`); Error (`Alert` w/ `'Mở Cài đặt'` on key errors); Disabled (`VoiceButton` / `pasteSubmitBtn`); Success (Mascot `eureka` + Haptics + smart notification schedule). | `Mascot`, `VoiceButton`, `ConfirmCard`, `ClickableSentence`, `FlashCard`, `WordContextModal`, `FieldPickerModal`, `ApiKeySettingsModal`. | `VoiceButton` drops `<500ms` before `HomeScreen`'s `'Ngắn quá'` branch (`UX-005`); `SafeAreaView` missing `edges` (`UX-006`). |
| **4. `Vocab`** (`VocabScreen.tsx`, 634 L) | Organize, search, filter, practice pronunciation, and manage saved `Giao tiếp` vs `Chuyên ngành` vocabulary. | Switch `Giao tiếp`/`Chuyên ngành`, tap stat filter tiles (`Tất cả`, `Chưa đến hạn`, `Cần ôn`), scroll/create/long-press-delete topics, search EN/TW/Pinyin/VI (diacritic-insensitive), bookmark, move scope/topic, expand inline pronunciation practice, delete item. | Tab 4 (`Kho từ`); notification route for `morning_phrase`; opens `TopicPickerModal`, `MoveTopicModal`, `ApiKeySettingsModal`, `FlashCard` -> `SpeakPractice` / `WordContextModal`. | Loading (`ActivityIndicator`); Empty (`emptyText` search vs scope-empty); Error (`console.warn` only on load); Success (Haptics + count refresh); **`filter === 'favorites'` unreachable (`UX-007`)**; **1-tap delete (`UX-004`)**. | `FlashCard`, `TopicPickerModal`, `MoveTopicModal`, `ApiKeySettingsModal`. | Refreshes `useVocabularyStore` on delete so `Home`/`Field` stay synced (`SIT-07`); `SafeAreaView` missing `edges` (`UX-006`). |
| **5. `Quests`** (`QuestScreen.tsx`, 1185 L) | Offline-first FSRS spaced-repetition quiz hub, roleplay launchpad, streak display, and analytics/backup entry. | Switch `Giao tiếp`/`Chuyên ngành`, inspect due/not-due/total counts & progress bar, start due quiz or old-word review, answer `MCQ`/`listen`/`fill_blank`/`reorder`/`self_check` w/ 30s timer, rate FSRS (`Khó`/`Tốt (Tiếp)`/`Dễ` or 4-button `self_check`), launch `DialogueModal`, open `AnalyticsBackupModal` or `ApiKeySettingsModal`. | Tab 5 (`Bài tập`); notification target for `evening_quest` & `streak_saver`; opens `DialogueModal`, `AnalyticsBackupModal`, `ApiKeySettingsModal`. | Loading (`status='loading'`); Empty (`status='empty'`); **simultaneous Error + Empty state (`UX-010`)**; Hub `refreshCounts` errors unshown; Success (`status='complete'` score + streak update). | `Mascot`, `QuestCard`, `DialogueModal`, `AnalyticsBackupModal`, `ApiKeySettingsModal`. | `buildOfflineReviewSessionQuests()` makes zero network calls; backup restore reloads `useFieldStore`, `useVocabularyStore`, and `syncAllSmartNotifications()` (`SIT-07`); displays raw `field` key on L429 (`UX-009`). |
| **6. `Field`** (`FieldScreen.tsx`, 759 L) | Select/pin industry domain, create custom industries, and discover/save AI-suggested domain terms without duplicates. | Add custom industry (`Thêm ngành`), tap field chip, star-pin/unpin field, fetch 8 new AI term suggestions excluding saved & prior-batch terms, save term into `domain` vocab + auto-created field topic, open Settings. | Tab 6 (`Ngành nghề`); opens `showAddFieldModal`, `ApiKeySettingsModal`. | Loading (`ActivityIndicator` + `'Đang tìm thuật ngữ tiêu biểu...'`); Empty (`Bấm "Lấy từ khác"...`); Error (`Alert.alert` on suggest/add failure); Disabled (`addedTerms` `"Đã lưu"`); Success (Haptics + badge change). | `ApiKeySettingsModal`. | `isTermAdded()` checks all scopes (`OR`) while `handleAddTerm` checks `domain` 4-tuple (`UX-009`); `showAddFieldModal` omits `KeyboardAvoidingView` (`UX-014`); `SafeAreaView` omits `edges` (`UX-006`). |

### 2.3 Shared Component & Hook Inventory (`src/components/*.tsx`, `src/hooks/useRecorder.ts`)
- **`Mascot.tsx` (112 L):** Renders `assets/daidai.png` circular avatar + animated bounce/shake/tilt by `MascotState` + optional speech bubble (`idle`, `listening`, `processing`, `eureka`, `confused`, `sleeping`, `teaching`). Used in `HomeScreen`, `QuestScreen`.
- **`VoiceButton.tsx` (244 L):** Primary circular emerald mic (`124px`), pulse ring while recording, `duration` counter, and `'✕ Hủy / Nói lại'` pill (`UX-005`, `UX-017`). Used in `HomeScreen`.
- **`ConfirmCard.tsx` (641 L):** Scrollable card reviewing analyzed sentences + editable English input + clickable zh-TW + native expression callout + interactive `TopicPickerModal` + per-sentence & per-term selection checkboxes. Used in `HomeScreen`.
- **`ClickableSentence.tsx` (656 L):** Splits text via chunks/`Intl.Segmenter('zh-TW')`/Latin regex, handles tap-word & long-press drag selection via `PanResponder` + `useScrollLockStore`, shows dark floating pill (`Nghe` / `Tra nghĩa`). **Contains P0 `UX-001` white-on-pastel contrast bug**.
- **`WordContextModal.tsx` (674 L):** Bottom sheet (`animationType="fade"`) showing local/AI lookup (`WordContextExplanation`), Pinyin, in-context VI/EN, general meaning, example, deep AI trigger, topic selector (**nests `<TopicPickerModal>` inside `<Modal>`, `UX-012`**), and save button.
- **`FlashCard.tsx` (272 L):** Vocabulary card (compact mode in `Home`, full mode in `Vocab`) with topic/category pill (**`getCategoryLabel()` misses custom fields `UX-009`**), clickable zh-TW, speaker CTA, inline `<SpeakPractice>` toggle, and external `footer` slot.
- **`SpeakPractice.tsx` (856 L):** Inline pronunciation drill with character-by-character Pinyin preview/radar (`correct`/`warning`/`error`), TTS per character, score pill, ASR/Pinyin limitation notice, last 5 attempts trend (`pronunciationRepo`), record/cancel controls (**metering `no_speech` & `<500ms` cleanup gap `UX-005`**).
- **`QuestCard.tsx` (1086 L):** Animated card supporting 7 quiz kinds (`en_to_tw`, `tw_to_vi`, `listen_to_tw`, `listen_to_vi`, `fill_blank`, `reorder`, `self_check`), 30s timer, per-option TTS after reveal, and FSRS rating bar (`Hard`/`Good`/`Easy` or 4-button on `self_check`; `Again` -> `'Tiếp tục'` on incorrect).
- **`DialogueModal.tsx` (1301 L):** 3-stage roleplay sheet (`select_scenario` -> `in_dialogue` -> `recap`) supporting prebaked 0-token scenarios, AI-generated custom scenarios cached in SQLite, role tags (`resolveTurnRoles`), inline `SpeakPractice` on right answers, naturalness feedback card, and recap expression saving (`UX-011`, `UX-013`, `UX-014`).
- **`AnalyticsBackupModal.tsx` (268 L):** Bottom sheet (`animationType="slide"`) showing factual `total`/`due`/`notDue` cards, 7d/30d active days, weakest-topic CTA (`>= 3` threshold), topic progress, missed words, SHA-256 JSON export & restore (`overwrittenSettings` summary).
- **`ApiKeySettingsModal.tsx` (1062 L):** Bottom sheet (`animationType="fade"`) housing `autoSpeak` switch, 3 smart notification switches (**hardcoded `20:30` label `UX-008`**), multi-key BYOK list with masked keys, RPM/RPD quota bars & timers (**1-tap delete `UX-004`**), Local GPU URL + SecureStore Bearer token inputs + connection status, and 50-entry RAM diagnostics viewer.
- **`FieldPickerModal.tsx` (239 L):** Bottom sheet (`animationType="fade"`) listing `FIELDS` + `customFields` (`getUserCustomFields`) with check selection. Does not show pinned status.
- **`TopicPickerModal.tsx` (565 L):** Bottom sheet (`animationType="fade"`) for selecting, creating, or deleting custom topics + AI-suggested topic banner.
- **`MoveTopicModal.tsx` (538 L):** Centered dialog (`fade`) moving a `VocabularyItem` across `communication`/`domain` scopes and topics (`UX-014` missing `KeyboardAvoidingView`).
- **`NativeFeedbackModal.tsx` (449 L):** Bottom sheet (`slide`) capturing Taiwanese native correction phrase + optional voice recording copied to `documentDirectory` + playback (**`UX-003` silent STT catch, `UX-014` missing `KeyboardAvoidingView`**).
- **`OfflineNotice.tsx` (72 L):** Top status bar banner (`UX-006` sits outside safe area).
- **`useRecorder.ts` (326 L):** Expo Audio wrapper enforcing `RecordingPresets.HIGH_QUALITY`, `-38 dB` / `1500 ms` silence auto-stop, `60 s` duration cap, and `claimRecordingStop()` single-stop convergence.

---

## 3. Cross-Screen Audit Findings by Dimension

### 3.1 Information Architecture & Navigation
- **Strong Core Separation:** All 6 tabs map to coherent jobs (real-time translation, AI tutor, phrase capture, vocab library, FSRS + roleplay practice, domain tuning). No new tabs are needed or advisable.
- **Cold-Start Tab Question (`UX-024`, `PO-UX-01`):** `App.tsx:108` omits `initialRouteName`, causing the app to launch onto `Conversation` rather than `Home` (`Học tập`), even though `Home` sits in the center slot (#3) and holds the mascot dashboard.
- **Locked In-Modal Navigation (`UX-013`, `UX-011`):** `DialogueModal` has no Back button during `in_dialogue` to pick another scenario without closing; `QuestScreen` quick scenario chips ignore which chip was tapped.
- **Missing Settings Entry on `AiChat` (`UX-002`):** 5/6 tabs expose `ApiKeySettingsModal` in the top-right header; `AiChat` omits it entirely while BYOK error alerts explicitly tell the user to tap `⚙️` on the top bar.

### 3.2 Visual Hierarchy & Layout
- **Safe-Area Split (`UX-006`):** `OfflineNotice` overlays system status-bar/notch space (`App.tsx:102`), while `Home`, `Vocab`, and `Field` apply redundant bottom safe-area padding above the tab bar.
- **Horizontal Margin & Card Grid Drift (`UX-017`):** `HomeScreen` mixes `16px` (`screenHeader`, `actionsRow`, `ConfirmCard`), `20px` (`transcribedBox`, `pasteContainer`, `recentList`), and `22px` (`sectionTitle`), whereas `Vocab`, `Quests`, and `Field` align consistently at `16px`.
- **Keyboard Overlap Risk (`UX-014`):** 4 form modals (`DialogueModal`, `NativeFeedbackModal`, `MoveTopicModal`, `FieldScreen` add-field modal) lack `KeyboardAvoidingView`.
- **Stacked Empty/Error & Long Quiz Cards (`UX-010`, `UX-021`):** `QuestScreen` can show `errorBox` and `empty` state at once; `QuestCard` expands post-answer without scrolling down to reveal the FSRS rating bar on compact screens.

### 3.3 Typography & Multilingual Readability
- **Strong zh-TW / Pinyin / Vietnamese Scale:** Traditional Chinese sizes (`20–32px`, `800` weight) and tabular Pinyin/stats (`tabular-nums` in `ApiKeySettingsModal`) provide good legibility across scripts.
- **Severe Contrast Bug (`UX-001`):** `ClickableSentence.charTextSelected` renders `#FFFFFF` text on `#EEF2FF` / `#E0E7FF` / `#D1FAE5` / `#FEF3C7` highlights across 5 user flows.
- **Truncation Guards Missing in Modal Headers (`UX-013`):** `DialogueModal` `modalTitle` (`:330`) and `AnalyticsBackupModal` `title` (`:97`) lack `flex: 1` / `numberOfLines={1}`, risking overflow when a custom scenario title or translated title grows long.

### 3.4 Colors, Icons & Component Consistency
- **Empirical Palette Foundation:** Built cleanly on warm paper `#FFFDF9`, crisp `#FFFFFF` cards, `#E2E8F0` borders, `#0F172A`/`#64748B` slate typography, and `#6366F1` primary indigo (209 refs).
- **Drift Areas (`UX-017`):** Secondary indigo `#4F46E5` appears inconsistently (32 refs on `AiChat`, `Field`, `AnalyticsBackupModal`); header backgrounds alternate between `#FFFDF9` transparent and `#FFFFFF` bordered; settings buttons vary across 3 shapes/sizes; bottom sheets split between `slide` and `fade`; duplicate text symbols (`✕`, `→`) appear alongside Feather `x-circle` and `arrow-right` icons.

### 3.5 Interaction, Feedback & Destructive Safety
- **Silent Failure Loops (`UX-003`):** `ConversationScreen` audio translation catch (`:383`) produces no visible error UI; `AiChat` voice transcribe/save/feedback catches fail silently.
- **1-Tap Permanent Deletes (`UX-004`):** Deleting vocab items, clearing conversations, deleting sessions, deleting API keys, and deleting custom scenarios all lack confirmation dialogs.
- **Voice Short-Clip Dead Code (`UX-005`):** `VoiceButton` swallows `<500ms` clips before `HomeScreen`'s `'Ngắn quá...'` handler can run; `SpeakPractice` drops `<500ms` clips without deleting temp `.m4a` files and marks missing-metering clips as `0%` `no_speech`.
- **Save State & Unreachable Filter (`UX-007`, `UX-016`):** `AiChatScreen` `+` button never reflects saved state; `VocabScreen` has working `filter === 'favorites'` logic with no chip to activate it.

### 3.6 Content & Microcopy
- **Naming Drift:** `Kho từ` vs `Kho từ vựng`; `Ngành nghề` vs `Chuyên ngành`.
- **Hardcoded & Technical Leaks (`UX-008`, `UX-009`, `UX-015`, `UX-018`):** Settings modal hardcodes `(20:30)` regardless of `quest_time`; `QuestScreen:429` and `FlashCard:24` can render raw keys (`it`, `cf_...`); schema validation exceptions show raw English technical messages in Vietnamese alerts; Split-Screen Partner displays Vietnamese `'Đối tác'` next to Traditional Chinese controls.

### 3.7 Accessibility & Practical Usability
- **0 Accessibility Attributes (`UX-019`):** Neither `App.tsx`, nor any of the 6 screens or 16 components defines `accessibilityLabel`, `accessibilityRole`, or `accessibilityState`.
- **Small Visual Targets & Nested Pressables:** Header icon buttons (`30–32px`) rely on `hitSlop`, and nested `<Pressable>` controls exist in `FieldScreen:326`, `TopicPickerModal:249`, `ConversationScreen:1059`, `VocabScreen:157`, and `QuestCard`.

### 3.8 State Completeness & Resilience
- **Cross-Tab Store Sync (`SIT-07`):** Fixed in Stage E for vocabulary/field reloads and post-restore notification sync.
- **Remaining Edge Gaps:** `FieldScreen.isTermAdded` disagrees with `handleAddTerm` (`domain` vs all scopes); `ConversationScreen:316` uses `activeSessionId` state instead of `activeSessionIdRef.current`; `WordContextModal` stacks `<TopicPickerModal>` inside another `<Modal>` (`UX-012`).

---

## 4. Runtime / Device Verification Gaps & Risk Assessment

1. **Uninspected at Runtime (`NOT INSPECTED — REQUIRES DEVICE VERIFICATION`):**
   - Visual notch/status-bar overlap of `OfflineNotice` (`UX-006`) and tab-bar font scaling (`UX-024`) across compact iOS/Android viewports.
   - `QuestCard` FSRS rating bar scroll fold visibility (`UX-021`).
   - `ClickableSentence` floating pill boundary clipping & scroll-lock handoff inside lists (`UX-022`).
   - Nested `<Modal>` presentation (`WordContextModal` + `TopicPickerModal`, `UX-012`), Android hardware Back button dismissal (`UX-020`), and keyboard overlap across form modals (`UX-014`, `UX-023`).
   - Audio playback / recording session coexistence (`NativeFeedbackModal` `createAudioPlayer` + `expo-speech` + `useRecorder`) and device VoiceOver/TalkBack audit (`DEV-01`–`DEV-04`).
2. **Overall Risk Assessment:**
   - **Low Regression Risk Items:** Contrast fix (`UX-001`), safe-area standardization (`UX-006`), Settings gear in `AiChat` (`UX-002`), confirmation alerts (`UX-004`), header/bottom-sheet alignment (`UX-017`), error feedback (`UX-003`, `UX-015`), `KeyboardAvoidingView` (`UX-014`), accessibility metadata (`UX-019`).
   - **Medium Regression Risk Items (Require Careful Regression Tests):** Voice `<500ms` / metering fallback changes (`UX-005` — must keep `SIT-05` transient file cleanup & VAD intact) and un-nesting `TopicPickerModal` from `WordContextModal` (`UX-012` — must test topic selection & save flow on iOS/Android).
