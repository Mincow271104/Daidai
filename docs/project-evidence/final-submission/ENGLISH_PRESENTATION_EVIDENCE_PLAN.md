# DaiDai 2.0 — Course Submission Requirements & Evidence Record

- **Submission Deliverable:** One **Project Presentation PDF** (submitted in **English**)
- **Submission Deadline:** **December 21, 2026, before 23:59 (Asia/Taipei, UTC+08:00)**
- **Verified Latest Code Baseline:** `fix/bilingual-core-functionality-audit` @ [`1146cb55385041373277d32823476b795d1b813c`](https://github.com/Mincow271104/Daidai/commit/1146cb55385041373277d32823476b795d1b813c) *(over `d27d47a`)* — Ubuntu CI [`49091046315`](https://github.com/Mincow271104/Daidai/actions/runs/49091046315) (`completed / success`)
- **Repository:** `https://github.com/Mincow271104/Daidai`
- **Purpose:** Archival record of the university's course submission requirements mapped to verified repository evidence and pending real-device/live captures. This document does not pre-design or prescribe presentation slides.

---

## 1. Course Submission Requirements & Evidence Mapping

| Requirement | Rubric Weight / Rule | Current Repository Evidence Status | Outstanding Item for Eventual Submission |
|---|---|---|---|
| **First Page: YouTube Project Introduction / Demo Link (`<= 3 min`)** | Mandatory (`-1.0` pt deduction if missing) | `PENDING — TO BE PROVIDED AFTER RECORDING` | Record `<= 3 min` YouTube walkthrough, set Unlisted/Public access, verify link permissions, and place on the first page |
| **Implementation / Colab / Demo Link & Access Permissions** | Mandatory (all access-controlled links must be open to evaluator) | Mobile React Native / Expo app (not Colab) — public GitHub repo & pinned commits exist | Provide public GitHub URL (`https://github.com/Mincow271104/Daidai`); do not invent a Colab link |
| **Project Objective & Model(s) Used** | Required content | Objective & architecture documented in [FINAL_PROJECT_PROPOSAL_PUBLIC.md](./FINAL_PROJECT_PROPOSAL_PUBLIC.md) & [DaiDai_2.0_Final_Blueprint.md](../architecture/DaiDai_2.0_Final_Blueprint.md); verified models listed in Section 2 below | Reference verified models and problem framing accurately without outdated model names |
| **Project Process, Prompts/Guidance & Final Results (Text + Screenshots)** | Required content | Automated prompt/output evidence & design logs exist in [B3_AI_WORKFLOW_TRACEABILITY_MATRIX.md](../bilingual-audit/B3_AI_WORKFLOW_TRACEABILITY_MATRIX.md) & [AUDIT_EXECUTION_LOG.md](../bilingual-audit/AUDIT_EXECUTION_LOG.md); genuine B3/B3H UI captures **`PENDING (B4)`** | Capture real app screenshots showing actual prompts/inputs and rendered UI results |
| **AI Assistance Disclosure & Genuine Prompts/Results** | Mandatory | Prompts archived in `docs/project-evidence/prompts/`; PO decisions archived in `docs/project-evidence/decisions/` | Disclose what AI assisted with, what the student understood/decided, and include genuine prompt/result screenshots |
| **Project Completeness** | **35% (3.5 pts)** | Automated code, CI (`49082709519`), B4 regression, unsigned iOS IPA (`49085359618` + `InfoPlist.strings`), and Android `preview` APK (`fd8a548e-98c3-4c33-b3b3-239095f2e6c3`) verified on `d27d47a`; PO physical-device QA **`PENDING`** | Complete PO device walkthrough on built APK/IPA (`B4_PRODUCT_OWNER_DEVICE_QA_CHECKLIST.md`) |
| **Creativity & Practicality / Usefulness** | **35% (3.5 pts)** | Context-aware Taiwanese Mandarin (`zh-TW` Traditional + Pinyin + code-switching + FSRS + Bilingual `vi`/`en`) documented | Document target Taiwan communication needs and implemented features strictly backed by code |
| **Project Reflection & Demo** | **30% (3.0 pts)** | Engineering trade-offs & review corrections documented in [B3_FINAL_HARDENING_DESIGN_RATIONALE.md](../bilingual-audit/B3_FINAL_HARDENING_DESIGN_RATIONALE.md) & [Gemini_Free_Tier_Model_Audit_Report.md](../testing/Gemini_Free_Tier_Model_Audit_Report.md) | Combine verified limitations/trade-offs with real demo walkthrough |

---

## 2. Verified Implementation Inventory & Evidence Boundaries

| Component / Capability | Actual Status as of Commit `d27d47a` | Exact Verification Reference |
|---|---|---|
| **Mobile UI, Navigation & Bilingual State (`vi` / `en` -> `zh-TW`)** | **Implemented & Automated-Verified** | `App.tsx`, 6 tabs/screens, 16 components; Option D locale hydration; `B1` (`7/7`), `B2` (`9/9`), `B2H` (`5/5`) |
| **Gemini Generative Workflows (BYOK `x-goog-api-key`)** | **Implemented & Mocked-CI-Verified** *(live Gemini integration pending B4)* | Candidate/default pool in `GEMINI_FREE_TIER_MODEL_CATALOG` (`src/services/api.ts:315`, verified `2026-12-10`): `gemini-3.5-flash-lite`, `gemini-flash-lite-latest`, `gemini-3.6-flash`, `gemini-4-hydrogen`, `gemini-3.5-flash`, `gemini-3.1-flash-lite`, `gemini-3.8-flash`, `gemini-3.7-flash`, `gemini-flash-latest` (filtered via `selectAuthoritativeModelPool`). Recorded `2026-12-10` smoke-test outcomes: **HTTP 200** (`gemini-3.5-flash-lite`, `gemini-flash-lite-latest`, `gemini-3.6-flash`, `gemini-4-hydrogen`, `gemini-3.5-flash`, `gemini-3.8-flash`) vs. **HTTP 503** (`gemini-3.1-flash-lite`, `gemini-3.7-flash`, `gemini-flash-latest`). 17 `callGemini` sites + `aiPrompts.ts`; `B3` (`8/8`) + `B3H` (`5/5`) mocked |
| **Local-First SQLite (`user_version = 3`), FSRS & SHA-256 Backup** | **Implemented & Automated-Verified** *(with `node:sqlite` + v3 schema)* | `migrations.ts`, `repository.ts`, `fsrs.ts` (`ts-fsrs`), `backupService.ts`; Packages 3 & 5 + `SIT-01..08` + `B3H` |
| **Speech Pipeline (`Expo Speech`, `recorderController`, Optional FastAPI + Faster-Whisper)** | **Implemented, Refactored & CI-Verified (`1146cb5`)** *(device audio benchmark pending PO QA)* | `recorderController.ts`, `useRecorder.ts`, all 5 UI mic consumers, `api.ts`, `gpu_server.py`; `REC-01..18` (`18/18`), `test_gpu_auth.py` (`7/7`), `test_gpu_server_concurrency.py` (`4/4`) |
| **B3 Final Hardening (`H1` Legacy Word Context & `H2` Unaccented VI Quiz Filter)** | **Implemented & Independently Code-Review Accepted (`d27d47a`)** | `offlineQuiz.ts`, `api.ts`, `wordContextUi.ts`, `WordContextModal.tsx`; `H1-01..H1-03` & `H2-01..H2-02` (`5/5`); CI [`49082709519`](https://github.com/Mincow271104/Daidai/actions/runs/49082709519) |
| **Consolidated Bilingual & Core Functionality Fixes (`1146cb5`)** | **Implemented & CI-Verified (`PO Physical-Device QA Pending`)** | `REC-01..18`, `LOC-01..10`, `AI-LOC-01..08` (`36/36`), all `14` `npm test` suites, Ubuntu CI [`49091046315`](https://github.com/Mincow271104/Daidai/actions/runs/49091046315); see [BILINGUAL_FULL_AUDIT_REPORT.md](../bilingual-audit/BILINGUAL_FULL_AUDIT_REPORT.md) & [AUDIO_RECORDING_ROOT_CAUSE_REPORT.md](../bilingual-audit/AUDIO_RECORDING_ROOT_CAUSE_REPORT.md) |
| **Native IPA / Android APK Builds & `InfoPlist.strings` (`1146cb5`)** | **Built & Bundle-Verified (`PO Physical-Device QA Pending`)** | iOS unsigned IPA Run [`49091076038`](https://github.com/Mincow271104/Daidai/actions/runs/49091076038) (`en.lproj` & `vi.lproj/InfoPlist.strings` unpacked & verified); Android `preview` APK [`492e826b-f9bc-4dd7-b40f-23ff352a2be6`](https://expo.dev/accounts/mincow/projects/daidai-app/builds/492e826b-f9bc-4dd7-b40f-23ff352a2be6) (`FINISHED`, `94,600,024` bytes); physical-device QA pending in [PRODUCT_OWNER_DEVICE_QA.md](../bilingual-audit/PRODUCT_OWNER_DEVICE_QA.md) |
| **Live Gemini Evaluation (`run-ai-eval.ts --live`)** | **Dry-Run `9/9` PASS; Live `BLOCKED` (No Key in Env)** | Dry-run passed (`fixtureSha256: 52576683...`); live mode requires `GEMINI_API_KEY` or PO on-device BYOK walkthrough ([B4_BILINGUAL_REGRESSION_AND_NATIVE_VALIDATION_REPORT.md](../bilingual-audit/B4_BILINGUAL_REGRESSION_AND_NATIVE_VALIDATION_REPORT.md)) |
| **Cloudflare Worker Proxy & `vocabulary.meaning_en` Schema v4** | **Dormant Prototype / Deferred Future Work** | `cloudflare-worker/` unused in BYOK mode; schema stays `user_version = 3` (`vocabulary.vi` preserved) |

---

## 3. Pending Real-Device & Live Evidence Tracker

- **Automated & Native Build Evidence Already Captured:** [Project_Evidence_Index.md](./Project_Evidence_Index.md), [B3_TEST_REPORT.md](../bilingual-audit/B3_TEST_REPORT.md), [B3_FINAL_HARDENING_TEST_REPORT.md](../bilingual-audit/B3_FINAL_HARDENING_TEST_REPORT.md), [B4_BILINGUAL_REGRESSION_AND_NATIVE_VALIDATION_REPORT.md](../bilingual-audit/B4_BILINGUAL_REGRESSION_AND_NATIVE_VALIDATION_REPORT.md).
- **Genuine Screenshots & Video Pending PO Device Action:** See [B3_DEMO_AND_EVIDENCE_CHECKLIST.md](../bilingual-audit/B3_DEMO_AND_EVIDENCE_CHECKLIST.md), [B3_FINAL_HARDENING_DEMO_AND_EVIDENCE_CHECKLIST.md](../bilingual-audit/B3_FINAL_HARDENING_DEMO_AND_EVIDENCE_CHECKLIST.md), and [B4_PRODUCT_OWNER_DEVICE_QA_CHECKLIST.md](../bilingual-audit/B4_PRODUCT_OWNER_DEVICE_QA_CHECKLIST.md). Never create mock screenshots, synthetic device frames, or fabricated AI outputs.
