# DaiDai 2.0 — Demo Feature Readiness & Genuine Screenshot Shotlist (`0bf3b16`)

> **Integrity Rule:** Every screenshot filename listed below is currently **`PENDING PRODUCT OWNER ACTION`** (`NOT CAPTURED`). Never substitute Figma mockups, code editors, or AI-generated frames for genuine running-app captures.

---

## 1. Demo Feature Readiness Table

| Feature / User Story | Automated Test Status (`0bf3b16`) | Runtime / Device Evidence (`0bf3b16`) | Demo Recommendation | Risk / Limitation |
|---|---|---|---|---|
| **Home Voice / Paste Analysis -> Sentence & Term Extraction -> Vocab Save** | `PASS` (`10/10` + `REC-01..18`, mocked) | `NOT RUN` on `0bf3b16` | **`DEMONSTRATE WITH DISCLOSURE`** | Works offline for paste/phrasebook or online with user's BYOK key; disclose that automated suite mocked Gemini transport. |
| **Live Bilingual Conversation (`Me` / `Partner`, Polite/Casual, 2-step Cloud baseline)** | `PASS` (`WP-07`, `SIT-04`, mocked) | `NOT RUN` on `0bf3b16` | **`DEMONSTRATE WITH DISCLOSURE`** | Flagship story; keep One-Call OFF (`'0'`); use clean sample voice/phrasebook during video. |
| **AI Chat Tutor (Flash & Reasoning Self-Audit Modes -> Save to `Communication` Vocab)** | `PASS` (`Package 3`, `AI-LOC-03..04`, mocked) | `NOT RUN` on `0bf3b16` | **`DEMONSTRATE WITH DISCLOSURE`** | Strong Taiwan Mandarin explanation showcase; disclose mocked validation in CI vs live key use in video. |
| **Vocabulary Hub (`Communication` vs `Domain` Scopes, Search, Topic Chips, `All`/`Not Due`/`Due`)** | `PASS` (`SIT-03`, `SIT-07`, `node:sqlite`) | `NOT RUN` on `0bf3b16` | **`DEMONSTRATE WITH DISCLOSURE`** | Note `TEST-001`: do NOT attempt to filter by Favorites chip (unwired in UI) and avoid accidental instant delete (`TEST-002`). |
| **Quests Offline Quiz & 4-Button FSRS Rating Bar (`Again` / `Hard` / `Good` / `Easy`)** | `PASS` (`Package 3`, `H2-01..02`, `SIT-03`) | `NOT RUN` on `0bf3b16` | **`READY TO DEMONSTRATE`** *(once PO captures 1 screen)* | Offline quiz engine + FSRS updates execute 100% locally in SQLite with 0 API calls once vocabulary exists. |
| **Field / Domain Customization & AI Term Suggestions** | `PASS` (`SIT-07`, mocked) | `NOT RUN` on `0bf3b16` | **`DEMONSTRATE WITH DISCLOSURE`** | Keep to active field selection + saving domain term (custom field delete is absent, `TEST-002`). |
| **Bilingual UI (`VI` / `EN`) + Cloud Audio Disclosure (`v1`) + Allowlisted Diagnostics** | `PASS` (`B1..B3H`, `LOC-01..10`, `B5`, mocked) | `NOT RUN` on `0bf3b16` | **`DEMONSTRATE WITH DISCLOSURE`** | High academic engineering value (privacy & transparency); mask any API keys before capture. |
| **Analytics & SHA-256 Backup Export/Restore** | `PASS` (`WP-06`, `SIT-06`, `node:sqlite`) | `NOT RUN` on `0bf3b16` | **`DEMONSTRATE WITH DISCLOSURE`** | Show Analytics dashboard cleanly; optional to skip Share Sheet in <=3m video to save time. |
| **Roleplay Scenarios (`DialogueModal`) & Pronunciation `SpeakPractice`** | `PASS` (`WP-07 D6`, `WP-08`, mocked) | `NOT RUN` on `0bf3b16` | **`NOT PART OF THE DEMO`** | Keep video tight (`<= 3 min`); mention briefly in slides as implemented modules rather than squeezing all into video. |
| **Experimental One-Call Audio Mode (`audio_one_call_enabled = '1'`) & Legacy Local GPU Server UI** | `MOCKED CONTRACT PASS` / `PY_AUTH PASS` | `NOT RUN` (`0bf3b16`) | **`DO NOT DEMONSTRATE YET`** | One-Call stays OFF by default pending live human corpus; GPU endpoints are bypassed in Cloud-only mobile runtime (`TEST-003`). |

