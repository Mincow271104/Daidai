# DaiDai 2.0 — UI Text & Localization Inventory

Grouped inventory of user-visible strings across DaiDai (`b8b2c6cba5d9619d24b35122bb2bc4ad6f619a1a`). Proposed stable keys follow a namespaced structure (`<domain>.<screen_or_component>.<key>`). **No translation keys were implemented in Phase 1.**

> **Classification Legend:**
> - **UI Copy**: Chrome, tabs, buttons, placeholders, validation alerts, status labels (MUST switch between `vi` and `en` via `appLanguage`).
> - **Dynamic / Interpolated**: Runtime templates requiring typed parameters (e.g. `{{count}}`, `{{seconds}}`, `{{name}}`).
> - **Seed / Static Catalog**: Built-in `FIELDS`, `DEFAULT_TOPICS`, `PHRASES`, `SCENARIOS` metadata (UI labels localize cleanly by stable key without mutating DB IDs/keys).
> - **Preserved Learning / User Content**: Persisted `vocabulary.vi`, `vocabulary.tw_traditional`, `conversation_messages`, custom fields/topics created by user (NEVER auto-translated or mutated on locale switch).

---

## 1. Navigation, Banners & Root Chrome

| File / Symbol / Line | Representative Source Text (Verified) | Proposed Stable Key | Variables / Interpolation | Classification & Translation Risk |
|---|---|---|---|---|
| `App.tsx` `App` (`L138`–`L203`) | `'Hội thoại'`, `'Trợ lý AI'`, `'Học tập'`, `'Kho từ'`, `'Bài tập'`, `'Ngành nghề'` | `nav.tabs.{conversation,aiChat,home,vocab,quests,field}` | None | **UI Copy** — Bottom tab bar width constraint; short English labels required (`Chat`, `AI Tutor`, `Learn`, `Vocab`, `Quests`, `Fields`) |
| `src/components/OfflineNotice.tsx` `OfflineNotice` (`L53`–`L54`) | `'Đã kết nối lại Internet'`, `'Không có kết nối Internet (chỉ dùng được tính năng offline)'` | `common.network.{restored,offline}` | None | **UI Copy** — Banner fits narrow width; wrap via `flexShrink: 1` |
| `src/components/VoiceButton.tsx` `VoiceButton` (`L148`, `L152`) | `'✕ Hủy / Nói lại'`, `'Chạm để nói'` | `common.voice.{cancelRetry,tapToSpeak}` | None | **UI Copy** — Centered pill inside capture CTA |
| `src/components/ClickableSentence.tsx` `ClickableSentence` (`L511`) | `'Tra nghĩa'` | `common.sentence.lookupMeaning` | None | **UI Copy** — Compact floating action button |
| `src/constants/phrases.ts` `PHRASES` (`L3`–`L15`) | 16 mascot lines (`'Sư phụ ơi, hôm nay có từ mới nào không?'`, etc.) | `mascot.phrases.{state}.{idx}` | None | **Seed / Static Catalog** — Personality tone ("Sư phụ" -> playful buddy/coach tone in `en`, e.g. "Boss" / "Partner") |

---

## 2. Tab Screens (6 Main Routes)

### 2.1 `src/screens/ConversationScreen.tsx` (`ConversationScreen`)
- **UI Copy (`viStrings = 41`):** Header `'Hội thoại'` (`L465`), `'Mới'` (`L488`), register toggle `'Lịch sự'`/`'Thân mật'` (`L551`), source badges (`'GPU'`, `'Offline'`), empty/mic guidance (`'Không nhận diện được giọng nói...'` `L300`), session history drawer, split-screen face-to-face hints, native feedback trigger.
- **Dynamic Formatting (`L50`–`L67` `formatSessionTime`):** `'Hôm nay HH:MM'` (`'Today HH:MM'`) vs `'DD/MM HH:MM'`.
- **Proposed Keys:** `conversation.header.title`, `conversation.actions.{newSession,history,splitScreen}`, `conversation.register.{polite,casual}`, `conversation.time.today`, `conversation.errors.*`.
- **Risk:** Medium — Dual-sided bubbles already show `translation_vi` & `translation_en`; must display the `appLanguage` field prominently and optionally keep secondary gloss.

