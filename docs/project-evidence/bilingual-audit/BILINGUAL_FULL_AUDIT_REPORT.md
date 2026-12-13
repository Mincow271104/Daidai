# DaiDai 2.0 — Comprehensive Bilingual Localization Audit Report (`vi` + `en` -> `zh-TW`)

- **Code Branch & Final Audit Commit:** `fix/bilingual-core-functionality-audit` @ [`1146cb55385041373277d32823476b795d1b813c`](https://github.com/Mincow271104/Daidai/commit/1146cb55385041373277d32823476b795d1b813c)
- **Prior Baseline Inspected:** `fix/bilingual-b3-final-hardening` @ `d27d47ad9cecb9d8209dff7cab937058d4866849`

---

## 1. Taxonomy & Design Principles

Every non-English string observed in **English (`en`)** mode is strictly classified into one of five buckets (preserving existing SQLite `PRAGMA user_version = 3` and `vocabulary.vi` glosses without destructive schema changes):

1. **`UI_TRANSLATION_DEFECT` (Fixed in `1146cb5`):** Application chrome, buttons, modal titles, error messages, quota status strings, default session titles, or primary card glosses appearing in Vietnamese (or unlabeled raw `.vi`) when `appLanguage === 'en'`.
2. **`AI_EXPLANATION_LANGUAGE_DEFECT` (Fixed in `1146cb5`):** AI prompt instructions, JSON schema descriptions, fallback notes, or AI card subtitles rendering Vietnamese text under an active English UI.
3. **`INTENTIONAL_VI_GLOSS` (Retained & Explicitly Labeled):** Tri-lingual learning reference (`vocabulary.vi`, `field` term `.vi`, conversation/flashcard `.vi` reference) intentionally retained in SQLite & constants and now explicitly prefixed in English UI via `t('common.viGlossInline', { vi })` (`"Vietnamese: ..."` / `confirmCardViLabel` `"Vietnamese gloss: ..."`) so English users never mistake it for untranslated UI chrome.
4. **`LEARNING_TARGET_CONTENT` (Invariant):** Traditional Chinese (`zh-TW` `繁體字`), Hanyu Pinyin, Taiwanese Mandarin particles/intonation (`喔`, `啦`, `不好意思`), and authentic English tech code-switching (`LINE`, `Slack`, `API`, `deploy`).
5. **`USER_DATA_OR_LEGACY_DATA` (Protected Non-Destructively):** Legacy SQLite records created prior to `b3`/`B4` containing only `.vi` or default `'Hội thoại mới'` / `'Cuộc đối thoại'` titles — localized cleanly at render time in UI without mutating user database rows.

---

## 2. PO Screenshot Analysis (`d27d47a` Pre-Fix Captures & Code Correlation)

> **Artifact Note:** Raw screenshot files (`cdbac81d65aae5f4bcbb5.jpg`, `52a99c4431f3b1ade8e24.jpg`, `dc4b448de93a6964302b3.jpg`, `131063e2ce554e0b17442.jpg`) were not present in the local workspace/Downloads directory; analysis below correlates the PO-reported screenshot observations with exact pre-fix JSX lines in `d27d47a`.

1. **`Fields -> IT Engineering` (`cdbac81d65aae5f4bcbb5.jpg`):**
   - *Observed in `FieldScreen.tsx:393`:* Beneath Traditional Chinese headword + Pinyin + English term (`Deploy`, `Build`, `Merge`), `{item.vi ? <Text style={styles.termVi}>{item.vi}</Text> : null}` displayed raw unlabeled Vietnamese (`Triển khai mã nguồn...`).
   - *Classification & Fix:* Reclassified as `INTENTIONAL_VI_GLOSS` missing explicit bilingual labeling (`UI_TRANSLATION_DEFECT` on presentation). Updated `FieldScreen.tsx` to format `item.vi` in EN mode using `t('common.viGlossInline', { vi: item.vi })` (`Vietnamese: ...`).
2. **AI Tutor Flash / Reasoning Chat (`52a99c4431f3b1ade8e24.jpg`, `dc4b448de93a6964302b3.jpg`):**
   - *Observed in `AiChatScreen.tsx:590, 669` + `api.ts:2160-2342`:* Both `AI_CHAT_RESPONSE_SCHEMA` and `pass2Schema` lacked `.en` properties on `primary_phrase` / `variations`, had hardcoded Vietnamese JSON schema descriptions, and `aiPrompts.ts` instructed EN mode to put Vietnamese in `.vi` while `AiChatScreen.tsx` rendered `.vi` directly under the card (`Dịch sang tiếng Trung...`).
   - *Classification & Fix:* **`AI_EXPLANATION_LANGUAGE_DEFECT` (P1)** — added additive `en` support across `AiChatReply`, `AiChatVariation`, `AiChatMetadata` (persisted via existing `metadata` JSON column — zero DB migration required), language-aware schema descriptions, EN prompt directives in `aiPrompts.ts`, English primary card/variation rendering in `AiChatScreen.tsx` (with labeled `Vietnamese:` fallback ONLY on legacy history rows lacking `en`), and EN-first `original_term` when saving AI Tutor cards to Vocab.
3. **`Learn -> Confirm Card` (`131063e2ce554e0b17442.jpg`):**
   - *Observed in `ConfirmCard.tsx:204, 270, 333`:* Main sentence already showed `'English:'` and `'Vietnamese gloss: ...'`, **however** (a) domain term rows (`line 270`) rendered raw unlabeled `{t.vi}` (with `map((t, ...)` shadowing the `t` translation hook!) and (b) `TopicPickerModal` (`line 333`) passed hardcoded `title="Chọn chủ đề cho câu"`.
   - *Classification & Fix:* Fixed `UI_TRANSLATION_DEFECT` in `ConfirmCard.tsx` (`confirmCardTopicPickerTitle`, renamed `term` map parameter, labeled `term.vi` with `t('common.viGlossInline')`).

---

## 3. Additional Bilingual Defects Found & Resolved Across Repository

- **`quotaTracker.ts:404-431` (`AUD-LOC-04`):** `getKeyQuotaInfo()` returned hardcoded Vietnamese `statusText` (`'Khả dụng'`, `'Tạm dừng • Hồi sau ...'`, `'Sẵn sàng 100%'`). Added `lang: AppLanguage = getRuntimeAppLanguage()` parameter and localized all 6 states (`services.quota*`).
- **`database/repository.ts:729, 1211, 1355, 1426, 1430` (`AUD-LOC-05`):** Validation errors (`'Tên chủ đề không được để trống'`, `'Tên ngành không được để trống'`) and fallback session titles (`'Cuộc đối thoại'`, `'Hội thoại mới'`) now read active runtime language (`services.repo*`), while `ConversationScreen` and `AiChatScreen` localize legacy stored default titles non-destructively on render.
- **`ConversationScreen.tsx:826-854` (`AUD-LOC-06`):** Previously rendered `msg.translation_vi` first in primary bold style above smaller `msg.translation_en` even in English mode, and rendered `{term.original_term} • {term.vi}` unlabeled. Now EN mode renders `translation_en` primary above labeled `Vietnamese: ...` and labels `term.vi`.
- **`FlashCard.tsx:97` & `MoveTopicModal.tsx:140` (`AUD-LOC-07`, `AUD-LOC-08`):** `FlashCard` now labels `item.vi` in EN mode (`viGlossInline`); `MoveTopicModal` now prioritizes `item.original_term` ahead of labeled `Vietnamese: ...` in EN mode.
- **`DialogueModal.tsx:312` (`AUD-LOC-09`):** Replaced hardcoded `` `Hội thoại: ${activeScenario.title}` `` with `t('components.dialogueContextPrefix', { title: getScenarioTitle(activeScenario, appLanguage) })`.

---

## 4. Dictionary & Configuration Parity Verified (`LOC-01`, `LOC-02`)

- **Dictionary Parity (`src/i18n/vi.ts` vs `src/i18n/en.ts`):** `100%` keyset & `{{placeholder}}` parity across all entries (`LOC-01` PASS).
- **Clean English Dictionary (`LOC-02`):** Zero Vietnamese diacritics inside `src/i18n/en.ts` outside explicit `settings.langVi` (`'Tiếng Việt'`) and `components.dialogueRoleMap` translation keys.
- **iOS System Permissions (`app.json`):** `CFBundleAllowMixedLocalizations: true` + `locales.vi.ios` & `locales.en.ios` preserved and verified in freshly compiled `daidai.ipa`.
