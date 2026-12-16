# DaiDai 2.0 — Course Project Scope & Submission Status (Source of Truth)

> **Executive Framing:** DaiDai 2.0 is an **academic course project / prototype** being developed for course demonstration, evaluation, and submission. Based on the Product Owner's clarification, it has **not been publicly released** and is **not currently being prepared for public or commercial distribution**.  
> **Core implementation and automated verification evidence are available; final submission readiness remains subject to the course deliverable checklist and any missing demonstration assets.**

- **Fresh Functional Test Pass (`2026-12-15`):** [COURSE_SUBMISSION_READINESS_REPORT.md](../course-submission-functional-test-pass/COURSE_SUBMISSION_READINESS_REPORT.md) (`133/133` fresh automated checks on `0bf3b16`; App Technical Status `READY WITH DISCLOSED LIMITATIONS`; Demo & Submission Package `NOT READY — ACTION REQUIRED` pending PO captures/video/PDF)
- **Repository:** `https://github.com/Mincow271104/Daidai`
- **Verified Latest Code Branch & Commit SHA:** `fix/cloud-audio-benchmark-and-privacy-corrections` @ `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994`
- **Verified Ubuntu CI Run (`0bf3b16`):** [`49110636834`](https://github.com/Mincow271104/Daidai/actions/runs/49110636834) (`completed / success`, `1m16s`, verified 2026-12-13)
- **Course Submission Deadline:** December 21, 2026, before 23:59 (Asia/Taipei, UTC+08:00), per `ENGLISH_PRESENTATION_EVIDENCE_PLAN.md`

---

## 1. Three-Axis Status Overview

| Axis | Status | Summary |
|---|---|---|
| **A. Academic Course Project Status** | `IMPLEMENTED` / `AUTOMATED TESTS PASS` / `EVIDENCE AVAILABLE` / `PENDING SUBMISSION ASSET` | Core application, Cloud-Only Audio pipeline (`audio_one_call_enabled = '0'`), allowlisted diagnostics, benchmark runner, and versioned disclosure UI are implemented and CI-verified. Final PDF, <= 3-min intro video, and genuine UI screenshots remain `PENDING` Product Owner capture/assembly. |
| **B. Technical Validation Status** | `PASS — AUTOMATED / MOCKED` *(live API & latest-commit native/device QA: `NOT RUN`)* | `npm test` (incl. `10/10` Cloud Audio hardening/corrections, Packages 2–5, Stage E, Recorder, Localization), Python GPU auth (`7/7`) & concurrency (`4/4`), `tsc --noEmit`, `expo-doctor` (`21/21`), and CI `49110636834` pass. Live Gemini audio run, human corpus evaluation, and native builds/device QA on `0bf3b16` are `NOT RUN`. |
| **C. Future Public-Release Readiness** | `OPEN QUESTION` *(deferred; not a course submission gate)* | Google Gemini API Terms questions (age >= 18, "professional or business purposes, not for consumer use", EEA/UK/Switzerland Paid Services requirement, Unpaid data handling, BYOK billing opacity) require authoritative review before any future public or commercial distribution. |

---

## 2. Project Identity & Scope (§6.1)

- DaiDai 2.0 is an **academic course prototype** (React Native / Expo SDK 57 + TypeScript + SQLite + FSRS + BYOK Gemini Cloud AI) helping learners practice Taiwanese Mandarin (`zh-TW` Traditional Chinese, Pinyin, code-switching, Vietnamese/English glosses).
- It is developed strictly for **course demonstration, academic evaluation, and project submission**.
- It has **not been publicly released**, and public/commercial distribution is **not the current objective**. No active public users, commercial customers, revenue, or production SLA commitments exist.

---

## 3. What Has Been Implemented (§6.2)

1. **`CORR-01` — Strict Allowlisted Diagnostics & Log Sanitization:** `sanitizeErrorForLog()` and `appendDiagnostic()` in `src/services/diagnostics.ts` enforce strict allowlists (`ALLOWLISTED_ERROR_CODES`, `ALLOWLISTED_ERROR_NAMES`, numeric `HTTP_NNN`, `SAFE_MODEL_ID_RE`, `SAFE_TURN_ID_RE`, `ALLOWLISTED_GUARDRAIL_WARNINGS`), dropping arbitrary `Error.message` strings and nested objects (`UNKNOWN_ERROR`). Console calls in `src/services/api.ts`, `src/screens/AiChatScreen.tsx`, `src/screens/ConversationScreen.tsx`, and `scripts/run-ai-eval.ts` were cleaned. See [SANITIZED_DIAGNOSTICS_SECURITY_REVIEW.md](../cloud-audio-benchmark-and-privacy-corrections/SANITIZED_DIAGNOSTICS_SECURITY_REVIEW.md).
2. **`CORR-02` — Strict Benchmark Schema Contracts & Reference Metrics:** `validateAnalysisResult()` and `validateConversationTranslationContract()` in `src/services/validators.ts` replace the prior permissive `items.length >= 0` fallback. `scripts/benchmark-audio-pipeline.ts` supports `sampleKind`, `referenceTw` (`translationTwCer` character similarity), `referenceVi`/`referenceEn` WER, `null` (`NOT_MEASURED`) when references are absent, `highRiskTags`/`highRiskFacts`, and `eval/HUMAN_REVIEW_RUBRIC_TEMPLATE.md`. See [AUDIO_BENCHMARK_VALIDATION_AND_METRICS.md](../cloud-audio-benchmark-and-privacy-corrections/AUDIO_BENCHMARK_VALIDATION_AND_METRICS.md).
3. **`CORR-03` — A/B Pair Order Semantics & Cache Isolation:** Replaced `executionOrder` with `pairOrder` (`A_then_B` / `B_then_A` / `single`) + `executionPosition` (`1` / `2`), added `--cache-mode production_realistic | controlled_cloud` (`bypassLocalShortcuts` in `src/services/api.ts`), separated request/attempt/response/discovery/cache counters, and preserved `audio_one_call_enabled = '0'` (OFF by default). See [AUDIO_BENCHMARK_PROTOCOL_AND_RUNBOOK.md](../cloud-audio-benchmark-and-privacy-corrections/AUDIO_BENCHMARK_PROTOCOL_AND_RUNBOOK.md).
4. **`CORR-04` — Versioned Cloud Audio Disclosure & Promise Lifecycle:** `CLOUD_AUDIO_DISCLOSURE_VERSION = '2026-12-13.v1'` in `src/database/repository.ts` + `createCloudAudioDisclosureController` (`src/utils/cloudAudioDisclosureController.ts`) & `useCloudAudioDisclosure` (`src/hooks/useCloudAudioDisclosure.ts`) gate all 5 voice entry points with fail-closed reads, concurrent-call deduplication, non-recording Settings review, and unmount promise cleanup. See [CLOUD_AUDIO_DISCLOSURE_VERSIONING_REVIEW.md](../cloud-audio-benchmark-and-privacy-corrections/CLOUD_AUDIO_DISCLOSURE_VERSIONING_REVIEW.md).
5. **`CORR-05` — Deadline & Session-Switch Cancellation:** `assertTurnNotExpiredOrAborted()` in `src/services/api.ts` checks `signal?.aborted` and `deadlineAtMs` before/after key init and audio Base64 prep; `ConversationScreen.tsx` aborts foreground and Pass 2 work on session switch/create/delete. See [END_TO_END_DEADLINE_AND_CANCELLATION_REVIEW.md](../cloud-audio-benchmark-and-privacy-corrections/END_TO_END_DEADLINE_AND_CANCELLATION_REVIEW.md).

*Note: Implementation in source code (`IMPLEMENTED`) is distinct from live network or physical-device validation (`NOT RUN`).*

---

## 4. What Has Been Verified (§6.3)

### Latest Tested Remediation Baseline (`fbc30f3` — `2026-12-16`)
All checks below ran on commit [`fbc30f3bae85e19a590c702c534aa58d9c3050a7`](https://github.com/Mincow271104/Daidai/commit/fbc30f3bae85e19a590c702c534aa58d9c3050a7) (`fix/ai-chat-reasoning-output-regression`, built over `bbe9109`) and passed in GitHub Ubuntu CI Run [`49696281963`](https://github.com/Mincow271104/Daidai/actions/runs/49696281963) (`completed / success`, `1m27s`), followed by unsigned iOS IPA build Run [`49696529889`](https://github.com/Mincow271104/Daidai/actions/runs/49696529889) (`completed / success`, `7m52s`):
- **`npm test` + Python Suites (`156 / 156` unique automated assertions):** `145/145` JS/Node across `16` suites (including `9/9` Stage E `test:sit`, `10/10` `T-REL-01..10`, and `13/13` new `R-01..R-16` Reasoning blocks), `7/7` Python GPU Auth, and `4/4` Python GPU Concurrency (`PASS` local + CI).
- **Static & Security Checks:** `npx tsc --noEmit`, `npx expo-doctor` (`21/21`), `npx expo install --check`, `npx expo config --type public`, `git diff --check`, and secret scan (`0` matches).
- **iOS Unsigned IPA (`49696529889`):** `daidai-ipa` (`16953318299`), extracted `daidai.ipa` `13,828,541` bytes (SHA-256 `544D9A360E644B887E6F07EAAF142C0209BA71A9630D3CDF5CCF77D8CF7E5C59`, unsigned; requires Sideloadly/AltStore signing).
- See [AI_CHAT_REASONING_FIX_IMPLEMENTATION_REPORT.md](../ai-chat-reasoning-regression/AI_CHAT_REASONING_FIX_IMPLEMENTATION_REPORT.md) & [AI_CHAT_REASONING_TEST_PLAN_AND_RESULTS.md](../ai-chat-reasoning-regression/AI_CHAT_REASONING_TEST_PLAN_AND_RESULTS.md).

### Prior Latency Remediation Baseline (`bbe9109` — `2026-12-15`)
All checks below ran on commit [`bbe91095b837626d1a3a1f9a72cda1995efeff8f`](https://github.com/Mincow271104/Daidai/commit/bbe91095b837626d1a3a1f9a72cda1995efeff8f) (`fix/ai-latency-field-suggestions-reliability`) and passed in GitHub Ubuntu CI Run [`49566190039`](https://github.com/Mincow271104/Daidai/actions/runs/49566190039) (`completed / success`, `1m08s`), followed by unsigned iOS IPA build Run [`49566475877`](https://github.com/Mincow271104/Daidai/actions/runs/49566475877) (`completed / success`, `7m49s`):
- **`npm test` + Python Suites (`143 / 143` unique automated assertions):** `132/132` JS/Node across `15` suites (including `9/9` Stage E `test:sit` and `10/10` new `T-REL-01..10` reliability tests), `7/7` Python GPU Auth, and `4/4` Python GPU Concurrency (`PASS` local + CI).
- **Static & Security Checks:** `npx tsc --noEmit`, `npx expo-doctor` (`21/21`), `npx expo install --check`, `npx expo config --type public`, `git diff --check`, and secret scan (`0` matches).
- **iOS Unsigned IPA (`49566475877`):** `daidai-ipa` (`16894612298`), extracted `daidai.ipa` `13,825,833` bytes (SHA-256 `0BB8E9E76B1914F20DF19CA890CBA77331475B532E711B1130229570AD944BFB`, unsigned; requires Sideloadly/AltStore signing).
- See [AI_LATENCY_AND_FIELD_FIX_IMPLEMENTATION_REPORT.md](../ai-latency-field-fixes/AI_LATENCY_AND_FIELD_FIX_IMPLEMENTATION_REPORT.md) & [AI_REMEDIATION_TEST_PLAN_AND_RESULTS.md](../ai-latency-field-fixes/AI_REMEDIATION_TEST_PLAN_AND_RESULTS.md).

### Prior Parent Baseline (`0bf3b16` — `2026-12-13`)
All checks below ran on commit `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994` (verified `2026-12-13` via GitHub Actions Run [`49110636834`](https://github.com/Mincow271104/Daidai/actions/runs/49110636834), `completed / success`, `1m16s`):

- **`git diff --check`:** `PASS` (local automated)
- **`npx tsc --noEmit`:** `PASS` (local + CI)
- **`npm test` (`node tests/run_all_tests.mjs`):** `PASS` (local + CI), including:
  - Cloud-Only Audio & Corrections (`tests/cloud_only_audio_optimization_test.mjs`): `10/10 PASS` *(mocked fetch / fake-clock / adversarial sentinel tests)*
  - Package 3 (`tests/package3_learning_test.mjs`): `7/7 PASS` *(mocked / `node:sqlite`)*
  - Package 4 (`tests/package4_speech_conversation_test.mjs`): `4/4 PASS` *(mocked)*
  - Package 5 (`tests/package5_analytics_backup_eval_test.mjs`): `4/4 PASS` *(mocked / dry-run)*
  - Stage E (`SIT-01..08`), Recorder (`REC-01..18`), Localization (`LOC-01..10`, `AI-LOC-01..08`): `PASS` *(automated / mocked)*
- **Python GPU Auth (`tests/test_gpu_auth.py`):** `7/7 PASS` (local + CI)
- **Python GPU Concurrency (`tests/test_gpu_server_concurrency.py`):** `4/4 PASS` (local + CI)
- **`npx expo-doctor`:** `21/21 PASS` (local + CI)
- **`npx expo install --check` & `npx expo config --type public`:** `PASS` (local + CI)

*Historical note: Earlier iOS IPA (`49096326976`) and Android APK (`5384d5f6-1eff-44ce-ac68-5774d748e3af`) builds belong to parent commit `bed102854868e85db5848960a01b25f7e67d4bc9` and do not verify `0bf3b16`.*

---

## 5. What Has Not Been Verified (§6.4)

| Unverified Item | Technical Validation Status | Course Rubric Relevance |
|---|---|---|
| Live Gemini audio benchmark (`--live`) | `NOT RUN` *(requires local `GEMINI_API_KEY` + audio manifest)* | Optional stronger technical validation unless live API metrics are specifically required by instructor (`NOT VERIFIED` in rubric) |
| >= 30-sample consented human-audio corpus | `NOT RUN` | Optional stronger quality-validation threshold before considering One-Call promotion (`NOT REQUIRED` by known course rubric) |
| Human translation-quality rubric scoring | `NOT RUN` (`NOT_REVIEWED`) | Optional unless live translation quality is presented |
| Native iOS build on latest commit (`fbc30f3`) | **`BUILT / ARTIFACT VERIFIED`** (`49696529889`, unsigned IPA) | Built for PO Sideloadly/AltStore physical-iPhone QA & screenshots *(Android APK build not separately re-run on `fbc30f3`)* |
| Physical-device QA on `fbc30f3` (`PO-RSN-01..08` & `PO-AI-FIX-01..13`) | `PENDING PRODUCT OWNER QA` | Required on real iPhone 4G/LTE & Wi-Fi before course submission video/screenshots |
| Public release / store deployment | `NOT APPLICABLE TO CURRENT COURSE DEMONSTRATION` | Out of scope for academic course prototype |

---

## 6. Course Submission Status Checklist (§6.5)

Based on the previously recorded course requirements in [ENGLISH_PRESENTATION_EVIDENCE_PLAN.md](../final-submission/ENGLISH_PRESENTATION_EVIDENCE_PLAN.md) (official assignment PDF itself is not stored in the repository; any unverified nuance is marked `NOT VERIFIED`):

| Submission Item | Status | Current Evidence / Gap |
|---|---|---|
| English Project Presentation PDF (due Dec 21, 2026 before 23:59 Taipei) | `PENDING` | Not yet created by Product Owner (intentionally excluded from this task) |
| Intro YouTube video link (`<= 3 min`) on PDF first page | `PENDING` | Not yet recorded or uploaded |
| Implementation / demo link & access permissions | `EVIDENCE AVAILABLE` *(access permissions `PENDING` final check)* | Public GitHub repo `https://github.com/Mincow271104/Daidai` (`fix/ai-chat-reasoning-output-regression` @ `fbc30f3`, over `bbe9109` / `0bf3b16`) |
| Project objective & models/services used | `EVIDENCE AVAILABLE` | Documented in `FINAL_PROJECT_PROPOSAL_PUBLIC.md`, `DaiDai_2.0_Final_Blueprint.md`, and `api.ts` |
| Genuine screenshots of implementation & results | `PENDING` | Require genuine captures from running app (no mockups or fabricated images) |
| AI assistance & student contribution disclosure | `EVIDENCE AVAILABLE` *(course AI-policy alignment `NOT VERIFIED`)* | Documented in [AI_ASSISTANCE_AND_STUDENT_CONTRIBUTION.md](../cloud-audio-benchmark-and-privacy-corrections/AI_ASSISTANCE_AND_STUDENT_CONTRIBUTION.md) |
| Colab notebook / link | `NOT REQUIRED` *(conditional)* | DaiDai is a React Native / Expo mobile app, not a Colab notebook; do not invent a Colab link |
| Automated test & CI evidence | `VERIFIED COMPLETE` (`AUTOMATED / MOCKED`) | Latest: CI Run [`49696281963`](https://github.com/Mincow271104/Daidai/actions/runs/49696281963) & iOS IPA [`49696529889`](https://github.com/Mincow271104/Daidai/actions/runs/49696529889) on `fbc30f3` *(prior `bbe9109`: `49566190039`; `0bf3b16`: `49110636834`)* |

---

## 7. Future Public-Release Considerations — Separate from Course Submission (§6.6)

- **This section is NOT a declaration that the current academic prototype is approved for public release, and is NOT a legal opinion.**
- The applicability of Google Gemini API Additional Terms (`https://ai.google.dev/gemini-api/terms`, effective March 23, 2026) to this exact academic demonstration context has **not** been conclusively determined by this repository audit.
- Questions regarding **age restrictions (`>= 18`)**, **"professional or business purposes, not for consumer use"**, **EEA/UK/Switzerland Paid Services mandates**, **Unpaid vs. Paid data handling**, and **BYOK billing opacity** (`geminiTransport.ts` sends `x-goog-api-key` directly to `generativelanguage.googleapis.com` and has no mechanism to verify whether a user's key is backed by active Cloud Billing) are classified as **`OPEN QUESTION — REQUIRES FURTHER REVIEW BEFORE PUBLIC DISTRIBUTION`**.
- The in-app `CloudAudioDisclosureModal` is a transparency control only; it does **not** by itself establish legal compliance or terms eligibility.

---

## 8. Product Owner Next Actions (§6.7)

### 1. Course Submission Actions (Required for Dec 21, 2026 Deliverable)
1. Capture genuine app screenshots (Home, Conversation, Cloud Audio Disclosure modal, Diagnostics/Settings, Vocabulary/FSRS) from a real running build without exposing API keys or private audio.
2. Record and upload the `<= 3 min` YouTube walkthrough video and place the verified link on page 1 of the English Project Presentation PDF.
3. Assemble the English Project Presentation PDF citing accurate commit SHAs (`0bf3b16`), automated CI (`49110636834`), mocked benchmark limitations, and the transparent AI-assistance disclosure; check alignment against your course's official AI-use policy.

### 2. Optional Stronger Technical Validation
1. Build native iOS IPA / Android APK from `0bf3b16` and run `PRODUCT_OWNER_DEVICE_QA.md` (`QA-CORR-01..04`) on physical devices.
2. If evaluating One-Call promotion, collect consented human audio samples (`>= 30` recommended for acceptance-quality live evaluation), run `benchmark-audio-pipeline.ts --live` with a local `GEMINI_API_KEY`, and complete `HUMAN_REVIEW_RUBRIC_TEMPLATE.md`.

### 3. Future Public-Release Review (Deferred Unless Public Launch Is Pursued)
1. Obtain authoritative Google/legal clarification on the 5 questions in `GEMINI_API_TERMS_AND_PRODUCT_ELIGIBILITY_ASSESSMENT.md` before any public or commercial distribution.
