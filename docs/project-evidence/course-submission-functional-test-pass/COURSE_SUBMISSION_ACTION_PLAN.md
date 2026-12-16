# DaiDai 2.0 — Course Submission Action Plan & English PDF Outline

- **Reference Date:** `2026-12-15` (Asia/Taipei)
- **Recorded Submission Deadline:** `2026-12-21 before 23:59 (Asia/Taipei)` *(`RECORDED IN EXISTING PROJECT EVIDENCE` — Product Owner must verify against official course handout)*
- **Latest Verified Code Baseline (Recommended for Demo & Screenshots):** `https://github.com/Mincow271104/Daidai/tree/fix/ai-chat-reasoning-output-regression` (`fbc30f3bae85e19a590c702c534aa58d9c3050a7` — CI [`49696281963`](https://github.com/Mincow271104/Daidai/actions/runs/49696281963) + Unsigned iOS IPA [`49696529889`](https://github.com/Mincow271104/Daidai/actions/runs/49696529889), superseding `bbe9109` and `0bf3b16` for physical-device testing)

---

## 1. Prioritized Work Buckets

### A. `MUST DO FOR SUBMISSION` (Course Deliverable Critical Path)
1. **Verify official course handout & AI-use policy** (`Short`): Confirm exact rubric rules, PDF length/layout, `<= 3 min` YouTube rule, and institution AI-disclosure wording (`PRODUCT OWNER MUST VERIFY`).
2. **Install & test latest verified `fbc30f3` iOS IPA (`49696529889`) on physical iPhone via Sideloadly** (`Medium`): Required so genuine screenshots and demo video reflect `fbc30f3`. Run [`PO-RSN-01..08`](../ai-chat-reasoning-regression/AI_CHAT_REASONING_DEVICE_RETEST_CHECKLIST.md), [`PO-AI-FIX-01..13`](../ai-latency-field-fixes/PRODUCT_OWNER_AI_RETEST_CHECKLIST.md), and `DEV-E2E-01`..`05`.
3. **Capture genuine screenshots `SHOT-01`..`SHOT-08` (+ `SHOT-10` CI screenshot)** (`Short`): Save in `docs/project-evidence/screenshots/Submission/`, verify all API keys are masked.
4. **Record & upload `<= 3 min` YouTube demo video** (`Medium`): Follow `COURSE_DEMO_VIDEO_SCRIPT_AND_SHOTLIST.md`, set Public/Unlisted, test incognito playback.
5. **Assemble English Project Presentation PDF** (`Medium`): Follow Section 3 outline below; place verified YouTube URL on Page 1; verify all GitHub links are publicly accessible (note that `0bf3b16` is on a feature branch, not `master`).
6. **Final review & portal submission before `2026-12-21 23:59 Taipei`** (`Short`): Save submission confirmation receipt.

### B. `RECOMMENDED BEFORE DEMO`
- Run `DEV-OS-01`..`DEV-OS-04` (`Short`) to verify iOS modal transitions, Clipboard diagnostics privacy, and Backup Share Sheet before filming.
- Capture optional `SHOT-09` (Analytics dashboard).

### C. `OPTIONAL TECHNICAL VALIDATION` *(Not Required for Course Submission Unless Handout Mandates)*
- Live Gemini audio A/B corpus benchmark (`>= 30` consented samples + local `GEMINI_API_KEY` + `HUMAN_REVIEW_RUBRIC_TEMPLATE.md`) before ever considering `audio_one_call_enabled = '1'`.

### D. `DEFERRED FUTURE PRODUCT WORK` *(Do Not Attempt Before Dec 21 Submission)*
- Google Gemini API Terms / public-distribution eligibility review (`GEMINI_API_TERMS_AND_PRODUCT_ELIGIBILITY_ASSESSMENT.md`).
- Play Store / App Store production release.
- UX-P2/P3/P4 (`TEST-001`–`TEST-003`), cloud sync, F0 DSP pitch contour.

---

## 2. Schedule (`2026-12-15` to `2026-12-21`, Asia/Taipei)

| Date | Priority | Parallel / Sequence | Task | Definition of Done |
|---|---|---|---|---|
| **Dec 16 (Done by Agent)** | `P0` | Sequential base | AI Chat Reasoning regression verification & fix (`fbc30f3`: `156/156` unique automated + CI `49696281963` + IPA `49696529889`) | Code & 8 Reasoning evidence reports pushed on `docs/ai-chat-reasoning-regression-fix-evidence` |
| **Dec 16** | `P0` | Sequential | Handout check + prepare `0bf3b16` runnable build on iPhone/Android; run `DEV-E2E-01`..`05` | Signed PASS/FAIL on `PRODUCT_OWNER_MANUAL_DEVICE_TEST_CHECKLIST.md` |
| **Dec 17** | `P0` | Can overlap Dec 16 PM | Capture `SHOT-01`..`SHOT-08` & `SHOT-10`; check zero key exposure | Genuine PNGs saved & verified clean |
| **Dec 18** | `P0` | After Dec 16 QA | Film, edit (`<= 2:55`), and upload YouTube walkthrough; test incognito URL | Playable Unlisted/Public YouTube URL ready |
| **Dec 19** | `P0` | After shots/video | Draft 10-page English Project Presentation PDF (outline below) | Complete draft with genuine screenshots & citations |
| **Dec 20** | `P0` | Sequential review | Cross-check PDF against official rubric, clickable GitHub/YouTube links, AI disclosure, & privacy masks | Final candidate PDF approved by PO |
| **Dec 21 (< 23:59)** | `P0` | Final gate | Export final PDF, re-verify YouTube link opens cleanly on Page 1, upload to course portal | Submitted artifact + saved confirmation screenshot *(record only after submission)* |

---

## 3. English Project Presentation PDF Content & Evidence Outline

*(Product Owner constructs the slides/PDF using genuine assets below — zero fabricated Colab links, live metrics, or fake screenshots.)*

| Page / Section | Content & Visuals | Verified Repo Source | Must Qualify Honestly |
|---|---|---|---|
| **1. Cover** | Title (*DaiDai 2.0: Taiwanese Mandarin Learning Companion*), Student/Course metadata, **Page-1 YouTube Link (`<= 3 min`)**, Repo link | `Project_Evidence_Index.md` | Wait until real YouTube link is uploaded |
| **2. Problem & Objective** | Why learners in Taiwan need `zh-TW` Traditional Chinese + Pinyin + code-switching + domain terms (contrast with Mainland Simplified apps) | `FINAL_PROJECT_PROPOSAL_PUBLIC.md` | Keep framed as academic course prototype |
| **3. Architecture & Models Used** | React Native / Expo 57, SQLite v3 + `ts-fsrs`, SecureStore BYOK, Cloud-Only Gemini (`GEMINI_FREE_TIER_MODEL_CATALOG`: 3.5/3.6/3.8 Flash-Lite/Flash/4-Hydrogen), retired dormant Local GPU server (`server/`) | `App.tsx`, `src/services/api.ts`, `migrations.ts` | Specify BYOK client architecture (`audio_one_call_enabled = '0'`) |
| **4. Core User Journeys** | 6-tab walkthrough: Home voice/paste -> Conversation (`Me`/`Partner` 2-step + context) -> AI Chat (`Flash`/`Reasoning`) -> Vocab (`communication`/`domain`) -> Quests (`Offline Quiz` + `FSRS`) -> Field | `FULL_FUNCTIONAL_REGRESSION_TEST_PLAN.md` | Explain Conversation Pass 1 vs optional Pass 2 |
| **5. Engineering Process & Decisions** | BYOK SecureStore + SHA-256 quota ledger, `x-goog-api-key`, Versioned Disclosure (`2026-12-13.v1`), Strict Allowlisted Diagnostics (`UNKNOWN_ERROR`), Shared End-to-End Deadline, Benchmark Harness (`production_realistic` vs `controlled_cloud`) | `CLOUD_AUDIO_CORRECTIONS_IMPLEMENTATION_REPORT.md` | State clearly: transparency modal != legal approval |
| **6. Testing & Verification Results** | Summary of `2026-12-15` fresh run on `0bf3b16`: `122/122` JS/Node across 14 suites, `7/7` Py Auth, `4/4` Py Concurrency, `tsc`, `21/21` `expo-doctor`, Ubuntu CI `49110636834` | `FULL_FUNCTIONAL_REGRESSION_TEST_RESULTS.md` + `SHOT-10` | Explicitly label automated suites as mocked/fake-clock/`node:sqlite` |
| **7. App Screenshots & Demo Evidence** | Genuine captures `SHOT-01`..`SHOT-09` (2–3 clean slides with readable captions) | `docs/project-evidence/screenshots/Submission/` | Only real captures; zero masked-key leaks |
| **8. AI Assistance & Student Contribution** | Transparent division: Student product design/architecture rules/reviews vs AI Agent code, tests & docs generation | `AI_ASSISTANCE_AND_STUDENT_CONTRIBUTION.md` | Verify against course's official AI-use policy |
| **9. Challenges, Limitations & Reflection** | Honest limits: no live 30-sample acoustic benchmark yet (`One-Call` stays OFF); minor unwired UI gaps (`TEST-001`–`TEST-003`); future public distribution requires Google Terms clarity | `COURSE_PROJECT_SCOPE_AND_SUBMISSION_STATUS.md` | Highlight methodological rigor over fake accuracy numbers |
| **10. Repository Access & Links** | Direct URLs to `fix/cloud-audio-benchmark-and-privacy-corrections` (`0bf3b16`), `docs/course-submission-functional-test-pass`, CI `49110636834`, & `COURSE_PROJECT_SCOPE_AND_SUBMISSION_STATUS.md` | Public GitHub repo (`Mincow271104/Daidai`) | Note default branch (`master`) is older; evaluators should inspect linked branches |

---

## 4. Risks Threatening Submission & Final Submission-Day Checklist

- **Top Risks:** (1) Video > 3:00 or Private visibility on YouTube; (2) Unmasked `AIza...` key in a screenshot/video frame; (3) Evaluators opening `master` instead of `fix/cloud-audio-benchmark-and-privacy-corrections` if PDF forgets the exact branch link; (4) Claiming mock CER=0 or old `bed1028` builds as live `0bf3b16` proof.
- **Submission-Day Final Checklist:** `[ ] PDF in English  [ ] YouTube link <=3:00 on Page 1 plays in Incognito  [ ] Exact branch/SHA links work in Incognito  [ ] Zero API keys visible in any image/frame  [ ] AI disclosure included  [ ] Uploaded before Dec 21 23:59 Taipei`
