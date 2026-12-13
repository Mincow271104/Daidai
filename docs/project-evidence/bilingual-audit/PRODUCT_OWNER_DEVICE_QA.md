# DaiDai 2.0 — Product Owner Physical-Device QA Checklist (Post-Audit Fixes `1146cb5`)

- **Target Code Baseline:** `fix/bilingual-core-functionality-audit` @ [`1146cb55385041373277d32823476b795d1b813c`](https://github.com/Mincow271104/Daidai/commit/1146cb55385041373277d32823476b795d1b813c)
- **Installable Artifacts (Built & SHA-256 Verified on `1146cb5`):**
  - **Android `preview` APK (`mincow`):** EAS Build [`492e826b-f9bc-4dd7-b40f-23ff352a2be6`](https://expo.dev/accounts/mincow/projects/daidai-app/builds/492e826b-f9bc-4dd7-b40f-23ff352a2be6) (`https://expo.dev/artifacts/eas/qoGwCQO-knbmtJLfcj7dQc87P9-eXg5YuSITqOIBtPY.apk`, `94,600,024` bytes, SHA-256 `695E450CF7826864A466B6BA21EC340A220283135EFE6EC652DE2D45738A9F21`, expires `2026-12-27T09:10:16.062Z`)
  - **iOS Unsigned IPA (Sideloadly):** GitHub Actions Run [`49091076038`](https://github.com/Mincow271104/Daidai/actions/runs/49091076038) / Artifact `daidai-ipa` (`16667335502`, `daidai.ipa` `13,784,113` bytes, SHA-256 `6D4C87B3CAEC15B127B25E3C5F460675A4F20D0A21B1C82B4FE8A883424369CE`, expires `2026-12-27T09:17:38Z`)
- **Status:** **`PENDING — PRODUCT OWNER DEVICE ACTION`** *(Replaces/extends [B4_PRODUCT_OWNER_DEVICE_QA_CHECKLIST.md](./B4_PRODUCT_OWNER_DEVICE_QA_CHECKLIST.md) for the updated `1146cb5` build; never paste or expose BYOK keys in screenshots.)*

---

## Priority Group 1 — Audio Recording & Pronunciation Pipeline (`P0` Verification)

| ID | Device & Screen Flow | Expected Behavior on `1146cb5` | Result | Notes / Capture |
|---|---|---|---|---|
| `QA-REC-01` | **Quests -> Roleplay -> Answer Correct -> `SpeakPractice` (`bb67cc9` repro)** | Tap Mic -> iOS permission prompt matches system locale (`en`/`vi`); timer visibly counts `0s -> 1s -> 2s...`; tap **Done** -> `Matching...` runs -> STT transcript & character Pinyin radar render cleanly (`no silent no-op`). | `PENDING` | `POSTFIX_SPEAK_PRACTICE_RECORDING_EN.png` |
| `QA-REC-02` | **Repeat Recording Back-to-Back (`SpeakPractice`)** | Tap Record again immediately after first grading; confirm 2nd session records cleanly (`>0s`) and produces fresh STT without `AlreadyPrepared` or silent failure. | `PENDING` | |
| `QA-REC-03` | **Ultra-Short Tap (`<0.5s`) & Cancel (`SpeakPractice` / `VoiceButton`)** | Tap Mic then immediately tap **Done** (`<0.5s`): confirm clear warning message appears (no freeze, no silent nothing-happened). | `PENDING` | |
| `QA-REC-04` | **Listen TTS -> Immediately Tap Record** | Tap `Listen` speaker button to play `zh-TW` audio, then immediately tap `Tap to speak`; verify Listen disables while recording and audio session records normally. | `PENDING` | |
| `QA-REC-05` | **Learn -> `VoiceButton`**, **Chat (`ConversationScreen`)**, **AI Tutor Mic**, **`NativeFeedbackModal`** | Test recording start -> speak -> stop & auto-stop silence on each screen; verify STT result or honest error banner/Alert if offline & no GPU/key. | `PENDING` | |

---

## Priority Group 2 — Bilingual English Mode & Intentional Gloss Verification (`P1`)

| ID | Screen / Surface | Expected Behavior on `1146cb5` | Result | Notes / Capture |
|---|---|---|---|---|
| `QA-LOC-01` | **`Fields -> Information Technology` (`cdbac81` repro)** | UI headers & buttons in English; Chinese headword + Pinyin + English term primary; Vietnamese gloss clearly prefixed **`Vietnamese: ...`** (`common.viGlossInline`). | `PENDING` | `POSTFIX_FIELDS_EN_LABELED_GLOSS.png` |
| `QA-LOC-02` | **`AI Tutor` Flash & Reasoning (`52a99c4`, `dc4b448` repro)** | Ask a question in English in EN mode: assistant prose, recommended card translation, contextual variation translations, key vocabulary, and cultural insight render in **English** (+ `zh-TW` & Pinyin), with zero Vietnamese translation lines under EN answers. Saving card to Vocab sets English as `original_term`. | `PENDING` | `POSTFIX_AI_TUTOR_FLASH_EN.png` / `POSTFIX_AI_TUTOR_REASONING_EN.png` |
| `QA-LOC-03` | **`Learn -> Review Before Saving` (`131063e` repro)** | Sentence row & extracted domain terms show English + `Vietnamese gloss: ...` / `Vietnamese: ...`; tapping Topic chip opens modal titled **`Choose Topic for Sentence`** (`not` Vietnamese). | `PENDING` | `POSTFIX_CONFIRM_CARD_EN.png` |
| `QA-LOC-04` | **`Chat` (`ConversationScreen`), `Vocab`, `MoveTopicModal`, `Settings`** | In EN mode: Chat bubbles show `translation_en` primary above `Vietnamese: ...`; quota status pill shows English (`100% Ready` / `Cooldown...`); MoveTopicModal previews English first; cold-restart retains `'en'` without wrong-language flash. | `PENDING` | `POSTFIX_CONVERSATION_EN.png` |
| `QA-LOC-05` | **Switch back to `Tiếng Việt`** | Full UI, AI explanations, quiz `tw_to_vi`, notifications, and stored `.vi` data continue working identically in Vietnamese mode. | `PENDING` | |

---

## Priority Group 3 — Six-Tab Concurrency, Offline & FSRS Continuity (`B4-03` + Core Audit)

- Test fast double-tap on **Hard / Good / Easy** FSRS buttons in `Quests` -> confirms question advances once with no duplicate FSRS scoring.
- Switch sessions in `AI Tutor` while a Reasoning response is loading -> confirms old session response does not bleed into new session list.
- Switch fields in `Fields` while loading suggestions -> confirms stale terms do not overwrite the newly selected industry field.
- Verify offline mode (`Airplane Mode`) shows offline banner, uses cached quizzes/phrasebook, and never crashes or loses user SQLite vocabulary/FSRS progress.
