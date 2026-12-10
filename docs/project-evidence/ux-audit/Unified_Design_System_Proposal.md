# DaiDai 2.0 — Unified Design System Proposal

> **PROPOSAL ONLY — NOT APPROVED IMPLEMENTATION DIRECTION.**
> This document synthesizes a coherent visual, interaction, and accessibility system grounded strictly in DaiDai 2.0's existing codebase at commit [`f501d647fa05c4e04631bb0354fb11d544b0fc44`](https://github.com/Mincow271104/Daidai/commit/f501d647fa05c4e04631bb0354fb11d544b0fc44). Unresolved product/visual choices are marked **`PO DECISION REQUIRED`** for owner sign-off before coding.

---

## 1. Design Principles & Product Feel

Grounded in DaiDai's existing warm-pastel aesthetic (`#FFFDF9` paper canvas, `#6366F1` indigo accent, rounded `14–24px` surfaces, and expressive `DaiDai 呆呆鸚` parrot mascot):
1. **Calm Field Clarity:** High-contrast Traditional Chinese (`zh-TW`) comes first on bright, distraction-free cards; metadata (Pinyin, Vietnamese, English) steps down cleanly by weight and tone.
2. **Safe & Honest Feedback:** Long AI/STT work shows clear progress; failures explain *what* happened and *how to recover* (Settings gear, Retry, Offline notice); destructive deletes require explicit intent.
3. **Predictable Native Ergonomics:** Consistent headers, bottom-sheet motion (`slide`), centered dialogs (`fade`), keyboard avoidance on every text form, and reliable safe-area clearance.
4. **Multilingual Legibility Without Clipping:** Layouts accommodate concise `zh-TW` characters alongside longer Vietnamese labels and technical English tokens without colliding or truncating critical controls.

---

## 2. Semantic Color Roles (Empirical Baseline -> Proposed Tokens)

### Current Inconsistency Observed (`INSPECTED IN SOURCE`)
- Across UI `.tsx` files, `#6366F1` appears **209 times**, `#4F46E5` **32 times** (`AiChatScreen` user bubble/send CTA/modal buttons, `FieldScreen` add chip, `AnalyticsBackupModal` restore button), and `#4338CA` **15 times** (`Field` badge text, `Conversation` new-chat text).
- Primary capture CTAs split between Indigo (`#6366F1`/`#4F46E5`) and Emerald (`#10B981` on `Home` `VoiceButton`, `Quests` start CTA, `NativeFeedback` save CTA).
- **Critical contrast failure (`UX-001`):** `ClickableSentence.tsx:647` applies `#FFFFFF` text on `#EEF2FF` / `#E0E7FF` / `#D1FAE5` / `#FEF3C7` pastel selection fills.

### Proposed Token Mapping (Existing Light Mode Preserved)

