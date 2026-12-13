# DaiDai 2.0 — Course Evidence Changelog

| Date (Taipei) | Milestone | Code Branch & SHA | Evidence Branch & SHA | CI / Verification | Key Gate Status |
|---|---|---|---|---|---|
| `2026-12-13` | Cloud-Only Audio Cutover & One-Call Opt-In | `feat/cloud-only-audio-one-call` @ `bed102854868e85db5848960a01b25f7e67d4bc9` | `docs/cloud-only-audio-optimization` @ `d07b6c6a3b6350b58b5ede2b552a46494099c933` | CI `49096144404` `success`; iOS `49096326976` `success`; Android `5384d5f6` `FINISHED` | One-Call OFF; Live Corpus `BLOCKED` |
| `2026-12-13` | Cloud Audio Acceptance Hardening | `fix/cloud-audio-acceptance-hardening` @ `fc118002a950f1c4a9602b97508eb7c4e6f06a33` | `docs/cloud-audio-acceptance-hardening` @ `70f8060b4d5cc19bd307300cea23ec14790f438a` | CI `49103498453` `success` (`7/7` audio hardening) | Release Gate `BLOCKED` (Google Terms) |
| `2026-12-13` | Benchmark, Privacy & Evidence Corrections | `fix/cloud-audio-benchmark-and-privacy-corrections` @ `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994` | `docs/cloud-audio-benchmark-and-privacy-corrections` *(this branch)* | CI `49110636834` `completed / success` (1m16s — `10/10` audio hardening + full `npm test` + Python + `tsc` + `expo-doctor`) | `ENGINEERING CORRECTIONS COMPLETE`; One-Call OFF; Release Gate `BLOCKED` |
