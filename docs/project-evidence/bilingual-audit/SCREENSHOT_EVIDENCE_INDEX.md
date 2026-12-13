# DaiDai 2.0 — Screenshot & Visual Capture Evidence Index

- **Latest Code Commit Verified:** `fix/bilingual-core-functionality-audit` @ [`1146cb55385041373277d32823476b795d1b813c`](https://github.com/Mincow271104/Daidai/commit/1146cb55385041373277d32823476b795d1b813c)

---

## 1. Pre-Fix Product Owner Triage Screenshots (Baseline `d27d47a`)

> **Storage & Integrity Disclosure:** The Product Owner referenced 5 iPhone screenshots from pre-fix inspection of `d27d47a` (`My Documents [13-12-2026 16_40].zip` containing `bb67cc956122e17cb8331.jpg`, `cdbac81d65aae5f4bcbb5.jpg`, `52a99c4431f3b1ade8e24.jpg`, `dc4b448de93a6964302b3.jpg`, and `131063e2ce554e0b17442.jpg`). Neither the `.zip` archive nor the extracted `.jpg` files were present on local disk in `Downloads/` or the workspace during this run. Therefore:
> - All findings below are grounded in **Product Owner written observations + direct verification against pre-fix source code (`d27d47a`)**, NOT from invented image inspection.
> - Raw `.jpg` files (potentially containing user workspace/API/context details) were NOT committed to GitHub.

| Triage Image | Screen / Flow Observed (PO Report on `d27d47a`) | Verified Source Correlation (`d27d47a`) | Audit Issue ID | Fix Verification Status (`1146cb5`) |
|---|---|---|---|---|
| `bb67cc956122e17cb8331.jpg` | `Quests -> Domain -> Roleplay` pronunciation card showing `Listening... (0s)` and `Done (0s)` with silent no-op after tapping `Done` | `useRecorder.ts:195-221` + `SpeakPractice.tsx:196,214` + `expo-audio` Swift `record(forDuration:)` | `AUD-REC-01`–`03` | Code fixed & unit/CI verified (`REC-01..18`); **Post-fix iPhone capture pending PO QA** |
| `cdbac81d65aae5f4bcbb5.jpg` | `Fields -> IT Engineering` term cards showing Traditional Chinese + Pinyin + EN term + unlabeled Vietnamese line directly beneath | `FieldScreen.tsx:393` (`{item.vi ? <Text ...>{item.vi}</Text> : null}`) | `AUD-LOC-01` | Code labeled `Vietnamese: ...` via `common.viGlossInline`; **Post-fix capture pending PO QA** |
| `52a99c4431f3b1ade8e24.jpg` | `AI Tutor` chat showing English explanation alongside Vietnamese translation on recommended phrase card | `AiChatScreen.tsx:590` + `AI_CHAT_RESPONSE_SCHEMA` / `aiPrompts.ts` lacking `en` | `AUD-AI-01`, `AUD-AI-02` | Code updated with `.en` schema/metadata/UI rendering; **Post-fix capture pending PO QA** |
| `dc4b448de93a6964302b3.jpg` | `AI Tutor` contextual variations (`Formal Context`, `Peer / Colleague Context`, `Gentle Decline Context`) & notes mixing Vietnamese/English | `AiChatScreen.tsx:669` + Reasoning `pass2Schema` lacking `variations[].en` | `AUD-AI-01`, `AUD-AI-02` | Code updated with `variations[].en` & English schema descriptions; **Post-fix capture pending PO QA** |
| `131063e2ce554e0b17442.jpg` | `Learn -> Review Before Saving` (`ConfirmCard`) mostly English with minor residual formatting | `ConfirmCard.tsx:204,270,333` (unlabeled `term.vi` & hardcoded VI picker title) | `AUD-LOC-01`, `AUD-LOC-02` | Fixed shadowed `t`, labeled `term.vi`, localized modal title; **Post-fix capture pending PO QA** |

---

## 2. Post-Fix Capture Plan (Commit `1146cb5` — Pending PO Real-Device Run)

When executing [PRODUCT_OWNER_DEVICE_QA.md](./PRODUCT_OWNER_DEVICE_QA.md) on the rebuilt IPA/APK, capture clean redacted screenshots under `docs/project-evidence/screenshots/B4_Audit_Fixes/`:
- `POSTFIX_SPEAK_PRACTICE_RECORDING_EN.png` (timer `>= 1s`, Done triggers transcription + radar score)
- `POSTFIX_FIELDS_EN_LABELED_GLOSS.png` (`Fields` showing clean `Vietnamese: ...` bilingual label or EN terms)
- `POSTFIX_AI_TUTOR_FLASH_EN.png` & `POSTFIX_AI_TUTOR_REASONING_EN.png` (EN explanations, EN primary & variation translations, `zh-TW` + Pinyin intact)
- `POSTFIX_CONFIRM_CARD_EN.png` (localized Topic Picker title + labeled `Vietnamese:` glosses on sentence & terms)
- `POSTFIX_CONVERSATION_EN.png` (EN translation primary above labeled `Vietnamese: ...`)
- `POSTFIX_MIC_PERMISSION_IOS_EN.png` & `POSTFIX_MIC_PERMISSION_IOS_VI.png` (iOS `InfoPlist.strings` prompt sanity check — never expose API keys in captures)
