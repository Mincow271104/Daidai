# DaiDai 2.0 — Stage B4 Product Owner Physical-Device QA Checklist

- **Target Code Baseline:** `fix/bilingual-b3-final-hardening` @ [`d27d47ad9cecb9d8209dff7cab937058d4866849`](https://github.com/Mincow271104/Daidai/commit/d27d47ad9cecb9d8209dff7cab937058d4866849)
- **Installable Artifacts (Built on `d27d47a`):**
  - **Android `preview` APK:** Build [`fd8a548e-98c3-4c33-b3b3-239095f2e6c3`](https://expo.dev/accounts/mincow/projects/daidai-app/builds/fd8a548e-98c3-4c33-b3b3-239095f2e6c3) (`https://expo.dev/artifacts/eas/h2-GRP0KUXynestq5N5tlX-heUUArIZo1GCi3-icM5c.apk`, expires `2026-12-27T08:07:47.730Z`)
  - **iOS Unsigned IPA (Sideloadly):** GitHub Actions Run [`49085359618`](https://github.com/Mincow271104/Daidai/actions/runs/49085359618) / Artifact `daidai-ipa` (`16663644106`, expires `2026-12-27T08:15:49Z`, requires Sideloadly/signing)
- **Overall Status:** **`PENDING — PRODUCT OWNER DEVICE ACTION`** *(No physical device was attached during agent execution; fill in Device Model, OS Version, Date/Time, and PASS/FAIL during walkthrough.)*

---

## Group A — Bilingual Language, Cold Restart & Backup Persistence

| ID | Verification Step | Status | Device / Notes |
|---|---|---|---|
| `PO-B4-A1` | Switch **App Language** `Tiếng Việt` → `English` → `Tiếng Việt` in Settings (`ApiKeySettingsModal`); force-quit and reopen app to verify persisted language hydrates cleanly with no wrong-language flash | **`PENDING — PRODUCT OWNER DEVICE ACTION`** | |
| `PO-B4-A2` | Navigate all 6 tabs (`Chat`, `AI Tutor`, `Learn`, `Vocab`, `Quests`, `Fields`) in `'en'` and `'vi'`; check narrow-screen text wrapping and zero clipped/overlapping labels | **`PENDING — PRODUCT OWNER DEVICE ACTION`** | |
| `PO-B4-A3` | Confirm learning content remains Traditional Chinese (`zh-TW`) with aligned Pinyin regardless of UI language | **`PENDING — PRODUCT OWNER DEVICE ACTION`** | |
| `PO-B4-A4` | Export backup in `'en'` (or restore an older backup missing `app_language`) and verify `app_language` + existing SQLite vocabulary/FSRS data are preserved cleanly; note any restore warning alerts | **`PENDING — PRODUCT OWNER DEVICE ACTION`** | |

---

## Group B — B3 / H1 / H2 Regression on Real UI

| ID | Verification Step & Target Capture | Status | Device / Notes |
|---|---|---|---|
| `PO-B4-B1` | **`B3H_H1_legacy_wordcontext_en.png`**: In English mode, open `WordContextModal` on legacy `頻寬` (`vi: "Băng thông"`). Confirm `頻寬` + `pín kuān` stay visible, `"No English gloss is stored for this legacy entry yet."` appears, no Vietnamese leaks under English headings, and `Deep AI Analysis` button is present without auto-calling Gemini | **`PENDING — PRODUCT OWNER DEVICE ACTION`** | |
| `PO-B4-B2` | **`B3H_H1_deep_ai_en.png`**: Tap `Deep AI Analysis` with PO BYOK key + network active; verify genuine English context, general meaning, and example sentence appear alongside `zh-TW` and Pinyin | **`PENDING — PRODUCT OWNER DEVICE ACTION`** | |
| `PO-B4-B3` | **`B3H_H2_unaccented_vi_quiz_en.png`**: Start an English-mode quiz on legacy unaccented Vietnamese (`"Xin chao"` / `"Duong pho"`) vs valid English (`"bandwidth"` / `"Go"`). Confirm unaccented VI never appears as an English prompt while valid English & `listen_to_tw`/`self_check` + FSRS buttons (`Hard`, `Good`, `Easy`) work normally | **`PENDING — PRODUCT OWNER DEVICE ACTION`** | |
| `PO-B4-B4` | **`B3H_vi_regression_sanity.png`**: Switch back to `Tiếng Việt` and verify legacy Vietnamese Word Context and Vietnamese quizzes (`tw_to_vi`, etc.) remain intact | **`PENDING — PRODUCT OWNER DEVICE ACTION`** | |
| `PO-B4-B5` | Repeat an equivalent AI lookup in `'vi'` and then `'en'` to confirm `b3:v1:<lang>:*` cache isolation returns matching-locale output without stale Vietnamese leakage | **`PENDING — PRODUCT OWNER DEVICE ACTION`** | |

---

## Group C — Live AI Production UI Flows (PO BYOK Key Required)

> Enter BYOK Gemini key manually on device; never include API keys in screenshots or repository files.

| ID | Workflow | Status | Notes |
|---|---|---|---|
| `PO-B4-C1` | **Home / Word Context:** Analyze text/voice in `'en'`; verify English explanation + `zh-TW`/Pinyin + Vietnamese `.vi` non-overwrite | **`PENDING — PRODUCT OWNER DEVICE ACTION`** | |
| `PO-B4-C2` | **AI Tutor (Flash & Reasoning):** Send a query in `'en'` in both Flash and Reasoning modes; verify English badges (`Analysis` / `Quote` / `Recommended`) & `zh-TW` | **`PENDING — PRODUCT OWNER DEVICE ACTION`** | |
| `PO-B4-C3` | **Conversation Dual-Pass:** Run Pass 1 + Pass 2 in `'en'`; verify English register/context cues while partner half stays `zh-TW` | **`PENDING — PRODUCT OWNER DEVICE ACTION`** | |
| `PO-B4-C4` | **Dialogue Roleplay & Quests:** Run a roleplay turn and generate quests in `'en'`; confirm zero Vietnamese leakage in English-labeled outputs | **`PENDING — PRODUCT OWNER DEVICE ACTION`** | |

---

## Group D — Linked Project-Level Physical Checks (Not Duplicated)

- **UX-P1 Visual, Safe-Area, Notch, Landscape & Notification Readback Checklist:** See [Global_UX_PO_Decisions.md](../decisions/Global_UX_PO_Decisions.md) and [UX_P1_Test_Report.md](../ux-polish/UX_P1_Test_Report.md) *(still `NOT TESTED` on `d27d47a`)*.
- **Package 4 Controlled Audio Preset Benchmark (`16 kHz` vs `44.1 kHz` AAC, CER/WER, latency):** See [Package_4_Audio_Benchmark_Protocol.md](../testing/Package_4_Audio_Benchmark_Protocol.md) *(still `NOT TESTED` until physical-device audio measurements are recorded)*.
