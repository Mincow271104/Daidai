# Product Owner Physical-Device Acceptance Checklist — Cloud-Only Audio Pipeline

- **Code Branch & Commit:** `feat/cloud-only-audio-one-call` @ [`bed102854868e85db5848960a01b25f7e67d4bc9`](https://github.com/Mincow271104/Daidai/commit/bed102854868e85db5848960a01b25f7e67d4bc9)
- **Android Build Reference:** EAS `preview` APK [`5384d5f6-1eff-44ce-ac68-5774d748e3af`](https://expo.dev/accounts/mincow/projects/daidai-app/builds/5384d5f6-1eff-44ce-ac68-5774d748e3af) *(awaiting build completion if still running)*
- **iOS Build Reference:** GitHub Actions IPA [`49096326976`](https://github.com/Mincow271104/Daidai/actions/runs/49096326976) *(awaiting runner completion if still running)*
- **Overall Execution Status:** `NOT RUN — PENDING PRODUCT OWNER DEVICE VERIFICATION`

> Record the exact Build ID, Device Model, OS Version, Network Type, Actual Model ID from Settings -> Diagnostics, Latency (ms), Pass/Fail, and attach genuine screenshots below during execution. Do not mark PASS from CI or builds alone.

---

## Acceptance Test Matrix

| Test ID | Scenario & Exact Steps | Expected Behavior | Status | Recorded Build / Device / OS / Network | Observed Model / Latency / Screenshot Ref |
|---|---|---|---|---|---|
| **QA-CA-01** | Open app on **Wi-Fi**, then repeat on **mobile data (4G/5G)**; verify BYOK Gemini key in Settings | Keys load cleanly from SecureStore without network hangs | `NOT RUN` | | |
| **QA-CA-02** | Open **Settings** modal (`ApiKeySettingsModal`) with NO Local GPU server running | Local GPU URL/Token form inputs are retired; Cloud-Only Audio Pipeline card displays; `audio_one_call_enabled` defaults OFF | `NOT RUN` | | |
| **QA-CA-03** | **Home / Learning (2-stage default):** record (a) short VI sentence, (b) long VI sentence, (c) Taiwan Mandarin sentence, (d) English/code-switching (`LINE Pay`), (e) domain term | Faithful transcript, `zh-TW` Traditional Chinese (0 Simplified), tone Pinyin, VI/EN glosses, `Cloud` or `Offline` badge (never `GPU`) | `NOT RUN` | | |
| **QA-CA-04** | **Conversation (2-stage default):** record `me` (VI -> zh-TW) and `partner` (zh-TW -> VI/EN) turns; inspect Diagnostics | Both transcript & translation accurate; Diagnostics shows `audio_stt_baseline` + `audio_translation_baseline` + `stages` | `NOT RUN` | | |
| **QA-CA-05** | Verify Traditional Chinese script, Pinyin alignment, VI/EN glosses, Save to Vocab, and `auto_speak` playback | All saved fields populated in SQLite + FSRS, TTS speaks naturally | `NOT RUN` | | |
| **QA-CA-06** | Toggle **Experimental One-Call Audio Mode = ON** in Settings; repeat one Home turn and one `me` + `partner` Conversation turn | Diagnostics shows **1** Cloud call (`audio_study_single_call` / `audio_conversation_single_call`), 0 Pass 2 call; compare quality & latency vs default | `NOT RUN` | | |
| **QA-CA-07** | Switch UI language **Vietnamese <-> English** and repeat one recording in Conversation/Home | Prompt instructions, badges, and UI glosses match chosen language consistently | `NOT RUN` | | |
| **QA-CA-08** | Force-close app, reopen (**cold start**), record request #1, then immediately record request #2 (**warm start**) | Record `model_capability_discovery_ms` + end-to-end latency for cold vs warm via **Copy Report** | `NOT RUN` | | |
| **QA-CA-09** | Error handling: test (a) Airplane Mode, (b) intentionally wrong key (temporary test key), (c) `<0.5s` short tap | Honest localized errors (`NETWORK_OFFLINE` / `HTTP_401` / `REC_TOO_SHORT`); `isProcessing` resets cleanly; app does not freeze | `NOT RUN` | | |
| **QA-CA-10** | Inspect device cache directory / post-processing storage cleanup & save sanitized report via **Copy Report** | Temporary recording files deleted after request settles; copied report contains zero keys/URIs/transcripts | `NOT RUN` | | |
