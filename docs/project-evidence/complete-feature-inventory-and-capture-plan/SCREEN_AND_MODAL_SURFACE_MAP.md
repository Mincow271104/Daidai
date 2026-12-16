# DaiDai 2.0 — Complete Screen, Modal & UI State Surface Map

- **Audited Code Baseline:** `fix/ai-chat-reasoning-output-regression` @ [`fbc30f3bae85e19a590c702c534aa58d9c3050a7`](https://github.com/Mincow271104/Daidai/commit/fbc30f3bae85e19a590c702c534aa58d9c3050a7)
- **Totals:** **`6`** Navigable Bottom-Tab Screens (`App.tsx:115-217`), **`13`** Distinct Modal / Sheet / Dialog Surfaces, **`1`** Global Connectivity Banner (`OfflineNotice`), **`1`** App Loading Shell (`!isReady`).

---

## 1. Primary Navigable Tab Screens (`6`)

| Surface ID | Display Name (`EN` / `VI`) | File | How to Open | Key States & Segmented Views | Privacy Concerns | Related L2 IDs |
|---|---|---|---|---|---|---|
| **`SURF-T01`** | **Conversation** / **Hội thoại** | `src/screens/ConversationScreen.tsx` | Bottom Tab 1 (`message-circle`) | Timeline mode (`messages === []` empty, `isProcessing` spinner, active recording dock, dual-mic dock, Pass 2 terms); Split-Screen face-to-face mode (`isSplitScreen`); `Polite` vs `Casual` register; Offline vs Cloud badge. | Live spoken transcript; personal conversation text. | `CONV-01..05`, `FIELD-02`, `SYS-01` |
| **`SURF-T02`** | **AI Chat** / **Gia sư AI** | `src/screens/AiChatScreen.tsx` | Bottom Tab 2 (`message-square`) | Empty welcome; `Flash` vs `Reasoning` segmented bar; `isProcessing` + Cancel; `isTranscribing` mic spinner; collapsed vs expanded `thought` / `variations` / `vocab` / `culture` accordions; `partial_reasoning` notice; toast banner. | User prompts & learning history. | `CHAT-01..05`, `VOCAB-05`, `SYS-01` |
| **`SURF-T03`** | **Home** / **Trang chủ** | `src/screens/HomeScreen.tsx` | Bottom Tab 3 (`mic`, initial tab) | Idle Mascot + 3 recent cards or empty state; Recording pulse; `isProcessing` spinner; Transcribed box; Paste box (`showPasteInput`); `ConfirmCard` review state; Newly added cards; Missing-key alert. | Voice transcript, pasted clipboard text. | `HOME-01..04`, `FIELD-02`, `SYS-01` |
| **`SURF-T04`** | **Vocab** / **Từ vựng** | `src/screens/VocabScreen.tsx` | Bottom Tab 4 (`book-open`) | `Communication` vs `Domain` top tabs; `All` / `Not Due` / `Due` stat boxes; Topic chip bar + search input; `isLoading` spinner; empty list; FlashCards with inline `SpeakPractice` accordion. | Personal saved vocabulary (non-secret). | `VOCAB-01..06`, `SYS-01` |
| **`SURF-T05`** | **Quests** / **Ôn tập** | `src/screens/QuestScreen.tsx` | Bottom Tab 5 (`award`) | Hub (`!isQuizActive`: `Comm` vs `Domain`, Mascot card, 3 stat boxes, Quiz CTA, Roleplay 4-chip card) vs Active Quiz (`status`: `loading`, `error`+Retry, `empty`, `ready` across 7 `QuestCard` layouts + post-answer FSRS bars, `complete`). | Non-sensitive quiz history/stats. | `QUEST-01..04`, `ANLYT-01..02` |
| **`SURF-T06`** | **Field** / **Chuyên ngành** | `src/screens/FieldScreen.tsx` | Bottom Tab 6 (`briefcase`) | Field chip bar with star pins; full-screen loading; cached list + `loading` banner; cached indicator; inline error + Retry; empty state (`noNewAfterFilter` vs `emptySuggestions`); `Refresh` / `Cancel` toggle. | Non-sensitive domain terms. | `FIELD-01..04` |

---

## 2. Modal, Bottom Sheet & Dialog Surfaces (`13`)

| Surface ID | Component / Surface | File | Exact Navigation Path to Open | Preconditions & Key States | Privacy Notes | Related L2 IDs |
|---|---|---|---|---|---|---|
| **`SURF-M01`** | **Settings & BYOK Keys Sheet** | `src/components/ApiKeySettingsModal.tsx` | Tap Settings gear (`settings`) in `Home`, `Conversation`, `Vocab`, `Quests`, or `Field` header | `VI`/`EN` toggle, Auto-Speak switch, 3 Notification switches, Gemini Keys list (`emptyKeys` vs cards w/ RPM/RPD bars + error pill), One-Call & Background Pass 2 switches, Cloud Audio disclosure row, Diagnostics viewer (`0` or last 5). | **HIGH SENSITIVITY:** Mask/crop any visible key input/fragment; never export unredacted key. | `SET-01..07` |
| **`SURF-M02`** | **Cloud Audio Privacy Disclosure** | `src/components/CloudAudioDisclosureModal.tsx` | Tap any of 5 mics on first run (`cloud_audio_disclosure_version` unset) OR `Settings -> Cloud Audio Disclosure` | Centered dialog with Google Gemini API Terms link, Cancel & Accept buttons. | None (static notice). | `SET-05`, `CHAT-03` |
| **`SURF-M03`** | **Word Context Lookup Sheet** | `src/components/WordContextModal.tsx` | Tap/drag any Hanzi in `ClickableSentence` (`Home`, `Conversation`, `AI Chat`, `ConfirmCard`, `FlashCard`) | `isLoading` spinner, `error` + Retry, Local-first result + `Deep Analyze AI` button, AI result + Topic selector + Save/Saved button. | Non-sensitive word gloss. | `VOCAB-05` |
| **`SURF-M04`** | **Topic Picker Sheet** | `src/components/TopicPickerModal.tsx` | `Vocab -> + Topic chip`, OR Topic pill inside `WordContextModal` / `ConfirmCard` | Optional AI Suggested Topic banner (`WordContext`/`ConfirmCard`), quick-create input, loading, Custom Topics (w/ delete confirm), Default 9 Topics. | None. | `VOCAB-02`, `HOME-03` |
| **`SURF-M05`** | **Move Topic & Scope Dialog** | `src/components/MoveTopicModal.tsx` | `Vocab -> FlashCard Folder icon` | `Communication` vs `Domain` target tabs, inline `+ New Topic` input, empty vs topic list w/ `current` tag. | None. | `VOCAB-03` |
| **`SURF-M06`** | **Field Picker Sheet** | `src/components/FieldPickerModal.tsx` | `Home` or `Conversation` -> Field pill in header | Built-in 11 fields + custom fields list with active checkmark. | None. | `FIELD-02` |
| **`SURF-M07`** | **Add Custom Field Dialog** | `src/screens/FieldScreen.tsx:475-525` | `Field -> + Field chip` | Fade dialog with field name `TextInput`, Cancel & Confirm buttons. | None. | `FIELD-03` |
| **`SURF-M08`** | **Conversation History Sheet** | `src/screens/ConversationScreen.tsx:1127-1227` | `Conversation -> Header Clock icon` | Empty history vs up to 5 sessions (switch / delete) + Start New Session button. | Session titles may reflect user topics. | `CONV-04` |
| **`SURF-M09`** | **Native-Speaker Feedback Sheet** | `src/components/NativeFeedbackModal.tsx` | `Conversation Bubble -> Native Feedback button` | Original phrase + TTS, 4 reason chips, sample `TextInput`, record/playback + `isTranscribing`, Submit button. | Optional spoken feedback sample. | `CONV-06` |
| **`SURF-M10`** | **AI Chat History Sheet** | `src/screens/AiChatScreen.tsx:1134-1213` | `AI Chat -> Header Clock icon` | Empty history vs up to 20 sessions (switch / delete) + Start New Session button. | Session titles from first prompt. | `CHAT-04` |
| **`SURF-M11`** | **AI Chat Negative Feedback Dialog** | `src/screens/AiChatScreen.tsx:1216-1290` | `AI Chat Bot Bubble -> Thumbs Down` | Required Taiwanese correction input + optional reason input + Cancel/Submit. | None (generic learning example). | `CHAT-05` |
| **`SURF-M12`** | **Roleplay Dialogue Sheet** | `src/components/DialogueModal.tsx` | `Quests -> Roleplay Card` (any chip or open button) | Stage 1 `'select_scenario'` (accordion custom form + saved custom + 11 popular); Stage 2 `'in_dialogue'` (3 options + inline `SpeakPractice` on correct); Stage 3 `'recap'` (save expressions). | None (use non-sensitive scenario). | `QUEST-03`, `QUEST-04` |
| **`SURF-M13`** | **Analytics & Backup Sheet** | `src/components/AnalyticsBackupModal.tsx` | `Quests -> Header Bar Chart icon` | Loading; Totals + 7d/30d activity + Recommendation CTA + Topic progress + Missed words; Export & Restore Backup buttons (`backupBusy`). | Exported JSON excludes API keys, `ai_cache`, `offline_phrases`. | `ANLYT-01..03` |

---

## 3. Global & System Overlay Surfaces (`2` + Native Prompts)

- **`SURF-G01` (`OfflineNotice`):** `src/components/OfflineNotice.tsx:9-60` — Persistent amber/red top banner when offline; 2.5s green restored banner on reconnect. (`SYS-02`)
- **`SURF-G02` (App Bootstrap Loader):** `App.tsx:97-104` — Full-screen spinner before `runAppBootstrap` finishes. (`SYS-03`)
- **OS Permission Prompts:** iOS/Android Microphone permission (`useRecorder`), Local Notifications permission (`notifications.ts`), OS Share Sheet (`expo-sharing`), OS File Picker (`expo-document-picker`).