### 2.2 `src/screens/AiChatScreen.tsx` (`AiChatScreen`)
- **UI Copy (`viStrings = 37`):** Default session title `'Hội thoại mới'` (`L192` — also duplicated in `repository.ts:1426,1430`), Flash/Reasoning mode toggle labels & descriptions, input placeholder, copy/save/feedback actions, empty-state starter prompts.
- **Dynamic Formatting (`L982`):** `new Date(s.updated_at).toLocaleDateString('vi-VN', ...)` -> **hardcoded `'vi-VN'` locale**.
- **Proposed Keys:** `aiChat.session.{defaultTitle,newChat,deleteConfirm}`, `aiChat.mode.{flash,reasoning}`, `aiChat.input.placeholder`, `aiChat.actions.{saveToVocab,copy,reportUnnatural}`.
- **Risk:** High — If AI Chat replies in English (`content`), existing Vietnamese placeholder/feedback strings must match `en`.

### 2.3 `src/screens/HomeScreen.tsx` (`HomeScreen`)
- **UI Copy (`viStrings = 33`):** Quick lookup/text input, `'Phân tích giọng nói'` (`L159`), `'Ngắn quá, sư phụ nói dài hơn chút nhé.'` (`L156`), `'Đã phân tích xong! Hãy kiểm tra lại câu nhé.'` (`L175`), `'Không nhận diện được câu nào.'` (`L177`), missing BYOK key prompt `'Chưa có API Key'` (`L183`–`L186`), onboarding modal copy, empty/offline match feedback.
- **Proposed Keys:** `home.capture.{analyzing,tooShort,done,noSpeech}`, `home.missingKey.{title,body,later,openSettings}`, `home.input.*`.

### 2.4 `src/screens/VocabScreen.tsx` (`VocabScreen`)
- **UI Copy (`viStrings = 21`):** `'Kho từ vựng'` (`L177`), counter `'từ'` (`L181`), scope tabs `'Giao tiếp'`/`'Chuyên ngành'` (`L208`, `L222`), status filter chips `'Tất cả'`, `'Chưa đến hạn'`, `'Cần ôn tập'`/`'Cần ôn'` (`L131`, `L234`–`L248`), `'Tạo chủ đề'`, `'Xóa chủ đề'`, `'Xác nhận xóa'`.
- **Proposed Keys:** `vocab.header.title`, `vocab.count` (`{{count}} word` / `{{count}} words`), `vocab.scope.{communication,domain}`, `vocab.filter.{all,notDue,due}`, `vocab.topics.{create,delete,allLabel}`.
- **Risk:** Medium — Narrow 3-chip filter row (`All`, `Due`, `Not Due`); English labels fit well if concise. Note English pluralization (`1 word` vs `2 words`).

### 2.5 `src/screens/QuestScreen.tsx` (`QuestScreen`)
- **UI Copy (`viStrings = 41`):** `'Bài tập'` (`L296`), `'Dừng bài tập'` (`L292`), `'ngày'` (`L303` streak), completion states (`'Hôm nay bạn đã ôn tập rất tốt!'`, `'Tất cả bài tập hôm nay đã xong!...'` `L81`, `L120`, `L145`), scope tabs (`'Giao tiếp'`, `'Chuyên ngành'`), topic filter, Roleplay CTA, Analytics/Backup button.
- **Proposed Keys:** `quests.header.{title,stop}`, `quests.streak` (`{{count}} day` / `{{count}} days`), `quests.status.{doneToday,reviewingOld}`, `quests.cta.{start,roleplay,analytics}`.

