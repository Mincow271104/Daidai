# DaiDai 2.0 — Audio Pipeline A/B Benchmark Results

- **Live Human Audio Corpus Status:** **`BLOCKED — NO APPROVED HUMAN AUDIO CORPUS`** (and **`BLOCKED — NO LIVE GEMINI_API_KEY IN ENV`**)
- **Executable Harness Contract Status:** **`MOCKED CONTRACT PASS`** (verified in `tests/cloud_only_audio_optimization_test.mjs` `Hardening §5`)
- **Feature Flag Default:** `audio_one_call_enabled = '0'` (One-Call remains **OFF** by default until real human-corpus P50/P90 latency, CER/WER, and schema metrics justify promotion).

## 1. Mocked Harness Verification (`fc11800`)

Executed `benchmark.runExecutableBenchmark(...)` in `tests/cloud_only_audio_optimization_test.mjs` against a temporary audio fixture and deterministic mock `fetchImpl`:

| Metric | A (`A_two_stage_baseline`) | B (`B_one_call_candidate`) | Notes |
|---|---:|---:|---|
| Mode | `EXECUTABLE_MOCK_HARNESS` | `EXECUTABLE_MOCK_HARNESS` | Mock HTTP transport; NOT live acoustic evidence |
| Sample Runs | 1 | 1 | Paired run (`seed: 123`) |
| `avgGenerateContentAttempts` | 2 | 1 | Confirms 2-call vs 1-call accounting |
| `meanCer` / `meanWer` | 0 / 0 | 0 / 0 | Mocked echo transcript |
| Output Artifacts | `.json` + `.md` | `.json` + `.md` | Generated and verified on disk |

## 2. Live Human Corpus Results

- **Status:** `BLOCKED — NO APPROVED HUMAN AUDIO CORPUS`
- **Outstanding:** Product Owner must record consented human voice samples covering Taiwanese Mandarin, Vietnamese, and English code-switching (`LINE Pay`, etc.) in `eval/local_audio_manifest.json` (gitignored) and run `benchmark-audio-pipeline.ts --live` with an active `GEMINI_API_KEY`.
