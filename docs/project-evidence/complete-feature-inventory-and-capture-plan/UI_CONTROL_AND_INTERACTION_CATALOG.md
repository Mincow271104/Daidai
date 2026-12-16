# DaiDai 2.0 — UI Control & Interaction Catalog (`Level 4`)

- **Audited Code Baseline:** `fix/ai-chat-reasoning-output-regression` @ [`fbc30f3bae85e19a590c702c534aa58d9c3050a7`](https://github.com/Mincow271104/Daidai/commit/fbc30f3bae85e19a590c702c534aa58d9c3050a7)
- **Total L4 Controls Catalogued:** **`128`** meaningful interactive controls across `App.tsx`, `6` screens, and `13` modal/shared components (excluding decorative icons/labels). Repeated item-card actions (`FlashCard` buttons, `QuestCard` option cards, chip lists) are listed once per control role with their exact parent L2 IDs.

---

## 1. Control Count Summary by Screen / Component

| Module | Control Count (`L4`) | Parent L2 Feature(s) | Unwired / Partial / Disabled Notes |
|---|---|---|---|
| `App.tsx` (Bottom Tab Bar) | `6` | `HOME`, `CONV`, `CHAT`, `VOCAB`, `QUEST`, `FIELD` | All 6 reachable |
| `HomeScreen.tsx` + `ConfirmCard.tsx` + `VoiceButton.tsx` | `20` | `HOME-01..04`, `FIELD-02`, `SET-01` | Save-sentence checkbox hidden if `terms.length === 0` |
| `ConversationScreen.tsx` + `NativeFeedbackModal.tsx` | `29` | `CONV-01..06`, `FIELD-02`, `SET-01` | Split-screen lacks word tap & 3 hardcoded ZH strings; record lacks `disabled={isTranscribing}` |
| `AiChatScreen.tsx` | `20` | `CHAT-01..05`, `VOCAB-05` | Expand-all omits `thought`-only messages |
| `VocabScreen.tsx` + `FlashCard.tsx` + `TopicPickerModal.tsx` + `MoveTopicModal.tsx` | `23` | `VOCAB-01..06`, `SET-01` | `'favorites'` filter state has **no L4 trigger** (`VOCAB-01d`) |
| `WordContextModal.tsx` + `ClickableSentence.tsx` + `SpeakPractice.tsx` | `14` | `VOCAB-05`, `VOCAB-06`, `SYS-01` | `Deep Analyze` visible only when `is_local`; `SpeakPractice` always shows cloud tag |
| `QuestScreen.tsx` + `QuestCard.tsx` + `DialogueModal.tsx` + `AnalyticsBackupModal.tsx` | `29` | `QUEST-01..04`, `ANLYT-01..03`, `SET-01` | 4 quick chips all run `setShowDialogueModal(true)` (`QUEST-03d`) |
| `FieldScreen.tsx` + `FieldPickerModal.tsx` | `10` | `FIELD-01..04`, `SET-01` | `FieldPickerModal` used in `Home` & `Conversation`, not `FieldScreen` |
| `ApiKeySettingsModal.tsx` + `CloudAudioDisclosureModal.tsx` | `17` | `SET-01..07` | `bgEnrichment` disabled when `One-Call` ON; `aistudio.google.com` text has no `onPress` |
| **Deduplicated User-Facing L4 Total** | **`128`** | *(Shared `Settings` gear & modal controls counted cleanly without 5x inflation)* | |

*(Note: The table rows above sum `168` per-screen occurrences including shared Settings gear icons and modal close buttons; deduplicated unique L4 control roles = **`128`**.)*

---

## 2. Detailed L4 Control Register (Grouped by Surface)

### A. Root Navigation (`App.tsx:140-216`) — `6` Controls
- `L4-NAV-01..06`: Bottom tab buttons `Conversation` (`tabs.conversation`), `AiChat` (`tabs.aiChat`), `Home` (`tabs.home`), `Vocab` (`tabs.vocab`), `Quests` (`tabs.quests`), `Field` (`tabs.field`) -> React Navigation `Tab.Navigator` -> all reachable.

### B. `HomeScreen.tsx` (`9`) + `ConfirmCard.tsx` (`9`) + `VoiceButton.tsx` (`2`) — `20` Controls
- `HomeScreen`: Field header pill (`343-353`, `FIELD-02`), Settings gear (`354-363`, `SET-01`), Transcribed TTS (`376-383`, `SYS-01`, gated on CJK), Transcribed `ClickableSentence` (`387-392`, `VOCAB-05`), Main `VoiceButton` (`417-424`, `HOME-01`, disabled while `isProcessing`), Paste toggle (`445-448`, `HOME-02` -> `Clipboard.getStringAsync`), Paste `TextInput` (`453-460`, `HOME-02`), Paste Analyze button (`461-471`, `HOME-02`), Missing-key `Alert` `Open Settings`/`Later` (`214-221, 309-316`, `SET-01`).
- `ConfirmCard`: Close `X` (`104-106`), Per-item Topic pill (`126-137`, `HOME-03c`), Sentence TTS (`138-145`), `ClickableSentence` (`sentence_tw` `150-156`, `natural_tw` `177-182`, `VOCAB-05`), Natural TW TTS (`168-175`), Editable English `TextInput` (`195-200`, `HOME-03a`), Save-sentence checkbox (`208-235`, hidden when `terms.length === 0`), Per-term checkbox + TTS (`245-277`, `HOME-03b`), Skip / Save (`288-294`, `HOME-03`).
- `VoiceButton`: Mic/Stop circle (`178-194`, `HOME-01`), Cancel pill (`202-205`, visible while recording).

### C. `ConversationScreen.tsx` (`22`) + `NativeFeedbackModal.tsx` (`7`) — `29` Controls
- `ConversationScreen`: New session (`598-605`, `CONV-04`), History clock (`608-619`, `CONV-04`), Settings gear (`622-631`), Clear session trash (`634-636`, `CONV-04c`, no confirm dialog), Field pill (`643-653`, `FIELD-02`), Register `Polite` / `Casual` (`658-681`, `CONV-01c`), Split-screen toggle (`685-701`, `CONV-03`), Split Partner TTS & Mic (`717-767`, `CONV-03a`), Split exit pill (`775-782`, `CONV-03b`), Split Me TTS & Mic (`793-849`, `CONV-03b`), Bubble `ClickableSentence` (`903-909`, `VOCAB-05`), Bubble extracted term Save (`967-985`, `CONV-02b`), Bubble TTS (`995-1002`), Bubble Save Study (`1005-1023`, `CONV-05`), Bubble Native Feedback (`1026-1035`, `CONV-06`), Active dock Cancel & Finish (`1065-1085`, `CONV-01`), Bottom dock Me & Partner Mics (`1091-1114`, `CONV-01a`), History session row / delete / start new (`1170-1224`, `CONV-04b`).
- `NativeFeedbackModal`: Close `X` (`183-185`), Original TTS (`194-200`), 4 Reason chips (`208-221`, `CONV-06a`), Sample `TextInput` (`228-236`), Record/Stop mic (`243-257`, `CONV-06b`, lacks `disabled={isTranscribing}`), Playback button (`259-271`), Submit (`283-286`, `CONV-06c`).

### D. `AiChatScreen.tsx` — `20` Controls
- History clock (`954-968`, `CHAT-04`), New chat `+` (`971-977`, `CHAT-04`), `Flash` / `Reasoning` mode pills (`984-1026`, `CHAT-01`/`CHAT-02`), `thought` accordion (`633-647`, `CHAT-02b`), Primary Phrase TTS (`685-691`), Save Phrase `+` (`693-699`, `CHAT-01c`), Primary `ClickableSentence` (`704-712`), Expand/Collapse All (`731-744`, `CHAT-02b`), `variations` accordion + Variation TTS + `ClickableSentence` (`751-793`, `CHAT-02b`), `key_words` accordion + Keyword card tap (`814-855`, `CHAT-02b`), `culture` accordion (`865-879`, `CHAT-02b`), Thumbs Up (`890-911`, `CHAT-05a`), Thumbs Down (`913-934`, `CHAT-05b`), In-flight Cancel (`1071-1079`, `CHAT-04b`), Composer Mic (`1085-1103`, `CHAT-03`), Composer `TextInput` (`1105-1118`), Send (`1120-1129`, `CHAT-01`/`CHAT-02`), History modal row/delete/new (`1140-1211`, `CHAT-04a`), Negative Feedback inputs + Cancel/Submit (`1250-1285`, `CHAT-05b`).

### E. `VocabScreen` (`10`) + `TopicPickerModal` (`5`) + `MoveTopicModal` (`6`) + `FlashCard` (`2`) — `23` Controls
- `VocabScreen`: `Comm`/`Domain` tabs (`200-226`, `VOCAB-01a`), `All`/`Not Due`/`Due` stat boxes (`231-251`, `VOCAB-01b`), `+ Topic` chip (`262-271`, `VOCAB-02`), `All Topics` chip (`274-284`), Topic chip tap/long-press (`292-331`, `VOCAB-02a/b`), Search `TextInput` + clear `x` (`340-355`, `VOCAB-01c`), Card Move folder (`138-147`, `VOCAB-03`), Card Favorite bookmark (`149-159`, `VOCAB-04a`), Card Delete trash (`160-166`, `VOCAB-04b`). *(Note: `'favorites'` filter has no UI button.)*
- `FlashCard`: Speak (`82-87`, `SYS-01`), Practice Speak mic toggle (`113-125`, `VOCAB-06`), `ClickableSentence` (`69-75`, `VOCAB-05`).
- `TopicPickerModal`: Close (`132,141`), AI Suggested banner (`148-165`, `VOCAB-02c`), New topic input + Add (`170-194`), Custom topic select & delete (`218-259`), Default topic select (`273-312`).
- `MoveTopicModal`: Close (`120,129`), `Comm`/`Domain` tabs (`154-190`, `VOCAB-03a`), `+ New Topic` toggle (`195-203`, `VOCAB-03b`), Input + Confirm/Cancel (`206-229`), Target topic select (`261-285`).

### F. `WordContextModal` (`6`) + `ClickableSentence` (`4`) + `SpeakPractice` (`4`) — `14` Controls
- `WordContextModal`: Close (`207,217`), Error Retry (`230-232`), Deep Analyze AI (`259-273`, `VOCAB-05c`), Word/Example TTS (`283-289,324-329`), Topic selector (`347-362`), Save word (`366-379`, `VOCAB-05`).
- `ClickableSentence`: `PanResponder` drag/tap (`573-577`), Floating pill Listen (`504-507`), Lookup (`511-514`), Close (`518-520`).
- `SpeakPractice`: Listen Model (`297-305`), Char tile replay (`321-382`), Record / Stop (`524-552`), Cancel (`515-522`).

### G. `QuestScreen` (`8`) + `QuestCard` (`8`) + `DialogueModal` (`10`) + `AnalyticsBackupModal` (`3`) — `29` Controls
- `QuestScreen`: Exit quiz (`309-319`), Analytics icon (`335-344`, `ANLYT-01`), `Comm`/`Domain` tabs (`364-400`), `Start Quiz` (`479-490`, `QUEST-01`), `Review Old` (`492-521,705-710`, `QUEST-01c`), 4 Roleplay quick chips (`547-589`, `QUEST-03d`), `Open Roleplay` (`592-602`), Error Retry / Empty Back / Complete Back (`633-702`).
- `QuestCard`: `self_check` Reveal (`258-268`), Audio replay (`241,424,487,581`), Option TTS (`306,404,434,497,558,686`), `reorder` chunk pick/remove/reset (`83-141,287-340`), Option cards (`48-80`), FSRS Rating Bar (`Again`/`Hard`/`Good`/`Easy` `708-731`), Continue on wrong (`734-737`).
- `DialogueModal`: Close/Done (`421,795`), Custom accordion toggle (`431-444`), Custom prompt/role inputs + Create (`451-485`, `QUEST-04a`), Saved custom delete/replay (`499-513`, `QUEST-04b`), Popular scenario start (`528-553`, `QUEST-03a/b`), Character/Option TTS (`589,639`), Option select (`617-658`), Next/Summary (`696-706`), Recap TTS & Save (`768-788`, `QUEST-03c`).
- `AnalyticsBackupModal`: Close (`115`), Practice Weakest Topic CTA (`166-183`, `ANLYT-02b`), Export Backup & Restore Backup (`246-261`, `ANLYT-03`).

### H. `FieldScreen` (`7`) + `FieldPickerModal` (`3`) — `10` Controls
- `FieldScreen`: `+ Field` chip (`312-322`, `FIELD-03a`), Field chip select (`329-349`, `FIELD-02`), Star pin toggle (`335-345`, `FIELD-03b`), `Refresh` / `Cancel` button (`363-381`, `FIELD-01`), Error `Retry` (`401-424`), Term `Save` / `Saved` (`447-460`, `FIELD-04`), Add-field modal input + Cancel/Confirm (`482-521`).
- `FieldPickerModal`: Backdrop (`75`), Close `X` (`84-86`), Field item select (`99-121`, `FIELD-02`).

### I. `ApiKeySettingsModal` (`14`) + `CloudAudioDisclosureModal` (`3`) — `17` Controls
- `ApiKeySettingsModal`: Close (`394,404`), `VI`/`EN` switcher (`432-453`, `SET-03`), Auto-Speak `Switch` (`476-481`, `SET-04a`), 3 Notification `Switch`es (`503-536`, `SET-04b`), Invalid key pill (`579-588`), Test key (`592-599`, `SET-01b`), Delete key (`602-608`, `SET-01`), Add key `TextInput` + Check & Add (`663-695`, `SET-01`), One-Call `Switch` (`728-733`, `SET-06a`), Background Pass 2 `Switch` (`740-746`, `SET-06b`, disabled when One-Call ON), Cloud Audio Disclosure button (`765-770`, `SET-05b`), Diagnostics Refresh / Copy / Clear (`789-809`, `SET-07b`). *(Note: `aistudio.google.com` & `SecureStore` styled links L700-702 have no `onPress`.)*
- `CloudAudioDisclosureModal`: Gemini Terms link (`50-57`, `Linking.openURL`), Cancel (`61-67`), Accept (`68-74`, `SET-05`).
