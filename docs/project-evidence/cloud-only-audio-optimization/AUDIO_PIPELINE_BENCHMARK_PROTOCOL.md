# Audio Pipeline A/B Benchmark Protocol

- **Harness Location:** `scripts/benchmark-audio-pipeline.ts` (`parseBenchmarkArgs`, `computeCer`, `computeTokenWer`, `computePercentile`, `summarizeVariantMetrics`)
- **Related Code Commit:** `feat/cloud-only-audio-one-call` @ [`bed102854868e85db5848960a01b25f7e67d4bc9`](https://github.com/Mincow271104/Daidai/commit/bed102854868e85db5848960a01b25f7e67d4bc9)
- **Date:** `2026-12-13` (Asia/Taipei)
- **Status:** Protocol Implemented & Unit-Verified (`dry-run` ready); Live Audio Execution Pending Product Owner Consented Samples & API Key

---

## 1. Comparison Variants

| Variant | Flow | Models & Thinking Strategy | Normal Cloud Calls / Turn |
|---|---|---|---|
| **A — Cloud Two-Stage Baseline** (`audio_one_call_enabled = '0'`) | Native `expo-audio` capture -> Cloud STT (`AUDIO_STT`) -> Offline Phrasebook / Exact Cache -> Cloud Text Translation (`TEXT_TRANSLATION`) [+ optional gated `BACKGROUND_ENRICHMENT`] | `gemini-3.5-flash-lite` (`minimal`) with bounded fallback to `3.6-flash` / `3.8-flash` | **2 calls** normal (`0–1` on cache/phrasebook hit; up to `3` on complex domain turns with Pass 2) |
| **B — Cloud One-Call Candidate** (`audio_one_call_enabled = '1'`) | Native `expo-audio` capture -> Single Multimodal Request (`AUDIO_TO_TRANSLATION`, `AUDIO_ANALYSIS_SCHEMA` / `CONVERSATION_AUDIO_ONE_CALL_SCHEMA`) | `gemini-3.5-flash-lite` (`minimal`) -> `3.6-flash` -> `3.8-flash` (`low`) -> `4-hydrogen` (`low`); automatic Pass 2 disabled | **1 call** normal (no sequential STT->translate split, no automatic background call) |
| **C — Dedicated Transcribe Control** | Not active unless Product Owner enables compatible endpoint | `gemini-transcribe-1` + `TEXT_TRANSLATION` | **2 calls** (control benchmark only; cannot produce bilingual schema in 1 call) |

---

## 2. Target Audio Coverage (Minimum 30 Utterances)

When executed by the Product Owner with consented recordings stored in a gitignored local manifest (`eval/local_audio_manifest.json`), coverage requires at least **30 short recordings**:
- **15 `me` turns (Vietnamese / English / mixed code-switching):**
  - Common daily sentences, short 1–3 word phrases, multi-clause work/tech sentences, Vietnamese utterances containing English loanwords (`LINE Pay`, `API`, `deploy`, `server`), numbers/times/dates/prices, negation/corrections, and noisy/quiet speech.
- **15 `partner` turns (Taiwanese Mandarin):**
  - Natural Taipei colloquial phrasing + sentence-final particles (`喔`, `啦`, `呀`, `呢`, `嗎`), Taiwan terminology (`金融卡`, `行動電源`, `捷運`, `超商`, `軟體`), short replies (`好`, `沒關係`, `等一下`), domain/workplace terms, mixed English code-switching (`LINE`, `Slack`, `bug`), and silent/unclear clips to verify zero hallucination.

---

## 3. Privacy & Security Handling

- Raw `.m4a` audio recordings and local manifests remain **local-only and gitignored**; never committed to GitHub.
- `diagnostics.ts` strips file URIs, user prompts, transcripts, API keys, and tokens, logging only non-sensitive span durations (`ms`), `audioDurationMs`, `audioApproxBytes`, HTTP status, task labels, model IDs, and numeric `usageMetadata`.
- `GEMINI_API_KEY` is supplied only transiently via environment variable during `--live` runs (never written into `.env` or committed files).

---

## 4. Quality & Latency Metrics

1. **Speech Recognition:**
   - Normalized Character Error Rate (`computeCer`) on Traditional Chinese segments.
   - Normalized token Word Error Rate (`computeTokenWer`) on Vietnamese/English utterances.
   - High-risk entity fidelity (numbers, times, negation, currency/amounts, proper names).
2. **Translation & Linguistic Quality (1–5 Human Rubric):**
   - Semantic fidelity & speaker intent preservation (`me` vs `partner`).
   - Taiwan Traditional Chinese script purity (zero Simplified Chinese characters via `containsSimplifiedChinese`).
   - Tone-marked spaced Pinyin matching Traditional Chinese words and bilingual (`vi` / `en`) gloss accuracy.
   - Schema validity + non-hallucination on silent/noisy inputs.
3. **Performance & Quota Efficiency:**
   - End-to-end latency (`end_to_end_stop_to_result_ms`) P50 and P90 (`computePercentile`).
   - Stage breakdown (`audio_file_validation_ms`, `audio_encoding_or_upload_preparation_ms`, `model_capability_discovery_ms`, `gemini_request_ms`, `gemini_fallback_or_retry_ms`).
   - Actual HTTP attempt & token usage (`promptTokenCount`, `candidatesTokenCount`, `thoughtsTokenCount`, `totalTokenCount`).

---

## 5. Acceptance Gate Required Before Promoting One-Call to Default

- Zero critical semantic errors on any high-risk utterance (negation, number, time, amount, entity).
- Chinese CER within `<= +1.0` percentage point of the two-stage baseline across matched samples.
- Human translation rubric score within `<= 0.2` points (5-point scale) of baseline.
- Strictly lower stop-to-result P50/P90 latency AND normal request count reduced from `2` to `1`.
- If any criterion is unmeasured or fails, Variant A (two-stage Cloud baseline) stays default.
