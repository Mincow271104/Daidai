# DaiDai 2.0 — <= 3-Minute Course Demo Video Script & Shotlist

> **Status:** `PENDING PRODUCT OWNER ACTION` (Not yet recorded; YouTube URL: **`PENDING`**).  
> **Requirement Note:** Retain the `<= 3 minutes` target and PDF first-page placement recorded in `ENGLISH_PRESENTATION_EVIDENCE_PLAN.md`, subject to final Product Owner verification against the official course handout.  
> **Integrity Rule:** Narrate only tested behaviors (`IMPLEMENTED` / `PASS — AUTOMATED / MOCKED` / live screen shown). **Never** claim mock CER/WER (`0`) is real-world model accuracy, and do not show unmasked API keys or legacy GPU controls.

---

## 1. Shotlist & English Narration Outline (Total: ~2 min 45 sec)

| Time Window | Visual Action on Screen | English Narration Script (Concise) | Claim Grounding |
|---|---|---|---|
| **0:00 – 0:25** | Title slide -> open **DaiDai** on **Home** tab | *"Hi, I'm presenting DaiDai 2.0, an academic React Native & Expo prototype for learning authentic Taiwanese Mandarin (`zh-TW` Traditional Chinese, Pinyin, and code-switching) with Vietnamese and English interface support."* | `App.tsx`, `src/i18n/*`, 6-tab prototype |
| **0:25 – 0:50** | Show **Settings** (`Language`, masked BYOK, Cloud Disclosure button) -> tap **Field** tab (`Domain` selection) | *"DaiDai uses a user-supplied Gemini API key stored locally via Expo SecureStore and runs inference through Gemini Cloud. Before first voice upload, users see a versioned Cloud Audio notice linking to Google's terms. Learners also pick a target domain like IT or Daily Life to contextualize terminology."* | `secureKeys.ts`, `CloudAudioDisclosureModal.tsx`, `FieldScreen.tsx` |
| **0:50 – 1:25** | Open **Conversation** tab -> tap `Me` mic -> speak/show translated `zh-TW` + Pinyin bubble -> switch to **AI Chat** (`Reasoning` mode) | *"In Conversation mode, speech is transcribed and translated with Traditional Chinese guardrails, Polite/Casual register options, and two-turn session context. For deeper study, AI Chat offers Flash and a two-pass Reasoning self-audit mode showing natural Taiwanese variations, key vocabulary, and cultural notes."* | `ConversationScreen.tsx`, `AiChatScreen.tsx`, `guardrails.ts` |
| **1:25 – 2:10** | Save a phrase -> switch to **Vocab** (`Communication` vs `Domain`) -> switch to **Quests** -> run 1 **Offline Quiz** question & tap FSRS rating (`Good`/`Easy`) | *"Saved items are deduplicated by a strict 4-tuple across Communication and Domain scopes in local SQLite. On the Quests tab, DaiDai generates distractors locally offline and schedules reviews with ts-fsrs using explicit Hard, Good, and Easy ratings alongside a local analytics and SHA-256 backup dashboard."* | `repository.ts`, `offlineQuiz.ts`, `fsrs.ts`, `AnalyticsBackupModal.tsx` |
| **2:10 – 2:45** | Briefly show **Settings -> Diagnostics** (no secrets/transcripts) + closing summary slide (`CI 49110636834`, Honest Limitations) | *"On the engineering side, telemetry uses strict allowlists to prevent leaking transcripts or keys, requests share an end-to-end deadline, and 133 automated mocked/local tests plus CI pass on commit 0bf3b16. One-Call optimization stays off by default because a consented live human-audio benchmark has not yet been run. Thank you!"* | `diagnostics.ts`, `0bf3b16`, CI `49110636834` |

---

## 2. Pre-Recording & YouTube Upload Checklist

1. [ ] Switch Settings language to **English** (`en`) so UI matches the English presentation & narration.
2. [ ] Mask or avoid exposing raw `AIza...` keys on camera; populate 4–6 clean sample Vocab items beforehand so **Quests** has due cards immediately.
3. [ ] Keep total runtime **strictly `<= 2:55`** to safely clear a `3:00` limit.
4. [ ] Export MP4, upload to YouTube as **Unlisted** or **Public** (verify incognito browser playback works without login!).
5. [ ] Place the verified YouTube URL prominently on **Page 1** of the English Project Presentation PDF.
