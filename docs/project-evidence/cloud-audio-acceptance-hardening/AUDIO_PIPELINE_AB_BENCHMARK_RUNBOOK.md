# DaiDai 2.0 — Executable A/B Audio Pipeline Benchmark Runbook

- **Runner Script:** `scripts/benchmark-audio-pipeline.ts`
- **Manifest Template:** `eval/local_audio_manifest.template.json`
- **Gitignored Local Sample Paths:** `eval/local_audio_manifest.json`, `eval/audio_samples/`, `eval/benchmark_results/`

## 1. What Changed

Previously, `scripts/benchmark-audio-pipeline.ts --live` only printed `LIVE_PREFLIGHT_OK`. It now compiles and executes the **actual production TypeScript pipeline** (`processAudio` with `oneCall: false`, `processAudioOneCall`, `transcribeSpeech` + `translateInstantFirstPass` + optional `analyzeBackgroundSecondPass`, and `translateAudioTurnOneCall`) using an isolated in-memory SQLite (`node:sqlite`) and disk-backed audio reader.

## 2. Experimental Design & Fairness Controls

- **Paired Randomized Order:** Controlled by `--seed <n>` so each sample runs `A -> B` or `B -> A` with deterministic reproducibility.
- **Cache Isolation:** Clears `ai_cache` and invalidates `modelCapabilities` cache before each paired run so cold-path A/B comparisons are uncontaminated.
- **Background Pass 2 Separation:** Primary A/B metrics measure `transcribeSpeech` + `translateInstantFirstPass` vs `translateAudioTurnOneCall`. Optional `--include-pass2` records `backgroundPass2Ms` separately without distorting primary user-perceived latency.
- **Collected Telemetry:** `turnId`, `endToEndLatencyMs` (P50 / P90), `generateContentAttempts`, `discoveryRequests`, `retryCount`, `fallbackCount`, `usageTokens` (`promptTokenCount`, `candidatesTokenCount`, `thoughtsTokenCount`, `totalTokenCount`), `transcriptCer`, `transcriptTokenWer`, `simplifiedLeaked`, and `schemaValid`.

## 3. Commands

```powershell
# Dry-run protocol & readiness check (0 network calls)
npx tsx scripts/benchmark-audio-pipeline.ts --dry-run

# Live human-audio A/B comparison (requires consented local manifest + GEMINI_API_KEY)
$env:GEMINI_API_KEY = "<your-key>"
node <compiled-out>/scripts/benchmark-audio-pipeline.js --live --manifest eval/local_audio_manifest.json --variant both --seed 42 --out eval/benchmark_results/ab_run.json
```
