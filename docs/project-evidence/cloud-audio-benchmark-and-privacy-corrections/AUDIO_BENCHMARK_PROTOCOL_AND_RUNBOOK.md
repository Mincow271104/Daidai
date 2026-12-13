# DaiDai 2.0 — Audio Benchmark Protocol & Runbook

> **Important:** A benchmark runbook and CLI harness describe how a live experiment can be executed reproducibly; **this runbook is not evidence that a live human-audio run has been performed.**

- **Runner:** `scripts/benchmark-audio-pipeline.ts`
- **Manifest Template:** `eval/local_audio_manifest.template.json`
- **Human Rubric Template:** `eval/HUMAN_REVIEW_RUBRIC_TEMPLATE.md`
- **Gitignored Local Paths:** `eval/local_audio_manifest.json`, `eval/audio_samples/`, `eval/benchmark_results/`

## 1. Fair A/B Execution & Cache Modes

- **Pair Order vs. Execution Position:** Each paired sample records `pairOrder` (`'A_then_B' | 'B_then_A' | 'single'`, deterministically seeded via `--seed`) and `executionPosition` (`1 | 2`).
- **Cache Isolation:** Before each run, `ai_cache` and `modelCapabilities` cache are cleared so Variant A cannot prime Variant B.
- **Two Explicit Cache Modes (`--cache-mode`):**
  1. `production_realistic`: preserves seeded local phrasebook behavior and records exact `cacheSource` (`'offline_phrasebook' | 'exact_cache' | 'none'`) and `cacheState` (`'cold' | 'offline_phrasebook' | 'exact_cache'`). Never labels a phrasebook hit as a cold Gemini request.
  2. `controlled_cloud`: clears `offline_phrases` in the isolated `:memory:` DB and passes `bypassLocalShortcuts: true` to isolate Cloud STT/translation pipeline behavior without modifying production defaults.

## 2. Request & Attempt Accounting

Every row and summary separately reports: `logicalTaskCalls`, `generateContentAttempts`, `httpResponsesReceived`, `discoveryRequests`, `sameModelRetries`, `modelFallbacks`, `keyRotations`, `offlinePhrasebookHits`, `exactCacheHits`, and `backgroundPass2Requests`.

## 3. Conditions for a Valid Live Run & Proposed Quality Threshold

- **Prerequisites for Live Execution:** (1) consented human audio samples, (2) ground-truth manifest references (`referenceTranscript` + relevant translation references), (3) `GEMINI_API_KEY` in a secure local environment, (4) explicit `--cache-mode`, and (5) a human review plan (`eval/HUMAN_REVIEW_RUBRIC_TEMPLATE.md`).
- **Proposed Live Quality Threshold (30 Samples):** The `>= 30` sample threshold in the runner is a proposed internal benchmark threshold for acceptance-quality live comparison before considering One-Call promotion; it is **not** an inferred course-submission requirement unless explicitly stated by the course rubric.
- **Privacy Rule:** Manifest validator rejects duplicate IDs, invalid fields, and missing audio files. Output JSON/MD never contains raw audio paths, transcripts, reference text, translations, API keys, or raw error messages.