| Role | Current Dominant Value(s) | Proposed Standard Token | Intended Usage | Affected Screens / Components |
|---|---|---|---|---|
| **App Canvas** | `#FFFDF9` (`App.tsx`, all 6 screens) | `canvas: '#FFFDF9'` | Screen root `<SafeAreaView>` background | All 6 tabs |
| **Card Surface** | `#FFFFFF` (150 refs) | `surface: '#FFFFFF'` | Primary cards, bubbles, modal sheets, bottom dock | All tabs & modals |
| **Subtle Surface / Input** | `#F8FAFC` (48 refs), `#F1F5F9` (69 refs) | `surfaceSubtle: '#F8FAFC'`, `surfaceMuted: '#F1F5F9'` | Nested cards, segmented tracks, secondary cancel buttons | `QuestCard`, `VocabScreen`, `ApiKeySettingsModal`, etc. |
| **Borders** | `#E2E8F0` (87 refs), `#F1F5F9` | `border: '#E2E8F0'`, `borderSubtle: '#F1F5F9'` | Card outlines, dividers, header separators | All screens & components |
| **Text Hierarchy** | `#0F172A` (83), `#334155` (23), `#475569` (53), `#64748B` (121), `#94A3B8` (49) | `textPrimary: '#0F172A'`, `textSecondary: '#334155'`, `textMuted: '#64748B'`, `textPlaceholder: '#94A3B8'` | zh-TW headings, Vietnamese meanings, labels, placeholders | All screens & components |
| **Primary Brand** | `#6366F1` (209 refs) / `#4F46E5` (32) | `primary: '#6366F1'`, `primaryPressed: '#4F46E5'`, `primarySoft: '#EEF2FF'`, `primaryBorder: '#C7D2FE'`, `primaryTextOnSoft: '#4338CA'` | Active tab tint, primary buttons, selection chips, Pinyin accent | Unifies `AiChatScreen`, `FieldScreen`, `AnalyticsBackupModal` with `Home`/`Vocab`/`Quests` (**`PO-UX-05`**) |
| **Capture / Partner / Success** | `#10B981` (25), `#059669` (25), `#047857` (22), `#ECFDF5` (21) | `success: '#10B981'`, `successDark: '#059669'`, `successTextOnSoft: '#047857'`, `successSoft: '#ECFDF5'` | Correct quiz feedback, not-due status, Taiwanese Partner mic/bubbles, `VoiceButton` (`PO-UX-05`) | `QuestCard`, `ConversationScreen`, `VoiceButton`, `WordContextModal` |
| **Warning / Register / Bookmark** | `#F59E0B`, `#D97706`, `#B45309`, `#FFFBEB`, `#FEF3C7` | `warning: '#F59E0B'`, `warningText: '#B45309'`, `warningSoft: '#FFFBEB'` | Due status dots, Hard rating, naturalness boxes, streak badge | `VocabScreen`, `QuestCard`, `ConfirmCard`, `ConversationScreen` |
| **Danger / Recording** | `#EF4444` (26), `#DC2626` (14), `#FEF2F2` | `danger: '#EF4444'`, `dangerText: '#DC2626'`, `dangerSoft: '#FEF2F2'` | Active recording state, wrong options, `Again` rating, destructive deletes, offline notice | `VoiceButton`, `QuestCard`, `OfflineNotice`, delete confirms |
| **Text Selection (`UX-001`)** | `#FFFFFF` on pastel highlight | High-contrast ink (`#1E1B4B` on indigo/amber soft, `#064E3B` on green soft; `#FFFFFF` only on `#6366F1`) | Tapped/dragged characters in `ClickableSentence` | `ClickableSentence.tsx` + all 5 callers |

---

## 3. Typography Scale & Multilingual Readability

### Current Inconsistency (`INSPECTED IN SOURCE`)
- Screen titles vary between `20px` (`AiChatScreen:1200`), `21px` (`ConversationScreen:1140`), and `22px` (`Home`, `Vocab`, `Quests`, `Field`), though all share weight `'800'`.
- `QuestCard` (`32px`), `WordContextModal` (`32px`), `FlashCard` (`28px`/`20px`), `FieldScreen` (`22px`), and `AiChatScreen` (`22px`) display Traditional Chinese at different emphasis levels, while modal titles omit `flex: 1` / `numberOfLines={1}` (`DialogueModal`, `AnalyticsBackupModal`).

### Proposed Scale
- **`screenTitle`:** `22px`, `fontWeight: '800'`, `#0F172A`, `numberOfLines={1}` across all 6 tabs.
- **`hanziHero`:** `28–32px`, `fontWeight: '800'`, lineHeight `36–40px` (FlashCard word, WordContext banner, QuestCard `tw_to_vi`).
- **`hanziSentence`:** `19–22px`, `fontWeight: '800'`, lineHeight `28–30px` (Conversation, AiChat, ConfirmCard, FlashCard sentences).
- **`pinyin`:** `13px`, `fontWeight: '600'`, `#6366F1` (or context-matched contrast color in success/warning boxes).
- **`bodyPrimary`:** `14–15px`, `fontWeight: '600'`/`'700'`, lineHeight `20–22px` (Vietnamese meanings, user/bot chat text).
- **`metaCaption`:** `11–12px`, `fontWeight: '600'`/`'700'`, `#64748B`; apply `fontVariant: ['tabular-nums']` to timers (`QuestCard`), counters, and quota reset clocks.
- **Multilingual Guards:** Give every flexible text cell inside flex rows `flex: 1, minWidth: 0, flexShrink: 1` so Vietnamese phrases wrap cleanly beside Chinese badges or icon buttons.

---

## 4. Spacing Scale, Margins, Safe Areas & Responsive Rules

### Current Inconsistency (`UX-006`, `UX-017`)
- `OfflineNotice` sits outside `SafeAreaView`; `Home`, `Vocab`, `Field` omit `edges={['top','left','right']}` while `Conversation`, `AiChat`, `Quest` set it.
- `HomeScreen` alternates between `16px`, `20px`, and `22px` horizontal gutters.

