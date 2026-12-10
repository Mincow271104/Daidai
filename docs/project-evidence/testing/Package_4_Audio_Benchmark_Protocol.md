# DaiDai 2.0 — Package 4 Audio Preset Benchmark Protocol

**Status:** `PROTOCOL READY — PHYSICAL DEVICE BENCHMARK DEFERRED UNTIL POST-PACKAGE 5`  
**Provisional App Preset:** `RecordingPresets.HIGH_QUALITY` (`44.1 kHz`, `128 kbps` AAC `.m4a` via `expo-audio` SDK 57) — *selected provisionally for cross-platform hardware compatibility; not yet empirically benchmarked on physical devices.*

---

## 1. Candidate Audio Presets

1. **Candidate A (Low-Bandwidth Speech):** `16 kHz`, mono, `~32 kbps` AAC (`.m4a`)
2. **Candidate B (Mid-Bitrate Speech):** `44.1 kHz`, mono, `~48–64 kbps` AAC (`.m4a`)
3. **Candidate C (SDK Baseline):** `RecordingPresets.HIGH_QUALITY` (`44.1 kHz`, `128 kbps` AAC `.m4a`)

## 2. Controlled Utterance Protocol & Metrics

- **Utterance Set:** 10 fixed, consented synthetic utterances (5 short Taiwanese Mandarin phrases `<= 1.8s`, 3 mixed Mandarin+English technical sentences `3–6s`, 2 Vietnamese utterances `3–6s`), recorded in quiet indoor environment (`< 45 dBA`) with **3 repetitions** per preset per device.
- **Metrics to Capture:**
  - Actual encoded sample rate (Hz), channels, codec/container, and measured bitrate (kbps) via `ffprobe` / PyAV.
  - File size (KB) and playback clarity check on device speaker.
  - PyAV/Faster-Whisper decode compatibility (success/error).
  - End-to-end STT latency (ms) and Character Error Rate (CER for `zh`) / Word Error Rate (WER for `vi`/`en`).
  - Device model, OS version, app build/commit SHA, and network mode (Local GPU vs. Gemini Cloud).

## 3. Benchmark Results Template

| Device & OS | App Commit | Candidate Preset | Measured Format (Hz / ch / kbps) | Avg File Size (KB) | PyAV Decode | Avg STT Latency (ms) | Avg CER / WER | Status |
|---|---|---|---|---|---|---|---|---|
| Physical iPhone (TBD) | Post-P5 Polish | Candidate A (`16 kHz / 32 kbps`) | `TBD` | `TBD` | `TBD` | `TBD` | `TBD` | **DEFERRED — NOT TESTED** |
| Physical iPhone (TBD) | Post-P5 Polish | Candidate B (`44.1 kHz / 48–64 kbps`) | `TBD` | `TBD` | `TBD` | `TBD` | `TBD` | **DEFERRED — NOT TESTED** |
| Physical iPhone (TBD) | Post-P5 Polish | Candidate C (`HIGH_QUALITY`) | `TBD` | `TBD` | `TBD` | `TBD` | `TBD` | **DEFERRED — NOT TESTED** |
| Physical Android (TBD) | Post-P5 Polish | Candidate A (`16 kHz / 32 kbps`) | `TBD` | `TBD` | `TBD` | `TBD` | `TBD` | **DEFERRED — NOT TESTED** |
| Physical Android (TBD) | Post-P5 Polish | Candidate B (`44.1 kHz / 48–64 kbps`) | `TBD` | `TBD` | `TBD` | `TBD` | `TBD` | **DEFERRED — NOT TESTED** |
| Physical Android (TBD) | Post-P5 Polish | Candidate C (`HIGH_QUALITY`) | `TBD` | `TBD` | `TBD` | `TBD` | `TBD` | **DEFERRED — NOT TESTED** |