---

## 2. Genuine Screenshot Capture Shotlist (Strict Privacy Rules)

Save captured `.png` files locally under `docs/project-evidence/screenshots/Submission/` (mask keys first!):

| Shot ID | Target Filename | Screen / Modal State & Navigation | Test Data / Expected Visible Elements | Privacy Precaution | Status |
|---|---|---|---|---|---|
| `SHOT-01` | `01_home_analysis_en_or_vi.png` | **Home** -> analyze phrase -> Confirm card visible | Spoken/pasted sentence, `zh-TW` Traditional, Pinyin, translation, extracted domain terms + Confirm Save button | No real personal voice recording needed (paste works too) | `PENDING` |
| `SHOT-02` | `02_cloud_audio_disclosure_modal.png` | Tap mic on fresh state OR Settings -> *Cloud Voice Processing Notice* | `CloudAudioDisclosureModal` showing Unpaid/Paid Gemini distinction & `ai.google.dev/gemini-api/terms` link | Shows transparent user notice | `PENDING` |
| `SHOT-03` | `03_conversation_bilingual_turn.png` | **Conversation** -> `Me` + `Partner` cards in Polite/Casual register | Both speaker bubbles, `zh-TW`, Pinyin, Vietnamese/English gloss, chunk chips, Cloud badge | Use generic cafe/workplace test sentences | `PENDING` |
| `SHOT-04` | `04_aichat_reasoning_mode.png` | **AI Chat** -> toggle *Reasoning* -> ask a Taiwanese phrasing question -> expand sections | Traditional TW reply + expandable Thought / Variations / Key Words / Cultural Insight | No private chat topics | `PENDING` |
| `SHOT-05` | `05_vocab_two_scopes.png` | **Vocab** -> show saved entries with topic chip & `Due`/`Not Due` badges | At least 3–5 entries visible across `Communication` / `Domain` scope | Generic study terms only | `PENDING` |
| `SHOT-06` | `06_quests_fsrs_rating.png` | **Quests** -> answer 1 quiz card correctly -> rating bar visible | Question, green/feedback state, and `Hard / Good / Easy` FSRS rating bar | Shows offline FSRS workflow | `PENDING` |
| `SHOT-07` | `07_field_domain_learning.png` | **Field** -> pick or add domain -> suggested terms visible | Pinned/active field pills + suggested `zh-TW` / Pinyin / term cards | Shows domain specialization | `PENDING` |
| `SHOT-08` | `08_settings_language_and_diag.png` | **Settings** (`ApiKeySettingsModal`) scrolled to Language, One-Call (`OFF`), & Diagnostics rows | Language pill (`EN`/`VI`), Cloud-Only Audio switches, sanitized Diagnostics rows (`turn_...`) | **MUST MASK** any `AIza...` prefix or scroll past key box before screenshot | `PENDING` |
| `SHOT-09` | `09_analytics_dashboard.png` *(Optional)* | **Quests** -> Analytics button (`AnalyticsBackupModal`) | 7d/30d review counts, weakest topic, export/restore buttons | Safe synthetic study counts | `PENDING` |
| `SHOT-10` | `10_ci_run_49110636834.png` *(Web Evidence)* | GitHub Actions Run `49110636834` browser page (`completed / success`) | Shows commit `0bf3b16` & green checkmarks for all 6 CI steps | Public repo page; no private browser tabs visible | `PENDING` |
