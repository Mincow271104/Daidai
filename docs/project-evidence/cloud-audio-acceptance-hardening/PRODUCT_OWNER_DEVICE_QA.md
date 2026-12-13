# DaiDai 2.0 — Product Owner Physical-Device QA Checklist (Cloud Audio Hardening)

- **Target Code Commit:** `fc118002a950f1c4a9602b97508eb7c4e6f06a33` (`fix/cloud-audio-acceptance-hardening`)
- **Execution Status:** **`NOT TESTED ON DEVICE YET — PENDING PO BUILD & WALKTHROUGH`**

## Checklist

| ID | Surface / Flow | Procedure | Expected Result | Result |
|---|---|---|---|---|
| `QA-CAH-01` | First-Run Cloud Audio Disclosure | Tap mic on Home, Conversation, AI Chat, SpeakPractice, or NativeFeedbackModal on fresh state | `CloudAudioDisclosureModal` appears once with March 23, 2026 Gemini Terms link; cancel aborts recording; accept persists and starts recording | `NOT TESTED` |
| `QA-CAH-02` | Settings Privacy Review | Open Settings (`ApiKeySettingsModal`) -> tap Cloud Audio Privacy review button | Disclosure modal opens cleanly without iOS nested-modal freeze | `NOT TESTED` |
| `QA-CAH-03` | Diagnostics Report Export | Trigger a voice turn -> Settings -> Copy Diagnostics | Report shows `[os=... app=1.0.0]`, `turn=turn_...`, `genCalls`, `discovery`, `bgPass`, `budgetMs`; zero API keys, speech, or file URIs | `NOT TESTED` |
| `QA-CAH-04` | Overall Deadline & Unmount Cancel | Record on weak/throttled network or switch tabs mid-request | Turn aborts cleanly without hung spinner or stale Pass 2 overwrite | `NOT TESTED` |
| `QA-CAH-05` | Consented Human Audio A/B Run | Record local manifest in `eval/local_audio_manifest.json` and run `benchmark-audio-pipeline.ts --live` | `.json` & `.md` report with real P50/P90, CER/WER, tokens | `BLOCKED — NO APPROVED HUMAN AUDIO CORPUS` |
