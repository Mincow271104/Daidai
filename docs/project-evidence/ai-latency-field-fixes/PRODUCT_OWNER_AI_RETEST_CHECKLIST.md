# DaiDai 2.0 — Product Owner Physical-Device AI Retest Checklist (`bbe9109` / IPA `49566475877`)

- **Target Code Commit:** [`bbe91095b837626d1a3a1f9a72cda1995efeff8f`](https://github.com/Mincow271104/Daidai/commit/bbe91095b837626d1a3a1f9a72cda1995efeff8f)
- **Target IPA Artifact:** Run [`49566475877`](https://github.com/Mincow271104/Daidai/actions/runs/49566475877) -> `daidai-ipa` (`daidai.ipa` SHA-256 `0BB8E9E76B1914F20DF19CA890CBA77331475B532E711B1130229570AD944BFB`)
- **Instructions for Product Owner:** Execute these tests on a real device (especially **4G/LTE** for `PO-AI-FIX-01`..`11`), record the **actual status (`PASS` / `FAIL`)** and observed wall-clock seconds below, and **never include any raw API key string or fragment in screenshots or notes**.

---

## 1. Preconditions & Test Environment Log

- **Device Model / OS Version:** `____________________________` *(Owner to fill during QA)*
- **Build Source Installed:** `[ ] IPA Run 49566475877 (Sideloadly)   [ ] Android APK / Dev Build`
- **Primary Test Date & Tester:** `____________________________`
- **Setup Steps Before Testing:**
  1. Launch DaiDai 2.0 on iPhone and check **Settings (⚙️)** -> verify your BYOK Gemini key passes **Test Key** (`Valid`).
  2. Open **Settings -> AI Diagnostics -> Clear** before beginning so diagnostic ring entries match this run cleanly.
  3. Test both **English (`EN`)** and **Vietnamese (`VI`)** UI modes where noted.

---

## 2. Physical-Device Acceptance Checklist (`PO-AI-FIX-01` to `PO-AI-FIX-13`)

| Test ID | Workflow / Condition | Network | Exact Steps to Perform | Expected Result (`bbe9109`) | Actual Device Result (`PASS` / `FAIL`) | Observed Notes / Timing (s) |
|---|---|---|---|---|---|---|
| **`PO-AI-FIX-01`** | **Cold Launch Startup Gate (No Unfocused Field Fetch)** | 4G/LTE | Kill app completely, launch onto **Home**, wait `5s`, open **Settings -> AI Diagnostics** *before* opening Fields. | Zero `field_term_suggestions` requests fired during cold mount while unfocused. | `[ ] PASS  [ ] FAIL` | |
| **`PO-AI-FIX-02`** | **Fields: `Daily Life & Conversation` Cold Load** | 4G/LTE | Tap **Fields** tab on 4G/LTE -> start stopwatch when spinner starts -> stop when term cards render. | Loads valid terms within ~`2–14s` (no infinite `"Loading..."`); Diagnostics logs real model + latency + tokens. | `[ ] PASS  [ ] FAIL` | |
| **`PO-AI-FIX-03`** | **Fields: `Information Technology` Validation & Fallback** | 4G/LTE | Tap **Information Technology** chip on 4G/LTE -> observe term cards (`14` requested) + check pinyin cleanliness. | Renders valid IT cards cleanly; `"All returned term suggestions failed validation."` modal alert does NOT appear; any single malformed item is safely dropped/cleaned without failing the batch. | `[ ] PASS  [ ] FAIL` | |
| **`PO-AI-FIX-04`** | **Fields: Rapid Chip Switch & Cancel (`Daily -> IT -> Daily`)** | 4G/LTE | Tap **Daily**, tap **IT** after `0.5s`, tap **Daily** after `0.5s`; also test tapping the new **Cancel** button during a live load. | Previous requests abort cleanly; **Cancel** exits spinner immediately; IT terms never appear under Daily header; spinner never gets stuck. | `[ ] PASS  [ ] FAIL` | |
| **`PO-AI-FIX-05`** | **Fields: Cache Hit & Manual Refresh** | 4G/LTE | After loading **Daily**, switch to **IT** (let load), switch back to **Daily**; then tap **Refresh** explicitly and save 1 term. | Switching back to **Daily** renders cached batch instantly with cached indicator; **Refresh** fetches fresh terms; saved term disappears from current suggestions and stays excluded on next Refresh. | `[ ] PASS  [ ] FAIL` | |
| **`PO-AI-FIX-06`** | **Fields: Scoped Exclude Check (Domain Only)** | Wi-Fi / 4G | Save several **Conversation / AI Chat** (`communication`) sentences, then Refresh **IT** in **Fields**. | Saved Communication sentences do not block or degrade IT term suggestions; newly saved IT (`domain`) words stay excluded. | `[ ] PASS  [ ] FAIL` | |
| **`PO-AI-FIX-07`** | **Word Context Modal: Uncached Lookup + Rapid Word Switch** | 4G/LTE | Tap an **uncached** Chinese word in a sentence -> note latency; tap Word A -> quickly close modal -> open Word B. | Lookup finishes cleanly without 14s hung thinking models; closing/switching aborts Word A so Word A never overwrites Word B. | `[ ] PASS  [ ] FAIL` | |
| **`PO-AI-FIX-08`** | **AI Chat: Flash vs. Reasoning Mode & Cancel** | 4G/LTE | Send 1 prompt in **Flash** mode; send 1 deeper prompt in **Reasoning** mode (observe Pass 1 / Pass 2 and notice if partial Pass 1 occurs); cancel an in-flight chat by switching/creating a session. | Flash completes briskly via Flash-Lite fallback; Reasoning completes within ~`32s` shared budget (or preserves Pass 1 answer with localized partial notice); cancel stops spinner cleanly. | `[ ] PASS  [ ] FAIL` | |
| **`PO-AI-FIX-09`** | **Roleplay Custom Scenario Generation + Modal Dismiss** | 4G/LTE | Open **Quests -> Roleplay -> Custom Scenario**, generate 1 scenario; repeat and close modal mid-load. | Generation completes cleanly without omitted-thinking timeout; closing modal aborts request without late React state errors. | `[ ] PASS  [ ] FAIL` | |
| **`PO-AI-FIX-10`** | **Home: Voice Recording (Cloud Disclosure + 2-Step STT) & Text Paste** | 4G/LTE | Accept Cloud Audio Disclosure (`2026-12-13.v1` if first run), record `3–5s` speech -> tap Done; test text paste + immediate tab leave. | Transcription + Traditional Chinese/Pinyin/gloss card appears smoothly; one-call stays OFF by default. | `[ ] PASS  [ ] FAIL` | |
| **`PO-AI-FIX-11`** | **Conversation: 2-Turn Context + Pass 2 + Session Switch Abort** | 4G/LTE | Record `"Me"` then `"Partner"` turns; confirm Pass 2 chunks arrive; create new session mid-turn. | Turn 1 stays snappy; Pass 2 enriches in background; switching session aborts stale requests cleanly. | `[ ] PASS  [ ] FAIL` | |
| **`PO-AI-FIX-12`** | **Quests: 100% Offline Quiz Review + Bilingual Toggle (`EN` <-> `VI`)** | Airplane Mode | Enable **Airplane Mode**, open **Quests -> Start Quiz**, verify cards & FSRS rating (`Again`/`Hard`/`Good`/`Easy`); toggle Settings `VI <-> EN` and spot-check Fields banners/tabs. | Quiz starts `<1s` with zero network calls; all new banners/buttons localize cleanly in both `EN` and `VI`. | `[ ] PASS  [ ] FAIL` | |
| **`PO-AI-FIX-13`** | **Diagnostics Clipboard Privacy & Screenshot Redaction Check** | Any | Open **Settings -> AI Diagnostics -> Copy Report**, paste into Notes app, inspect entries + prepare `SHOT-01..10` for course PDF. | Copied report contains ONLY allowlisted fields (`model`, `status`, `latencyMs`, `stages`, `usageMetadata`, allowlisted codes/warnings)—zero API keys, zero transcripts, zero prompt text. | `[ ] PASS  [ ] FAIL` | |

---

## 3. Capture Sign-Off (For Dec 21, 2026 Course Presentation PDF)

- **Owner Verification Complete?** `[ ] YES   [ ] NO (Pending)`
- **Diagnostics Report Inspected & Clean (Zero API Keys / PII)?** `[ ] YES   [ ] NO`
- **Genuine Screenshots Saved to `docs/project-evidence/screenshots/`?** `[ ] YES   [ ] NO`