### 2.6 `src/screens/FieldScreen.tsx` (`FieldScreen`)
- **UI Copy (`viStrings = 20`):** `'Chuyên ngành'` (`L283`), `'Thêm ngành'` (`L313`), `'Thuật ngữ gợi ý'` (`L350`), `'Gợi ý thuật ngữ'` (`L100`), error alerts `'Không thể tải từ gợi ý'`, `'Không thể thêm từ'`, `'Không thể thêm chuyên ngành'`.
- **Static Seed Catalog (`src/constants/fields.ts`):** 11 built-in `FIELDS` (`daily`, `it`, `finance`, `medical`, `law`, `marketing`, `mechanical`, `electronics`, `logistics`, `hospitality`, `education`) store Vietnamese `label` + English `prompt`. Need `fields.items.{key}` UI label lookup while preserving `key` & user-created custom field names!

---

## 3. Modals & Reusable Learning Components (15 UI Files with Text)

| Component File | Representative Hardcoded Strings (Verified) | Proposed Key Prefix | Key Localization & Layout Notes |
|---|---|---|---|
| `ApiKeySettingsModal.tsx` (`1067L`, 11 alerts) | `'Khóa đã lưu'`, `'API Key không được chứa khoảng trắng...'`, `'Đang kiểm tra kết nối với Google AI...'`, BYOK intro, GPU LAN/Tunnel hints, `'Nhắc ôn buổi tối'`, read-only `quest_time`, diagnostics privacy notice | `settings.*` | **Critical:** Needs the new **App Language (`Tiếng Việt` / `English`)** selector placed cleanly here; `quest_time` remains read-only per `PO-UX-04` |
| `AnalyticsBackupModal.tsx` (`269L`, 5 alerts) | `'Giao tiếp'`, `'Chuyên ngành'`, `'Tổng mục'`, `'Đến hạn ôn'`, `'Chưa đến hạn'`, `'Hoạt động luyện tập'`, SHA-256 export/restore alerts | `analytics.*`, `backup.*` | Integrates `analyticsRepo.ts:247` empty string & `backupService.ts` validation errors |
| `DialogueModal.tsx` (`1302L`, 4 alerts) | `'Hội thoại nhập vai chuẩn Đài Loan'`, `'Tổng kết hội thoại'`, `'Tự tạo tình huống...'`, `'Vai của bạn:'`, `'Chọn câu phản hồi của bạn'` | `roleplay.*` | `scenarios.ts` has `en`/`character_en` fields on turns, but `title`, `character_name`, `user_role_name`, `explanation` need `en` fields or keys |
| `QuestCard.tsx` (`1087L`) | `'Thẻ tự kiểm tra'`, `'Sắp xếp cụm'`, `'Điền chỗ trống'`, `'Nghe & Chọn nghĩa'`, `'Nghe & Chọn chữ'`, `'Nghĩa tiếng Việt'`, `'Anh → Phồn thể'`, FSRS `Hard`/`Good`/`Easy` / `Again` | `questCard.*` | `'Nghĩa tiếng Việt'` -> in `en` mode must adapt (`'Meaning'`, `'EN → ZH-TW'`), reflecting actual prompt/option language |
| `ConfirmCard.tsx` (`642L`) | `'Xác nhận nội dung trước khi lưu'`, `'Khẩu ngữ tự nhiên bản xứ'`, `'Tiếng Anh:'`, `'Tiếng Việt:'`, `'Bỏ qua'`, `'Lưu vào kho'` | `confirmCard.*` | Meaning row label uses `vi` meaning vs `en` gloss cleanly |
| `WordContextModal.tsx` (`675L`) | `'Giải nghĩa trong ngữ cảnh'`, `'Đang tra cứu theo ngữ cảnh câu...'`, `'Nghĩa trong câu này'`, `'Nghĩa thông thường:'`, `'Ví dụ thực tế:'` | `wordContext.*` | Already receives both `vi_in_context` and `en_in_context` from `WordContextExplanation` |
| `FlashCard.tsx` (`273L`) | `'Từ tra cứu'`, `'Hội thoại'`, `'Phát âm'`, `'Đóng mic'`, `'Luyện nói'`, `'Luyện phát âm câu/từ'` | `flashCard.*` | Clean replacement; preserves `item.tw_traditional` & `item.pinyin` |
| `SpeakPractice.tsx` (`857L`) | Mic failure prompts, `'Chuẩn'`, `'Gần đúng'`, `'Thử lại'`, `L432` `toLocaleString()` | `speak.*` | Syncs labels with `src/utils/similarity.ts` |
| `NativeFeedbackModal.tsx` (`450L`, 3 alerts) | Quick chips (`'Người Đài không nói như vậy'`, etc.), `'Góp ý từ người Đài Loan'`, save success/error alerts | `nativeFeedback.*` | Quick chips must match `appLanguage` |
| `TopicPickerModal.tsx` / `MoveTopicModal.tsx` | `'Chọn chủ đề lưu kho'`, `'Di chuyển chủ đề'`, `'AI tự động gợi ý:'`, default topic labels from `topics.ts` | `topics.modal.*`, `topics.defaults.*` | Default topic keys (`other`, `work`, `daily`, ...) resolve via UI dictionary; custom user topics stay untouched |
| `FieldPickerModal.tsx` | `'Chọn lĩnh vực chuyên ngành'`, helper subtitle | `fieldPicker.*` | Built-in `FIELDS` resolve via UI dictionary |

