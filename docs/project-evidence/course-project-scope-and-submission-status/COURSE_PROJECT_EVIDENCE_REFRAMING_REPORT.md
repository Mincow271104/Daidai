# DaiDai 2.0 — Course Project Evidence Reframing Report

## A. Scope Correction
The project evidence archive has been reframed to accurately describe **DaiDai 2.0 as an academic course project / prototype** developed for course demonstration and submission—not a launched commercial product or public service. Future public-distribution questions (such as Google Gemini API Terms eligibility) are separated into their own deferred section and are no longer presented as automatic blockers to academic course submission.

## B. Git Provenance
- **Code Branch (unchanged):** `fix/cloud-audio-benchmark-and-privacy-corrections` @ `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994` (parent: `fc118002a950f1c4a9602b97508eb7c4e6f06a33`)
- **Verified Code CI:** GitHub Actions Run [`49110636834`](https://github.com/Mincow271104/Daidai/actions/runs/49110636834) (`completed / success`, `1m16s`, verified on `0bf3b16`)
- **New Evidence Branch:** `docs/course-project-evidence-reframing` (branched from `docs/cloud-audio-benchmark-and-privacy-corrections` @ `823625b7e674389892b6ed8b6035bb6be5f889fb`)
- **Protected Branches:** No merges or pushes to `main`, `master`, or `develop`; `FINAL_PROJECT_PROPOSAL.md` untouched; zero application code files modified.

## C. Documents Created & Updated
- **Created:** [COURSE_PROJECT_SCOPE_AND_SUBMISSION_STATUS.md](./COURSE_PROJECT_SCOPE_AND_SUBMISSION_STATUS.md) (authoritative 3-axis source of truth + course submission checklist + separated future-release section).
- **Created:** [COURSE_PROJECT_EVIDENCE_REFRAMING_REPORT.md](./COURSE_PROJECT_EVIDENCE_REFRAMING_REPORT.md) (this summary report).
- **Archived Prompt:** [DaiDai_2.0_Course_Project_Evidence_Reframing_Prompt.md](../prompts/DaiDai_2.0_Course_Project_Evidence_Reframing_Prompt.md).
- **Updated (11 detailed docs in `cloud-audio-benchmark-and-privacy-corrections/`):** Reframed implementation report, security review, benchmark validation/metrics (`No live audio quality result is available yet`), benchmark runbook (30-sample threshold qualified as proposed internal live gate), deadline review, disclosure review, Gemini terms (`Preliminary Future Public-Distribution Considerations — Not a Course Submission Gate`), Device QA record, 3-axis Issue Register, AI contribution disclosure, and Changelog.
- **Updated Navigation:** [README.md](../README.md), [Project_Evidence_Index.md](../final-submission/Project_Evidence_Index.md), and [ENGLISH_PRESENTATION_EVIDENCE_PLAN.md](../final-submission/ENGLISH_PRESENTATION_EVIDENCE_PLAN.md).

## D. Status Reclassification
- **Academic Course Submission:** `IMPLEMENTED` / `AUTOMATED TESTS PASS` / `PENDING SUBMISSION ASSET` *(final PDF, <= 3-min YouTube video, and genuine screenshots remain pending)*
- **Automated Technical Verification:** `PASS — AUTOMATED / MOCKED` on `0bf3b16` (CI `49110636834`)
- **Live Model-Quality Validation:** `NOT RUN` *(no live Gemini audio benchmark or human rubric review completed)*
- **Latest-Commit Native Builds / Device QA:** `NOT RUN` on `0bf3b16` *(prior builds on `bed1028` are historical only)*
- **Future Public-Distribution Considerations:** `OPEN QUESTION — REQUIRES FURTHER REVIEW BEFORE PUBLIC DISTRIBUTION` *(deferred; not a course submission blocker)*

## E. Evidence Gaps
- English Project Presentation PDF (due Dec 21, 2026 before 23:59 Taipei)
- <= 3-minute YouTube intro video link (placed on PDF first page)
- Genuine running-app screenshots (Home, Conversation, Disclosure modal, Diagnostics/Settings, FSRS/Vocab)
- Live Gemini audio benchmark & human rubric scores (`NOT RUN`)
- Latest-commit (`0bf3b16`) native iOS/Android builds & physical-device QA (`NOT RUN`)

## F. Product Owner Actions
1. **Must Do for Course Submission:** Capture genuine app screenshots, record <= 3-min YouTube walkthrough, assemble English PDF before Dec 21, 2026 23:59 Taipei, verify GitHub repo access permissions and course AI-use policy alignment.
2. **Recommended Optional Technical Validation:** Build `0bf3b16` for iOS/Android, run `QA-CORR-01..04`, and optionally collect consented human audio samples + local `GEMINI_API_KEY` for `--live` benchmark + rubric scoring.
3. **Deferred Future Public-Release Review:** Obtain authoritative Google/legal clarification on Gemini API Terms before any public or commercial distribution.

## G. Verification
- Zero application code files modified (`git diff --name-only` restricted to `docs/project-evidence/`).
- `git diff --check`: `PASS`
- Markdown relative links & keyword audit (`BLOCKED`, `release`, `production`, `legal`, `compliant`, `ready`, `required`, `30 samples`): verified scoped cleanly.
- Pushed exclusively to `docs/course-project-evidence-reframing`.
