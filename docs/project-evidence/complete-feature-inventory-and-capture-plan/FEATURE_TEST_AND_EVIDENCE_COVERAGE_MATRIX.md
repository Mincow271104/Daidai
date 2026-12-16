# DaiDai 2.0 — Feature Test, CI & Evidence Coverage Matrix

- **Audited Code Baseline:** `fix/ai-chat-reasoning-output-regression` @ [`fbc30f3bae85e19a590c702c534aa58d9c3050a7`](https://github.com/Mincow271104/Daidai/commit/fbc30f3bae85e19a590c702c534aa58d9c3050a7)
- **GitHub Ubuntu CI Run:** [`49696281963`](https://github.com/Mincow271104/Daidai/actions/runs/49696281963) (`completed / success`, `1m27s` — **`156 / 156`** unique automated assertions: `145` JS/Node across 16 suites + `7` Python GPU Auth + `4` Python GPU Concurrency)
- **Unsigned iOS IPA Build:** [`49696529889`](https://github.com/Mincow271104/Daidai/actions/runs/49696529889) (`completed / success`, `7m52s` — `daidai-ipa` `16953318299`, `daidai.ipa` SHA-256 `544D9A360E644B887E6F07EAAF142C0209BA71A9630D3CDF5CCF77D8CF7E5C59`)

---

## 1. Coverage Summary (`L2 Denominator = 42`)

| Coverage Dimension | Count | Percentage (`of 42`) | Honest Scope Qualification |
|---|---|---|---|
| **Automated / Mocked / `node:sqlite` Tests (`npm test`)** | **`40`** | **`95.2%`** | Mocked Gemini fetch, fake clocks, and `node:sqlite`; does NOT prove live 4G or native iOS UI |
| **Unmapped to Automated Tests (`Source Audit Only`)** | **`2`** | **`4.8%`** | `SYS-01` (`expo-speech` TTS) and `SYS-02` (`OfflineNotice` network banner UI) |
| **Workstation Broadband Live Probes (`0bf3b16` / `bbe9109`)** | **`4`** | **`9.5%`** | `SET-01` (`132 ms`), `FIELD-01` (`2,170–2,877 ms`), `CHAT-01` (`4,018 ms`), `VOCAB-05` (`1,154 ms`) — wired broadband, pre-`fbc30f3` |
| **Physical-Device Verification on `fbc30f3`** | **`0`** | **`0.0%`** | **ALL `42` remain `PENDING PO DEVICE QA`** (`PO-RSN-01..08`, `PO-AI-FIX-01..13`) |
| **Genuine `.png` Screenshots Currently in Repo (`fbc30f3`)** | **`0`** | **`0.0%`** | Pending PO captures per [COURSE_SCREENSHOT_AND_VIDEO_CAPTURE_PLAN.md](./COURSE_SCREENSHOT_AND_VIDEO_CAPTURE_PLAN.md) |
| **Planned Minimum Viable Set (`Tier A`, `9` shots)** | **`25`** | **`59.5%`** | Covers all 6 tabs, BYOK/privacy, Reasoning fix, CI & agent disclosure |
| **Planned Comprehensive Set (`Tier A+B+C`, `20` shots)** | **`39`** | **`92.9%`** | `35` `DIRECTLY PROVEN` + `4` `INDIRECTLY SUPPORTED`; `2` `VIDEO ONLY` (`CHAT-03`, `CHAT-04`), `1` `NO CAPTURE REQUIRED` (`SYS-03`) |

---

## 2. Per-L2 Feature Evidence Mapping (`42 / 42`)

| Feature ID | Automated Suite(s) & Test Type | CI `49696281963` | Live Probe Evidence | Physical Device (`fbc30f3`) | Planned Shot / Video | Outstanding Evidence Needed |
|---|---|---|---|---|---|---|
| `HOME-01` | `P4`, `CloudAudio`, `REC-01..18` (Mocked) | `PASS` | `NOT RUN` | `NOT RUN` | `SHOT-A01`, `SHOT-B06`, Video | Device voice test + `SHOT-A01` |
| `HOME-02` | `T-REL-09`, `B3` (Mocked) | `PASS` | `NOT RUN` | `NOT RUN` | `SHOT-A01` | Device paste test + `SHOT-A01` |
| `HOME-03` | `P3`, `B3H` (`node:sqlite`) | `PASS` | N/A (Local) | `NOT RUN` | `SHOT-A01` | Device save test + `SHOT-A01` |
| `HOME-04` | `UX-P1` (Static/Theme) | `PASS` | N/A (Local) | `NOT RUN` | `SHOT-A01`, `SHOT-B07` | Device render + `SHOT-A01` |
| `CONV-01` | `P4`, `SIT-04`, `CloudAudio` (Mocked) | `PASS` | `NOT RUN` | `NOT RUN` | `SHOT-A02` | Device 2-party test + `SHOT-A02` |
| `CONV-02` | `P4`, `SIT-04`, `B3` (Mocked) | `PASS` | `NOT RUN` | `NOT RUN` | `SHOT-A02` | Device Pass 2 enrichment + `SHOT-A02` |
| `CONV-03` | `UX-P1` (Partial source quirk noted) | `PASS` | N/A | `NOT RUN` | `SHOT-B05` | Optional `SHOT-B05` |
| `CONV-04` | `SIT-04`, `P4`, `CloudAudio` (Mocked/`node:sqlite`) | `PASS` | N/A (Local) | `NOT RUN` | `SHOT-A02`, Video | Video session switch |
| `CONV-05` | `P3`, `SIT-04`, `T-REL-09` (`node:sqlite`/Mocked) | `PASS` | `NOT RUN` | `NOT RUN` | `SHOT-A02` | Device save turn + `SHOT-A02` |
| `CONV-06` | `P5` (`feedbackRelevance`), `SIT-04` (`node:sqlite`) | `PASS` | `NOT RUN` | `NOT RUN` | `SHOT-C01` | Optional `SHOT-C01` |
| `CHAT-01` | `B3`, `R-16`, `T-REL-09` (Mocked) | `PASS` | Workstation `4,018 ms` (`bbe9109`) | `NOT RUN` | `SHOT-A03` (or Flash alt) | `PO-RSN-07` |
| `CHAT-02` | `R-01..15` (`fbc30f3`), `T-REL-09`, `B3` (Mocked/Fake-clock) | `PASS` | `LIVE PROBE NOT RUN (fbc30f3)` | `NOT RUN` | **`SHOT-A03`** | **`PO-RSN-01..06` + `SHOT-A03`** |
| `CHAT-03` | `REC-01..18` (Recorder unit) | `PASS` | `NOT RUN` | `NOT RUN` | **Video Only** | Demo video mic clip |
| `CHAT-04` | `T-REL-09`, `R-09`, `R-10` (Mocked) | `PASS` | N/A | `NOT RUN` | **Video Only** | `PO-RSN-06` + Video cancel/switch |
| `CHAT-05` | `P5` (`feedbackRelevance`, `node:sqlite`) | `PASS` | N/A (Local) | `NOT RUN` | `SHOT-A03` | `SHOT-A03` thumbs buttons |
| `VOCAB-01` | `P3`, `B2` (`node:sqlite`/Mocked) | `PASS` | N/A (Local) | `NOT RUN` | `SHOT-A04` | `SHOT-A04` |
| `VOCAB-02` | `P3`, `B2` (`node:sqlite`) | `PASS` | N/A (Local) | `NOT RUN` | `SHOT-A04` | `SHOT-A04` |
| `VOCAB-03` | `P3` (`node:sqlite`) | `PASS` | N/A (Local) | `NOT RUN` | `SHOT-C01` | Optional `SHOT-C01` |
| `VOCAB-04` | `P3`, `SIT-03` (`node:sqlite`) | `PASS` | N/A (Local) | `NOT RUN` | `SHOT-A04` | `SHOT-A04` |
| `VOCAB-05` | `B3H`, `T-REL-09`, `SIT-06B` (Mocked/`node:sqlite`) | `PASS` | Workstation `1,154 ms` (`bbe9109`) | `NOT RUN` | `SHOT-B01`, Video | `PO-AI-FIX-07` + `SHOT-B01` |
| `VOCAB-06` | `P5`, `REC-01..18`, `SIT-03` (`node:sqlite`/Mocked) | `PASS` | `NOT RUN` | `NOT RUN` | `SHOT-B02` | `SHOT-B02` |
| `QUEST-01` | `P3`, `B3H`, `SIT-03` (`node:sqlite`) | `PASS` | N/A (Offline) | `NOT RUN` | `SHOT-A05`, `SHOT-C03` | `PO-AI-FIX-12` + `SHOT-A05` |
| `QUEST-02` | `P3`, `SIT-06B` (`node:sqlite`) | `PASS` | N/A (Offline) | `NOT RUN` | `SHOT-A05` | `SHOT-A05` |
| `QUEST-03` | `P4`, `T-REL-09` (Mocked) | `PASS` | `NOT RUN` | `NOT RUN` | `SHOT-B03` | `PO-AI-FIX-09` + `SHOT-B03` |
| `QUEST-04` | `P4`, `T-REL-09` (Mocked) | `PASS` | `NOT RUN` | `NOT RUN` | `SHOT-B03` | `PO-AI-FIX-09` + `SHOT-B03` |
| `FIELD-01` | `T-REL-01..06`, `P3`, `AI-LOC-08` (Mocked) | `PASS` | Workstation `2,170–2,877 ms` (`bbe9109`) | `NOT RUN` | `SHOT-A06` | `PO-RSN-08` + `PO-AI-FIX-02..05` + `SHOT-A06` |
| `FIELD-02` | `P1`, `SIT-01` (`node:sqlite`/Mocked) | `PASS` | N/A (Local) | `NOT RUN` | `SHOT-A06`, `SHOT-C02` | `SHOT-A06` |
| `FIELD-03` | `P1` (`node:sqlite`) | `PASS` | N/A (Local) | `NOT RUN` | `SHOT-C02` | Optional `SHOT-C02` |
| `FIELD-04` | `P3`, `T-REL-05` (`node:sqlite`) | `PASS` | N/A (Local) | `NOT RUN` | `SHOT-A06` | `PO-AI-FIX-05` + `SHOT-A06` |
| `SET-01` | `P2`, `SIT-02` (Mocked SecureStore) | `PASS` | Workstation `132 ms` (`0bf3b16`) | `NOT RUN` | `SHOT-A07` | `SHOT-A07` (masked key!) |
| `SET-02` | `P2`, `SIT-02` (Mocked) | `PASS` | N/A (Local) | `NOT RUN` | `SHOT-A07` | `SHOT-A07` |
| `SET-03` | `B1`, `B2`, `B2H`, `LOC-01..10` (Mocked) | `PASS` | N/A (Local) | `NOT RUN` | `SHOT-A07`, `SHOT-B07` | `PO-AI-FIX-12` + `SHOT-B07` |
| `SET-04` | `P1`, `B2H`, `SIT-01` (Mocked) | `PASS` | N/A (Local) | `NOT RUN` | `SHOT-A07` | `SHOT-A07` |
| `SET-05` | `CloudAudio` (`CORR-04`, Mocked) | `PASS` | N/A (Local) | `NOT RUN` | `SHOT-B06`, `SHOT-A07` | `SHOT-B06` |
| `SET-06` | `CloudAudio` (`CORR-03`, Mocked) | `PASS` | `NOT RUN` (Experimental OFF) | `NOT RUN` | `SHOT-A07` | Show switch OFF in `SHOT-A07` |
| `SET-07` | `CloudAudio` (`CORR-01`), `T-REL-10` (Unit) | `PASS` | N/A (Local) | `NOT RUN` | `SHOT-C04` | `PO-AI-FIX-13` + `SHOT-C04` |
| `ANLYT-01` | `P5`, `SIT-03` (`node:sqlite`) | `PASS` | N/A (Offline) | `NOT RUN` | `SHOT-B04` | `SHOT-B04` |
| `ANLYT-02` | `P5`, `SIT-03` (`node:sqlite`) | `PASS` | N/A (Offline) | `NOT RUN` | `SHOT-B04` | `SHOT-B04` |
| `ANLYT-03` | `P5`, `SIT-05..08`, `B1` (`node:sqlite`/Mocked) | `PASS` | N/A (Local OS) | `NOT RUN` | `SHOT-B04` | `SHOT-B04` |
| `SYS-01` | **None** *(Source audit only)* | N/A | N/A (Native TTS) | `NOT RUN` | `SHOT-A01`, Video | Audible TTS in YouTube video |
| `SYS-02` | `T-REL-06` (`ensureOnline` only; banner source audit) | Partial | N/A (Native Net) | `NOT RUN` | `SHOT-C03` | Optional `SHOT-C03` |
| `SYS-03` | `P1`, `SIT-01`, `B1` (Mocked) | `PASS` | N/A (Native OS) | `NOT RUN` | *(No capture required)* | Video notification tap optional |