---

## 4. Non-Component App-Authored Strings (Backend, Services, Utils, Database, OS)

| Source File | Exact Symbol / Lines | Verified Strings | Proposed Localization Strategy |
|---|---|---|---|
| `src/services/api.ts` | `testGeminiApiKey` (`L171`–`L221`), `callGemini` throws (`L862`–`L1035`), `explainWordInContext` fallback (`L1962`), `sendAiChatMessage` (`L2152`+) | API key check messages, 400/401/403/429/503/network Vietnamese throws, `'Không thể kết nối mạng...'` | Move error strings to typed i18n resolver (or error codes translated at UI/service selector) |
| `src/services/backupService.ts` | Validation throws (`L214`–`L272`, `L698`–`L708`) | `'Tệp sao lưu không đúng định dạng...'`, `'Mã kiểm tra SHA-256 không khớp...'` | Throw typed error codes or locale-aware messages via active `appLanguage` |
| `src/services/notifications.ts` | `scheduleEveningQuest`, `scheduleStreakSaverAlert`, `scheduleMorningPhrase`, `scheduleTestNotification`, `sendQuotaWarningNotification` | Titles, bodies, Android channel `'Hạn mức API Key'` (`L309`) | Resolve notification templates at schedule/resync time (and re-sync smart notifications on `appLanguage` change) |
| `src/services/quotaTracker.ts` | Quota warning notification builder | Alert title/body (`'Hạn mức API Key sắp hết'`) | Resolve using active `appLanguage` |
| `src/services/network.ts` | Offline alert helper (`L97`–`L100`) | `'Không có kết nối Internet'`, Wi-Fi/4G/5G message | Resolve using active `appLanguage` |
| `src/hooks/useRecorder.ts` | `L183`–`L184` | `'Quyền Microphone'`, `'Vui lòng cấp quyền truy cập Microphone...'` | Resolve using active `appLanguage` |
| `src/database/analyticsRepo.ts` | `L247` | `'Chưa có dữ liệu từ vựng trong phạm vi này.'` | Return structured empty state or localize via `appLanguage` |
| `src/database/repository.ts` | `L729`, `L1211`, `L1355`, `L1426`–`L1430` | `'Cuộc đối thoại'`, `'Tên chủ đề không được để trống'`, `'Tên ngành không được để trống'`, `'Hội thoại mới'` | Pass localized default names from caller or `appLanguage` getter |
| `src/utils/aiChatUi.ts` | `L77`–`L84` (`resolvePhraseRole` heuristics) | `'không hẳn là sai ngữ pháp'`, `'ít tự nhiên và rườm rà'`, `'chồng chéo'`, `'trùng lặp'`, `'dư từ'`, `'phân tích vai trò'`, `'câu được người dùng phân tích'`, `'câu này có tự nhiên không'` | **CRITICAL:** Add matching English structural-clue patterns alongside Vietnamese patterns so `en` AI Chat responses classify `phrase_role` accurately |
| `src/utils/similarity.ts` | `L49`–`L86` | `'Chuẩn'`, `'Gần đúng'`, `'Thử lại'` | Return enum tier (`'exact' | 'close' | 'retry'`) and localize label in `SpeakPractice.tsx` |
| `src/utils/dialogueSummary.ts` | `L11`–`L85` | `'Bạn'`, `'Đối tác Đài Loan'`, fallback rationales, `'Hội thoại nhập vai'` | Accept `appLanguage` or i18n strings |
| `src/services/offlineQuiz.ts` | `L18`–`L37` + generator | Hardcoded Vietnamese IT definitions (`'Máy chủ'`, etc.) | Add `en` definitions (`'Server'`, `'Database'`, ...) alongside `vi` |
| `app.json` (`expo.ios.infoPlist`) | `NSMicrophoneUsageDescription` (`L13`), `NSCameraUsageDescription` (`L14`) | Vietnamese iOS system permission strings | **OS-controlled at build time** — localized via Expo `locales` (`infoPlist` per locale) in `app.json` if supported |
| `server/gpu_server.py` | `L320` | `{"error": "Whisper model chưa được khởi động"}` | Client maps/ignores raw GPU error string; `L144`, `L151` are already English (`Unauthorized...`) |
| `cloudflare-worker/src/index.ts` | `L99`+ | Dormant backend Vietnamese messages | Dormant prototype; out of primary BYOK runtime path |

