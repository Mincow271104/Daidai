# DaiDai 2.0 — Product Owner Manual Device Test Checklist (`0bf3b16`)

- **Target Code Baseline:** `fix/cloud-audio-benchmark-and-privacy-corrections` @ `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994`
- **Status:** **`REQUIRES PRODUCT OWNER DEVICE ACTION`** (`NOT RUN`)
- **Rule:** Automated suites (`133/133`) already cover SQLite, FSRS math, allowlisted diagnostics schema, and mocked pipeline contracts. This checklist contains **only** the high-value checks requiring a physical iPhone / Android phone, real microphone, real OS permissions/Share Sheet, and human eyes before recording your course demo.

> **Privacy Precaution:** Use **disposable test vocabulary/sessions** and a **personal/sandbox Gemini API key**. Mask or crop API keys (`AIza...`) and avoid speaking sensitive personal information before capturing screenshots or video.

---

## Priority 1 — Essential High-Value End-to-End Scenarios (Do First)

| ID | Platform | Flow & Exact Steps | Expected Result | Pass / Fail | Notes |
|---|---|---|---|---|---|
| `DEV-E2E-01` | iOS & Android | **Boot, Bilingual Toggle & Safe Areas:** Open app -> tap Settings (gear icon) -> switch Language `VI` <-> `EN` -> close Settings -> tap across all 6 tabs (`Conversation`, `AI Chat`, `Home`, `Vocab`, `Quests`, `Field`). | All tab labels, cards, and headers update cleanly in chosen language; no text overlaps iOS notch/Home indicator or Android nav bar. | `[ ] PASS  [ ] FAIL` | |
| `DEV-E2E-02` | iOS & Android | **BYOK Key Entry & Test Key:** Settings -> paste personal Gemini API key -> tap Save -> tap Test Key icon. Then reopen Settings and verify masked key persists. | Masked key displays (`AIza...xxxx`), Test Key succeeds, key survives app force-quit & relaunch. | `[ ] PASS  [ ] FAIL` | |
| `DEV-E2E-03` | iOS & Android | **Cloud Audio Disclosure v1 & Voice Capture (Home):** On fresh state (or after clearing app data), tap Home mic -> tap *Cancel* -> verify mic does NOT start -> tap Home mic again -> tap *Understand & Continue* -> grant mic permission -> speak a short phrase -> wait for 1.5s silence auto-stop or tap Stop. | Disclosure modal prompts before first upload; Cancel aborts cleanly; Accept proceeds; recording timer advances (>0s, not stuck at 0s); card renders `zh-TW` Traditional Chinese + Pinyin + gloss + terms -> Save succeeds. | `[ ] PASS  [ ] FAIL` | |
| `DEV-E2E-04` | iOS & Android | **Conversation Two-Stage Turn & Session Switch Safety:** Open Conversation -> record *Me* turn -> confirm TW + Pinyin card renders -> start *Partner* turn (speak Mandarin) -> verify card renders -> open History -> start/switch session. On Settings -> confirm One-Call toggle is **OFF** by default. | Both speakers render distinct bubbles cleanly with TTS playback (`autoSpeak` on); switching sessions mid-flight never appends to wrong session. | `[ ] PASS  [ ] FAIL` | |
| `DEV-E2E-05` | iOS & Android | **AI Chat -> Vocab Save -> Offline Quests + FSRS Rating Bar:** In AI Chat, ask a Taiwan phrasing question in Reasoning mode -> expand thought/variations -> tap Save (`+ Vocab`) -> open **Vocab** (`Communication` scope) -> open **Quests** -> verify Due count matches -> complete 1 quiz card -> on right answer tap `Hard`/`Good`/`Easy` (on wrong answer observe `Again`). | Word saves once (`communication` scope); due count syncs across Vocab/Quests; wrong auto-records `Again`; right shows 3-button FSRS rating bar; due count decrements after completion. | `[ ] PASS  [ ] FAIL` | |

---

## Priority 2 — OS Integration, Modal & Edge-Case Checks

| ID | Platform | Flow & Exact Steps | Expected Result | Pass / Fail | Notes |
|---|---|---|---|---|---|
| `DEV-OS-01` | **iOS specifically** | Open `Settings` (`ApiKeySettingsModal`) -> tap *Cloud Voice Processing Notice* review button -> close disclosure modal. Also open `Conversation` -> tap Flag (`NativeFeedbackModal`) -> tap mic if unaccepted. | Parent modal hides cleanly while disclosure modal shows, and re-appears cleanly on close (no frozen invisible backdrop on iOS). | `[ ] PASS  [ ] FAIL` | |
| `DEV-OS-02` | iOS & Android | **Ultra-Short & Permission-Denied Mic Safety:** Tap Home mic and stop immediately (`< 0.5s`). Optionally revoke mic permission in OS Settings and tap mic. | `<0.5s` displays localized short-recording notice without crashing; permission denied shows error prompt cleanly instead of fake 0s Listening state. | `[ ] PASS  [ ] FAIL` | |
| `DEV-OS-03` | iOS & Android | **Diagnostics Copy Privacy Check:** After running `DEV-E2E-03`/`04`, open Settings -> tap Refresh Diagnostics -> tap Copy Diagnostics -> paste into temporary Notes app. *(Delete note afterward.)* | Report starts with `[os=... app=1.0.0]`, contains `turn=turn_...`, `genCalls=...`, `discovery=...`, allowlisted codes only; **ZERO API keys, spoken sentences, translations, or `file://` URIs**. | `[ ] PASS  [ ] FAIL` | |
| `DEV-OS-04` | **iOS & Android** *(separate picker UI)* | **Backup Export (Safe Share Sheet Check):** Open Quests -> tap Analytics/Backup button -> tap Export Backup -> inspect preview or share target, **then cancel or save disposable JSON** (verify no `AIza...` in JSON). *Do NOT test Restore over real personal data — use disposable emulator/profile if testing Restore.* | **Android:** Android Sharesheet/Files saves `.json`; **iOS:** UIActivityViewController opens `.json`; backup file excludes API keys/caches. | `[ ] PASS  [ ] FAIL` | |
| `DEV-OS-05` | **iOS & Android** *(optional if notifications enabled)* | **Notification Permission & Foreground/Bg Tap:** Enable notifications in Settings, trigger or observe scheduled notification. | Prompt does not crash; tapping notification routes to intended tab (`Home` or `Quests`). | `[ ] PASS  [ ] FAIL` | |
