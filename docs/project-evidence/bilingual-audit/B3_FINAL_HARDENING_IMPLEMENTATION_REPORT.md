# DaiDai 2.0 — Package B3 Final Hardening Implementation Report (H1 & H2)

- **Hardening Code Branch & Commit SHA:** `fix/bilingual-b3-final-hardening` @ [`d27d47ad9cecb9d8209dff7cab937058d4866849`](https://github.com/Mincow271104/Daidai/commit/d27d47ad9cecb9d8209dff7cab937058d4866849)
- **Base B3 Code Commit SHA:** `feature/bilingual-b3-ai-localization` @ [`6259b61437356c16d62c4fc4da9789fe077d6bb8`](https://github.com/Mincow271104/Daidai/commit/6259b61437356c16d62c4fc4da9789fe077d6bb8) *(parent `3969932ba18c9badd497e24bd10942c8ce3bcc3e`)*
- **GitHub Actions CI Run:** [`49082709519`](https://github.com/Mincow271104/Daidai/actions/runs/49082709519) (`completed / success`)
- **Review Record:** Independent Phase A code review passed on commit `d27d47a`; Phase B evidence update authorized for `docs/bilingual-readiness-audit`. Package B4 (native IPA/APK builds, live Gemini evals, and physical-device QA) remains **NOT STARTED / DEFERRED**.

---

## 1. Problem Statement & Legacy Data Scenarios

Independent review of the initial B3 commit (`6259b61`) identified two data-quality regressions involving legacy or unverified SQLite v3 (`PRAGMA user_version = 3`) `vocabulary` rows when **App Language = `en`**:

1. **H1 — Local-First Word Context (`explainWordInContext()` & `WordContextModal.tsx`):**
   - **Legacy Failure Scenario:** A persisted entry such as `{ original_term: "Băng thông", tw_traditional: "頻寬", pinyin: "pín kuān", vi: "Băng thông" }` (or `{ original_term: "Duong pho", vi: "Đường phố" }`, `{ original_term: "電腦", tw_traditional: "電腦" }`, `{ original_term: "mǎ lù", pinyin: "mǎ lù" }`, or unverified ASCII `original_term` saved from raw speech) caused `explainWordInContext()` to fall back from empty `usableEn` to `localVocab.original_term` in `en_in_context` and to `localVocab.vi` in `general_meaning`.
   - **UI Amplification Defect:** `WordContextModal.tsx` rendered `data.en_in_context || data.vi_in_context` under *"Meaning in this sentence"* and `data.general_meaning_en || data.general_meaning` under *"General meaning:"*, displaying Vietnamese (`Băng thông`) or Chinese (`電腦`) directly inside English-labeled cards.
2. **H2 — Unaccented Vietnamese Quiz Prompts (`isUsableEnglishPrompt()` in `src/services/offlineQuiz.ts`):**
   - **Legacy Failure Scenario:** Checking only `VIETNAMESE_DIACRITIC_RE`, CJK characters, `tw`, and direct `orig.toLowerCase() === vi.toLowerCase()` allowed unaccented Vietnamese strings such as `{ original_term: "Xin chao", vi: "Xin chào" }` or `{ original_term: "Duong pho", vi: "Đường phố" }` (using `đ`/`Đ` or combining diacritics) to pass `isUsableEnglishPrompt()` and be presented in `en_to_tw` / `reorder` / `fill_blank` English quizzes as if they were English prompts.

---

## 2. Files & Functions Changed on `d27d47ad9cecb9d8209dff7cab937058d4866849`

| File | Symbol(s) / Change Summary |
|---|---|
| `src/services/offlineQuiz.ts` | Added `normalizeLatinForComparison()` (`NFD` + combining marks `\u0300-\u036f` stripped + `đ`/`Đ -> d` + lowercase + punctuation/whitespace folding); hardened `isUsableEnglishPrompt()` (`NFC` + NFD diacritic detection, `(Offline)` prefix guard, Pinyin match check, full and accented-clause match against `vocab.vi`); added `getTrustedLocalEnglishGloss()` enforcing trusted v3 `source`/`kind` contracts |
| `src/services/api.ts` | Updated `explainWordInContext()` local-first SQLite lookup to use `getTrustedLocalEnglishGloss(localVocab)` and omit `localVocab.vi` / unverified `original_term` from `en_in_context`, `general_meaning` (`'en'`), `general_meaning_en`, and `example_en`; passed `pinyin` into `isUsableEnglishPrompt()` inside `generateQuests()` |
| `src/utils/wordContextUi.ts` *(new)* | Added pure `resolveWordContextDisplay()` helper resolving primary/secondary meaning, explicit unavailable message, General Meaning, and example meaning cleanly for `'en'` and `'vi'` modes |
| `src/components/WordContextModal.tsx` | Wired `resolveWordContextDisplay()`, added `unavailableText` style to display `components.wordContextLegacyNoEnglish` when no trusted English gloss exists, omitted `General meaning:` when empty in `'en'` mode, and preserved headword, Pinyin, audio playback, `Deep AI Analysis`, and topic/save controls |
| `src/i18n/vi.ts` & `src/i18n/en.ts` | Added `components.wordContextLegacyNoEnglish` (`'No English gloss is stored for this legacy entry yet.'` / `'Chưa lưu nghĩa tiếng Anh cho mục từ cũ này.'`) |
| `tests/sit/helpers.mjs` | Included `src/utils/wordContextUi.ts` in `compileSitModules` |
| `tests/bilingual_b3_final_hardening_test.mjs` *(new)* | Added focused H1/H2 tests (`H1-01`, `H1-02`, `H1-03`, `H2-01`, `H2-02`) backed by in-memory `node:sqlite` + real v3 migrations, `repository.ts`, `api.ts`, `offlineQuiz.ts`, `wordContextUi.ts`, and `fsrs.ts` |
| `tests/run_all_tests.mjs` | Registered `tests/bilingual_b3_final_hardening_test.mjs` in `npm test` |

---

## 3. Before vs. After Behavior & Compatibility Decisions

- **Before (`6259b61`):**
  - `explainWordInContext()` local-first fallback set `en_in_context = usableEn || localVocab.original_term` and `general_meaning = reqLang === 'en' ? (usableEn || localVocab.vi || '') : ...`; `WordContextModal.tsx` fell back to `|| data.vi_in_context` in English mode.
  - `isUsableEnglishPrompt()` accepted unaccented ASCII strings such as `"Xin chao"` even when `vocab.vi` was `"Xin chào"`, and did not strip combining marks or normalize `đ`/`Đ` when comparing against `.vi` or `pinyin`.
- **After (`d27d47a`):**
  - Under SQLite `PRAGMA user_version = 3` (no persisted `en` column), `getTrustedLocalEnglishGloss()` accepts `localVocab.original_term` **only** when `source === 'suggestion'`, `source === 'dialogue'`, or `(source === 'voice' || source === 'paste') && kind === 'sentence'` **and** `isUsableEnglishPrompt(localVocab)` succeeds. Unverified or legacy entries leave `en_in_context: ''` and `general_meaning_en: undefined`, displaying the explicit localized unavailable notice while keeping `word` (`zh-TW`), `pinyin`, audio playback, and manual `Deep AI Analysis` intact with zero automatic network requests and zero DB writes.
  - `isUsableEnglishPrompt()` rejects NFD/NFC accented Vietnamese, CJK, Pinyin equivalents, `(Offline)` strings, and accent-/case-/punctuation-normalized matches against full `vocab.vi` or accented Vietnamese slash/semicolon/pipe clauses, while preserving valid short English words (`Go`, `Tea`, `Can`, `Ban`, `IT`, `Email`) when paired with distinct Vietnamese glosses.
- **Preserved Invariants:** `PRAGMA user_version = 3` untouched; zero writes/translations into `vocabulary.vi`; FSRS ratings/scheduling (`Again`, `Hard`, `Good`, `Easy`) and backup compatibility preserved; no new dependencies; `b3:v1:<lang>:*` and neutral `topic_clf:*` caches unchanged.