### Proposed Standard
- **4-Point Spacing Scale:** `4, 8, 12, 16, 20, 24`.
- **Standard Horizontal Screen Gutter:** `16px` everywhere (`HomeScreen` `transcribedBox`, `pasteContainer`, `recentList`, `sectionTitle` aligned to `16px`, matching `Vocab`/`Quests`/`Field`/`Conversation`/`AiChat`).
- **Safe-Area Contract:**
  - All 6 tab root `<SafeAreaView>` use `edges={['top', 'left', 'right']}` (bottom inset handled cleanly by the tab bar).
  - `OfflineNotice` includes dynamic `paddingTop: insets.top + 6` when visible above `NavigationContainer`.

---

## 5. Radii, Borders, Elevation & Surface Hierarchy

### Current Pattern (`INSPECTED IN SOURCE`)
-Cards use `borderRadius: 16–20` (`FlashCard: 20`, `QuestCard: 24`, `FieldScreen: 16`, `QuestScreen hubCard: 18`, `Conversation bubbles: 20`), chips use `10–20`, buttons use `10–14`, and bottom sheets use top radii `24` (mostly) or `28` (`ApiKeySettingsModal`).
- Flat crisp `#E2E8F0` / `#F1F5F9` `1–1.5px` borders work best on the `#FFFDF9` canvas; subtle shadows appear only on top segmented pills, floating action dock/bars, and modal sheets.

### Proposed Standard
- **Radii:** Chips/Badges `8–12px` (full pills `20px`), Inputs/Buttons `12px`, Standard Cards `16px`, Feature Cards/Bubbles `20px`, Modal Bottom Sheets `borderTopLeftRadius: 24, borderTopRightRadius: 24`.
- **Surface Elevation:** Keep cards border-defined (`1px` `#E2E8F0`) on `#FFFDF9` canvas rather than heavy shadows; reserve shadow/elevation for top active segmented tab, floating selection pill, tab bar, and modal sheets.

---

## 6. Icon Style, Size & Button Hierarchy

### Current Inconsistency (`UX-017`, `UX-019`)
- Icons mix `<Feather>` everywhere plus `<FontAwesome name="star">` only in `FieldScreen:331`; text strings embed raw Unicode `✕` (`VoiceButton`, `Conversation`) and `→` (`DialogueModal`) right beside `<Feather>` icons.
- Header icon buttons vary (`30px` square `Conversation`, `32px` circle borderless `Home`, `32px` circle bordered `Vocab`/`Quests`/`Field`, `38px` square `AiChat`, missing Settings on `AiChat`).

### Proposed Standard
- **Iconography:** Use `<Feather>` consistently (even `star` for Field pin if desired, or keep `FontAwesome` star only for filled/unfilled toggle if preferred), 14–20px standard sizes, and **never duplicate icon glyphs (`✕`, `✓`, `→`) inside text labels that already render a `<Feather>` icon**.
- **Header Right Utility Buttons (`36×36px`, `borderRadius: 12` or `18`, `#F8FAFC` / `#F1F5F9`, `1px` `#E2E8F0` border, `hitSlop={8}`):** Consistent shape and `44px+` effective hit area across all 6 screens, **including adding Settings (`settings` gear) to `AiChatScreen` (`UX-002`)**.
- **Button Hierarchy:**
  - *Primary Action:* `paddingVertical: 12–14`, `borderRadius: 12`, `#6366F1` fill (or `#10B981` where PO retains Go/Mic semantic per `PO-UX-05`), `#FFFFFF` `'700'`/`'800'` text.
  - *Secondary / Cancel:* `#F1F5F9` fill, `#475569`/`#64748B` text, `borderRadius: 12`.
  - *Destructive:* `#FEF2F2` background + `#FCA5A5` border + `#DC2626` text, ALWAYS backed by confirmation `Alert.alert` when permanent (`PO-UX-03`).

---

## 7. Dialogs, Bottom Sheets, Modals & Form Controls

