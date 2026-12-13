# DaiDai 2.0 — Audio Benchmark Protocol & Runbook

- **Runner:** `scripts/benchmark-audio-pipeline.ts`
- **Manifest Template:** `eval/local_audio_manifest.template.json`
- **Human Rubric Template:** `eval/HUMAN_REVIEW_RUBRIC_TEMPLATE.md`
- **Gitignored Local Paths:** `eval/local_audio_manifest.json`, `eval/audio_samples/`, `eval/benchmark_results/`

## 1. Fair A/B Execution & Cache Modes

- **Pair Order Semantics:** Each paired sample records `pairOrder` (`'A_then_B' | 'B_then_A' | 'single'`, deterministically seeded via `--seed`) and `executionPosition` (`1 | 2`).
- **Cache Isolation:** Before each run, `ai_cache` and `modelCapabilities` cache are cleared so Variant A cannot prime Variant B.
- **Two Explicit Cache Modes (`--cache-mode`):**
  1. `production_realistic`: preserves seeded local phrasebook behavior and records exact `cacheSource` (`'offline_phrasebook' | 'exact_cache' | 'none'`) and `cacheState` (`'cold' | 'offline_phrasebook' | 'exact_cache'`). Never labels a phrasebook hit as a cold Gemini request.
  2. `controlled_cloud`: clears `offline_phrases` in the isolated `:memory:` DB and passes `bypassLocalShortcuts: true` to isolate Cloud STT/translation pipeline behavior without modifying production defaults.

## 2. Request & Attempt Accounting

Every row and summary separately reports: `logicalTaskCalls`, `generateContentAttempts`, `httpResponsesReceived`, `discoveryRequests`, `sameModelRetries`, `modelFallbacks`, `keyRotations`, `offlinePhrasebookHits`, `exactCacheHits`, and `backgroundPass2Requests`.

## 3. Corpus & Privacy Rules

- Minimum **30 consented human samples** required for acceptance-quality `LIVE_GEMINI_RUN`; smaller runs or mocked runs emit `DEVELOPMENT_ONLY_CORPUS_TOO_SMALL` or `MOCKED_DEVELOPMENT_ONLY` and never satisfy `acceptanceGate: 'PASS'`.
- Manifest validator rejects duplicate IDs, invalid `pipeline`/`lang`/`durationMs`, missing `referenceTranscript` on speech samples, and missing audio files. Output JSON/MD never contains raw audio paths, transcripts, reference text, translations, API keys, or raw error messages.
