# DaiDai 2.0 — Audio Benchmark Validation & Metrics Specification

- **Code Commit SHA:** `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994`
- **Primary Files:** `src/services/validators.ts`, `scripts/benchmark-audio-pipeline.ts`, `eval/HUMAN_REVIEW_RUBRIC_TEMPLATE.md`

## 1. Strict Result Validation Contracts

1. **Home Pipeline (`validateAnalysisResult` in `src/services/validators.ts`):**
   - Rejects non-objects, missing `transcribed_text` when `expectedSpeech: true`, non-array or empty `items` on speech samples, and any item missing `sentence_en`, `sentence_tw`, valid non-CJK `pinyin`, `vi`, `topic`, `chunks`, or valid `terms`.
   - Allows `transcribed_text === ''` and `items.length === 0` **only** when `sampleKind === 'silence_control'` (`expectedSpeech: false`).
   - Completely removes the prior `res?.items?.length >= 0` fallback.
2. **Conversation Pipeline (`validateConversationTranslationContract`):**
   - Validates `spoken_text` presence/absence against `expectedSpeech`, `translation_tw` non-empty, `pinyin` free of CJK characters, required `translation_vi` / `translation_en` gloss for target `lang`, and `chunks` CJK concatenation parity with `translation_tw`.

## 2. Reference-Based Metrics & Missing Data Rules

- `transcriptCer` & `transcriptTokenWer`: computed only when `sampleKind === 'speech'` and `referenceTranscript` is non-empty; otherwise `null` (`NOT_MEASURED`).
- `translationTwCer`: character-level edit distance against `referenceTw` when supplied (`null` otherwise). **Explicitly labelled as character similarity only, not semantic correctness.**
- `translationViWer` / `translationEnWer`: token WER against `referenceVi` / `referenceEn` when supplied (`null` otherwise).
- `taiwanTraditionalValid` / `simplifiedLeaked` & `missingFields`: always recorded per run.

## 3. High-Risk Evaluation & Human Review Rubric

- `highRiskTags` + `highRiskFacts` track `NONE | NOT_REVIEWED | PARTIAL | PASS | CRITICAL_FAIL`. Any `humanPassed === false` marks `CRITICAL_FAIL`.
- `eval/HUMAN_REVIEW_RUBRIC_TEMPLATE.md` defines the 7-dimension 1–5 human rubric and zero-tolerance high-risk checklist. Absent reviews remain `NOT_REVIEWED`.