---

## B2 Reconciliation Status (`feature/bilingual-b2-ui-localization` @ `776a167`)

- **`LOCALIZED`:** `App.tsx` (6 tab labels), all 6 screens (`HomeScreen`, `VocabScreen`, `FieldScreen`, `QuestScreen`, `AiChatScreen`, `ConversationScreen`), all 16 reusable components (`ApiKeySettingsModal` incl. App Language selector, `AnalyticsBackupModal`, `DialogueModal`, `QuestCard`, `ConfirmCard`, `WordContextModal`, `FlashCard`, `SpeakPractice`, `NativeFeedbackModal`, `TopicPickerModal`, `MoveTopicModal`, `FieldPickerModal`, `OfflineNotice`, `VoiceButton`, `ClickableSentence`; `Mascot` renders parent-localized strings), static catalogs (`fields.ts`, `topics.ts`, `phrases.ts`, `offlinePhrases.ts`, `scenarios.ts`), app-facing services/hooks/repos (`notifications.ts`, `quotaTracker.ts`, `backupService.ts`, `backupRestoreFlow.ts`, `network.ts`, `useRecorder.ts`, `analyticsRepo.ts`, `similarity.ts`, `dialogueSummary.ts`), and `app.json` (`expo.locales` for `vi` and `en`).
- **`PRESERVED_LEARNING_CONTENT`:** `vocabulary.tw_traditional`, Pinyin, target-language sentences/dialogues, split-screen partner-facing Traditional Chinese prompts (`點擊說話...`, `結束`), and persisted Vietnamese gloss columns (`vocabulary.vi`).
- **`PRESERVED_USER_CONTENT`:** User-created custom fields, custom topics, custom scenarios, conversation turns, and AI chat messages.
- **`DEFERRED_TO_B3`:** `src/services/api.ts` Gemini prompts/schemas/error-reason text, `src/services/offlineQuiz.ts` Vietnamese fallback quiz definitions, and `src/utils/aiChatUi.ts` (`resolvePhraseRole()`).
- **`DEFERRED_TO_B4`:** Native `InfoPlist.strings` build verification and physical-device layout QA.
- **`OBSOLETE`:** `server/gpu_server.py` `L320` internal error string (non-UI server log/response; client handles GPU availability generically) and `cloudflare-worker/src/index.ts` (dormant prototype).
