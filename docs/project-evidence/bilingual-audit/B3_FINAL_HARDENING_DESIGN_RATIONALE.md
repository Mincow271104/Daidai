# DaiDai 2.0 — Package B3 Final Hardening Design Rationale (H1 & H2)

- **Code Reference:** `fix/bilingual-b3-final-hardening` @ [`d27d47ad9cecb9d8209dff7cab937058d4866849`](https://github.com/Mincow271104/Daidai/commit/d27d47ad9cecb9d8209dff7cab937058d4866849) (on top of `6259b61437356c16d62c4fc4da9789fe077d6bb8`)

---

## 1. Why English-Labeled Fields Must Never Show Vietnamese or Chinese

In a bilingual learning app where the target language is Taiwanese Mandarin (`zh-TW`), displaying `"Băng thông"` or `"電腦"` under an English heading such as *"Meaning in this sentence"* or *"General meaning:"* breaks semantic trust: the learner cannot tell whether the app failed to localize, treated Vietnamese as English, or silently fell back to an untranslated column. H1 prevents this at both the data-assembly boundary (`explainWordInContext()` returning `en_in_context: ''`, `general_meaning: ''` in `'en'`, and `general_meaning_en: undefined`) and the presentation boundary (`resolveWordContextDisplay()` in `src/utils/wordContextUi.ts` suppressing `.vi_in_context` and local `.general_meaning` in English mode).

Equally critical, **ASCII-only `original_term` values cannot be trusted unconditionally**. Under `PRAGMA user_version = 3`, `vocabulary` contains no persisted `meaning_en` column, and call sites such as `ConversationScreen` (`msg.translation_en || msg.spoken_text`) or legacy manual entries can write unaccented Vietnamese (`"Duong pho"`) or unverified text into `original_term`. Therefore `getTrustedLocalEnglishGloss()` validates the actual v3 source contract (`suggestion`, `dialogue`, or `(voice | paste)` sentences generated with dedicated English schema fields) before treating `original_term` as a local English gloss. Missing glosses fail honestly with a localized message (`"No English gloss is stored for this legacy entry yet."`) while keeping `zh-TW`, `pinyin`, audio playback, and manual `Deep AI Analysis` available.

---

## 2. Why Legacy Unaccented Vietnamese Needs Conservative Filtering (H2)

Many Vietnamese learners type prompts without diacritics (e.g., `"Xin chao"`, `"Duong pho"`, `"Di dau day?"`), while Gemini populates `vocabulary.vi` with the properly accented Vietnamese meaning (`"Xin chào"`, `"Đường phố"`, `"Đi đâu đấy?"`). Naïve regex detection of Unicode diacritics overlooks unaccented `original_term`, and naïve NFD decomposition fails to fold **`đ` / `Đ`** (`U+0111` / `U+0110`) because Latin D-with-stroke is not a combining sequence in Unicode.

`normalizeLatinForComparison()` solves this deterministically with zero external dependencies by:
1. Checking NFC + NFD combining marks (`U+0300–U+036F`) on `original_term` itself.
2. Normalizing strings via `.normalize('NFD').replace(/[\u0300-\u036f]/g, '')`.
3. Mapping `[đĐ] -> 'd'`.
4. Lowercasing and folding punctuation and repeated whitespace into single spaces.
5. Comparing against normalized `vocab.pinyin`, full `vocab.vi`, and slash/semicolon/pipe-separated clauses of `vocab.vi` that contain Vietnamese diacritics (`VIETNAMESE_DIACRITIC_RE`).

---

## 3. False-Positive vs. False-Negative Trade-Offs

- **Avoided Overbroad Rejection:** Rejecting short ASCII words (`<= 3` chars) or strings containing any Vietnamese-looking syllable (`ban`, `can`, `go`, `tea`, `in`, `on`, `it`) would falsely discard real English vocabulary prompts such as `"Go"` (`Đi`), `"Tea"` (`Trà`), `"Can"` (`Có thể`), `"Ban"` (`Cấm`), and `"IT"`. Requiring alignment with accented/normalized `vocab.vi` (or `pinyin`) preserves genuine short English words while catching unaccented duplicates of `.vi`.
- **Accepted Known Trade-Off:** Because string normalization compares against `vocab.vi` / `vocab.pinyin` without an embedded English/Vietnamese bilingual dictionary or LLM call, an unaccented Vietnamese `original_term` whose `.vi` is empty or paraphrased in completely different Vietnamese words (e.g., `"Toi ve truoc"` paired with `"Tôi đi trước nhé"`) is not matched by string comparison. On quizzes, such rare legacy entries remain scoped cleanly behind existing non-`.vi` protections (`listen_to_tw` / `self_check` remain the fallback whenever `.vi` matches or non-English markers appear), while on local-first `WordContextModal`, H1 protects `'en'` display completely via the trusted-source gate.

---

## 4. Why Preserving `PRAGMA user_version = 3` Is Safer Than a Schema v4 Migration

Attempting an automatic SQLite migration to `user_version = 4` or batch-translating historical `vocabulary.vi` rows without explicit Product Owner authorization would:
- Mutate historical learner records irreversibly (`vocabulary.vi` must never be overwritten or reinterpreted).
- Risk breaking cross-version JSON backup/restore compatibility audited in Package 5 and B1.
- Require offline-unsafe or unverified machine translation of user data.

Keeping `user_version = 3` and surfacing explicit unavailable UI when no English gloss is persisted protects learner data integrity now while leaving a clean future upgrade path (`user_version = 4` `meaning_en`) as an explicit future PO decision.
