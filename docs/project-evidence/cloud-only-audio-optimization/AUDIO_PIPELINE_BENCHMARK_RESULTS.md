# Audio Pipeline Benchmark Results

- **Code Branch & Commit:** `feat/cloud-only-audio-one-call` @ [`bed102854868e85db5848960a01b25f7e67d4bc9`](https://github.com/Mincow271104/Daidai/commit/bed102854868e85db5848960a01b25f7e67d4bc9)
- **Measurement Date:** `2026-12-13` (Asia/Taipei, UTC+08:00)
- **Live Gemini Credential in Environment:** `GEMINI_API_KEY` absent (`false`)
- **Consented Physical Human Audio Corpus (`eval/local_audio_manifest.json`):** Absent (`false`)

---

## 1. Live Acoustic & Latency Measurement Status

| Benchmark Dimension | Variant A (`two_stage_baseline`) | Variant B (`one_call_candidate`) | Evidence Status | Notes |
|---|---|---|---|---|
| **Stop-to-Result Latency P50 / P90 (ms)** | `BLOCKED / NOT VERIFIED` | `BLOCKED / NOT VERIFIED` | **NOT VERIFIED** | Requires live network + authorized `GEMINI_API_KEY` + physical recordings |
| **Per-Stage Live Latency Breakdown** | `BLOCKED / NOT VERIFIED` | `BLOCKED / NOT VERIFIED` | **NOT VERIFIED** | Span telemetry implemented in `diagnostics.ts` & `api.ts`; awaits live execution |
| **Normal Model Request Count / Turn** | `2` (`AUDIO_STT` + `TEXT_TRANSLATION`; mocked contract verified) | `1` (`AUDIO_TO_TRANSLATION`; mocked contract verified) | **Contract Verified (Mocked)** | Verified in `tests/cloud_only_audio_optimization_test.mjs` (`§8.2`) |
| **Chinese CER & VI/EN Token WER (30 samples)** | `BLOCKED / NOT VERIFIED` | `BLOCKED / NOT VERIFIED` | **NOT VERIFIED** | Metric engine (`computeCer`, `computeTokenWer`) unit-tested; no fake transcripts/audio generated |
| **Human 1–5 Rubric & High-Risk Sample Audit** | `BLOCKED / NOT VERIFIED` | `BLOCKED / NOT VERIFIED` | **NOT VERIFIED** | Pending Product Owner on-device & live API review |
| **Live Cold-Start Discovery Cost (`/v1beta/models`)** | `BLOCKED / NOT VERIFIED` | `BLOCKED / NOT VERIFIED` | **NOT VERIFIED** | Timeout reduced from `5000ms` to `2500ms`/page; 10-min TTL warm hit = `0ms` |

---

## 2. Verified Non-Live / Protocol / Mocked-Transport Execution Output

### Dry-Run CLI Output (`benchmark-audio-pipeline.js --dry-run`)
Executed cleanly after final edit on commit `bed1028`:
```json
{
  "status": "DRY_RUN_PROTOCOL_READY",
  "liveExecutionStatus": "BLOCKED_PENDING_KEY_AND_SAMPLES",
  "hasApiKeyInEnv": false,
  "manifestPath": "eval\\local_audio_manifest.json",
  "manifestFound": false,
  "variantRequested": "both",
  "metricsSupported": [
    "endToEndLatencyMs (P50 / P90)",
    "modelRequestCount",
    "transcriptCer",
    "transcriptTokenWer",
    "simplifiedLeaked",
    "schemaValid"
  ],
  "note": "No live Gemini API calls executed in --dry-run mode. Supply local consented manifest + GEMINI_API_KEY and pass --live to measure real audio latency and CER/WER."
}
```

### Mocked-Transport Contract Verification (`tests/cloud_only_audio_optimization_test.mjs`)
- **Automated suite pass:** `4/4` tests passed in `cloud_only_audio_optimization_test.mjs` alongside all `15` `npm test` suites (Run `bed1028` + Ubuntu CI [`49096144404`](https://github.com/Mincow271104/Daidai/actions/runs/49096144404)).
- **Explicit Disclaimer:** Mocked-transport contract tests prove single-call request accounting (`1` call vs `2` calls), zero Local GPU HTTP probes, thinking-level adaptation (`minimal` -> `low` on `3.8-flash` / `4-hydrogen`), Traditional Chinese normalization, and silence safety (`NO_SPEECH_DETECTED`). Mocked tests **do not** prove real-world live Gemini ASR accuracy or real mobile network RTT.

---

## 3. Decision Outcome

Because live acoustic CER/WER and human-reviewed quality could not be measured in this environment, **experimental one-call mode remains behind the non-default `audio_one_call_enabled` feature flag (`false` by default)**, preserving the Cloud-only two-stage pipeline (zero local GPU probing + task-specific profiles) until the Product Owner runs physical-device QA (`PRODUCT_OWNER_DEVICE_QA.md`).
