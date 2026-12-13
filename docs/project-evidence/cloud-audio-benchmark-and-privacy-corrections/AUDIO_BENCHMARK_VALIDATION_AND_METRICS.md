# DaiDai 2.0 — Audio Benchmark Validation & Metrics Specification

> **Status Headline:** **No live audio quality result is available yet.** All benchmark runs executed to date are `MOCKED_DEVELOPMENT_ONLY` plumbing checks; `audio_one_call_enabled` remains `'0'` (OFF).

- **Code Commit SHA:** `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994`
- **Primary Files:** `src/services/validators.ts`, `scripts/benchmark-audio-pipeline.ts`, `eval/HUMAN_REVIEW_RUBRIC_TEMPLATE.md`

## 1. Strict Result Validation Contracts

1. **Home Pipeline (`validateAnalysisResult` in `src/services/validators.ts`):**
   - Rejects non-objects, missing `transcribed_text` when `expectedSpeech: true`, non-array or empty `items` on speech samples, and any item missing `sentence_en`, `sentence_tw`, valid non-CJK `pinyin`, `vi`, `topic`, `chunks`, or valid `terms`.
   - Allows `transcribed_text === ''` and `items.length === 0` **only** when `sampleKind === 'silence_control'` (`expectedSpeech: false`).
   - Completely removes the prior `res?.items?.length >= 0` fallback.
2. **Conversation Pipeline (`validateConversationTranslationContract`):**
   - Validates `spoken_text` presence/absence against `expectedSpeech`, `translation_tw` non-empty, `pinyin` free of CJK characters, required `translation_vi` / `translation_en` gloss for target `lang`, and `chunks` CJK concatenation parity with `translation_tw`.

## 2. Reference-Based Metrics, Plumbing vs. Quality, and Missing-Data Rules

- `transcriptCer` & `transcriptTokenWer`: computed only when `sampleKind === 'speech'` and `referenceTranscript` is non-empty; otherwise `null` (`NOT_MEASURED`).
- `translationTwCer`: character-level edit distance against `referenceTw` when supplied (`null` otherwise). **This is a character-level similarity metric only, NOT a measure of semantic adequacy.**
- `translationViWer` / `translationEnWer`: token WER against `referenceVi` / `referenceEn` when supplied (`null` otherwise).
- **Mocked Plumbing vs. Live Quality:** A mocked echo fixture producing `CER = 0` or `WER = 0` verifies runner plumbing and metric formulas only; it is **not** evidence of Gemini recognition or translation accuracy.

## 3. High-Risk Evaluation & Human Review Rubric

- `highRiskTags` + `highRiskFacts` track `NONE | NOT_REVIEWED | PARTIAL | PASS | CRITICAL_FAIL`. Any `humanPassed === false` marks `CRITICAL_FAIL`.
- `eval/HUMAN_REVIEW_RUBRIC_TEMPLATE.md` provides a 7-dimension 1–5 human rubric (meaning, negation/modality, numbers/entities, natural Taiwanese phrasing, Pinyin alignment, VI/EN gloss quality, speaker direction) and zero-tolerance high-risk fact checklist. No human evaluation scores have been recorded (`NOT_REVIEWED`).