### Current Inconsistency (`UX-012`, `UX-013`, `UX-014`, `UX-017`)
- Bottom sheets mix `animationType="slide"` (`AnalyticsBackupModal`, `DialogueModal`, `NativeFeedbackModal`, `ConversationScreen` history) and `animationType="fade"` (`ApiKeySettingsModal`, `FieldPickerModal`, `TopicPickerModal`, `WordContextModal`).
- `WordContextModal` nests `<TopicPickerModal>` inside its own `<Modal>` (`UX-012`).
- 4 form modals omit `KeyboardAvoidingView` (`UX-014`).

### Proposed Standard (Achievable With Minimal Refactoring)
- **Bottom Sheets** (`justifyContent: 'flex-end'`, top radius `24`, grab handle `indicator`): Always use `animationType="slide"` and backdrop dismiss (`Pressable`).
- **Centered Confirmation / Quick Dialogs** (`MoveTopicModal`, `FieldScreen` add-field dialog, `AiChat` feedback/history or unified history sheet): Use `animationType="fade"` and `maxWidth: 380`.
- **Keyboard Rule:** Every modal containing a `TextInput` wraps its overlay in `<KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>`.
- **Zero Nested `<Modal>` Rule:** Never mount a `<Modal>` child inside an active `<Modal>` JSX tree (`WordContextModal` + `TopicPickerModal` un-nested cleanly via state/sibling mount).

---

## 8. States: Loading, Empty, Error, Offline, Disabled & Success

### Current Inconsistency (`UX-003`, `UX-005`, `UX-010`, `UX-015`)
- `ConversationScreen` audio catch, `AiChatScreen` STT/feedback/save catches, and `NativeFeedbackModal` STT catch fail silently.
- `QuestScreen` shows error + empty simultaneously when session prep fails.
- Developer English schema errors bubble up into Vietnamese UI alerts.

### Proposed Standard
- **Loading:** Inline indicator + descriptive Vietnamese label (`Đang phân tích...`, `Đang kiểm tra kết nối...`). When refreshing existing loaded data (`WordContextModal` Deep AI), keep existing content visible with an inline/overlay busy indicator rather than collapsing the sheet.
- **Error:** Every user-initiated async failure (STT, Gemini, Save, Backup) produces a clear Vietnamese message with recovery action (`Thử lại` or `'Mở Cài đặt'` when missing key / 429). Technical schema diagnostics stay in `diagnostics.ts` RAM logs rather than raw UI alerts.
- **Offline:** Proactive `ensureOnline()` check before network actions (`DialogueModal` AI path, `AiChatScreen` mic, `Home`, `Field`, `Conversation`), plus notch-safe `OfflineNotice`.
- **Disabled:** Consistent `opacity: 0.45–0.5` plus `disabled={...}` during processing or empty inputs.

---

## 9. Tab Bar & Header Consistency

### Current Inconsistency (`UX-017`, `UX-024`)
- Tab labels (`Kho từ`, `Ngành nghề`) vs Screen headers (`Kho từ vựng`, `Chuyên ngành`); `#FFFDF9` flat headers vs `#FFFFFF` bordered headers; `AiChat` missing `settingsBtn`.

### Proposed Standard
- Keep the exact **6 tabs and routes** (`Conversation`, `AiChat`, `Home`, `Vocab`, `Quests`, `Field`) and `#6366F1`/`#EEF2FF` pill highlight in `App.tsx`.
- Apply unified screen header geometry across all 6 screens (`minHeight: 52`, `paddingHorizontal: 16`, `22px` title `#0F172A`, `#FFFDF9` or subtle `#FFFFFF` — consistent rule across tabs, plus top-right Settings gear accessible on **all 6 tabs**).
- Align mismatched labels & default cold-start route per **`PO-UX-01`** and **`PO-UX-02`**.

---

## 10. Accessibility Baseline (`UX-019`)

- Because **0 accessibility props** exist today, every shared button, icon-only control, switch, tab item, and card action should receive:
  - `accessibilityRole` (`"button"`, `"switch"`, `"tab"`, `"header"`, `"search"`)
  - Concise Vietnamese `accessibilityLabel` (essential for icon-only controls like gear, trash, bookmark, speaker, close, pin star)
  - `accessibilityState={{ disabled, selected, checked }}` where applicable
- Ensure effective touch targets reach **>= 44×44pt** via minimum layout bounds or `hitSlop`, and eliminate unguarded nested `<Pressable>` elements where child touches should `stopPropagation()`.
- Note honestly: formal WCAG AA screen-reader compliance remains unverified until manual VoiceOver (iOS) and TalkBack (Android) checks are executed post-polish.
