# DaiDai 2.0 — Project Development Evidence

This directory stores the academic development evidence, architecture blueprint, prompts, implementation reports, testing records, and decision logs for **DaiDai 2.0** (`https://github.com/Mincow271104/Daidai.git`), an **academic course project / prototype** (not a publicly released or commercial product).

> **Recommended Starting Point:** Start with [COURSE_PROJECT_SCOPE_AND_SUBMISSION_STATUS.md](./course-project-scope-and-submission-status/COURSE_PROJECT_SCOPE_AND_SUBMISSION_STATUS.md) for the authoritative 3-axis status (Academic Course Submission, Technical Validation, and Deferred Future Public-Release Considerations).

## Repository Branching Model

- **Application Code Branches:** Feature branches such as `feature/package-1-app-foundation` contain the verified source code for each implementation package.
- **Evidence Branches (`docs/daidai-development-evidence` & `docs/bilingual-readiness-audit`):** Dedicated to documentation, prompts, reports, test logs, and submission traceability across core Packages 1–5 and Bilingual B1–B3 workstreams. They do not modify or replace the application source code.

## Directory Structure

- `architecture/`
  - `DaiDai_2.0_Final_Blueprint.md` — Full archival Round 3 Final Consolidated Architecture Blueprint (`WP-01` through `WP-08`).
  - `WP_to_Package_Mapping.md` — Mapping from the original eight Round 3 Work Packages to the five approved implementation Packages.
- `prompts/` — Exact verbatim package and hardening prompts given to the implementation agent (Packages 1–5 have implementation and verification evidence in `implementation/`, `testing/`, and `final-submission/Project_Evidence_Index.md`; physical-device verification and final acceptance status are tracked per package in `Project_Evidence_Index.md`).
- `implementation/` — Per-package implementation reports linked to exact code commit SHAs.
- `testing/` — Per-package verification and test execution reports.
- `screenshots/` — Real application and AI prompt/result screenshots captured per package (no synthetic placeholders).
- `decisions/` — Key architectural decisions approved by the project owner and advisor.
- `bilingual-audit/` — Bilingual (`vi` + `en`) audit, architecture decisions, implementation/test reports, and hardening records (`B1`, `B2`, `B3`, and `B3 Final Hardening`).
- `cloud-only-audio-optimization/` — Cloud-Only Gemini audio pipeline cutover audit, official Google API/model compatibility matrix, benchmark protocol/results (`BLOCKED` pending live key + human samples), implementation report, PO device QA checklist, issue register, and AI assistance disclosure.
- `cloud-audio-acceptance-hardening/` — Cloud Audio Hardening (`fc11800`): Gemini API Terms/eligibility assessment (`BLOCKED — GOOGLE TERMS / PRODUCT ELIGIBILITY CLARIFICATION REQUIRED`), privacy/diagnostics review, executable A/B benchmark runbook & mocked results, end-to-end deadline design & 10-case fake-clock test report, PO device QA checklist, issue register, and AI assistance disclosure.
- `course-project-scope-and-submission-status/` — Authoritative course-prototype scope, 3-axis status (`COURSE_PROJECT_SCOPE_AND_SUBMISSION_STATUS.md`), submission checklist, and reframing report (`COURSE_PROJECT_EVIDENCE_REFRAMING_REPORT.md`).
- `course-submission-functional-test-pass/` — `2026-12-15` fresh functional regression pass on `0bf3b16` (`133/133` automated/mocked + `tsc` + `expo-doctor`), feature inventory, PO manual device checklist, demo readiness/screenshot shotlist, `<= 3 min` video script, action plan (`Dec 15–21`), and submission readiness report.
- `cloud-audio-benchmark-and-privacy-corrections/` — Cloud Audio Benchmark, Privacy & Evidence Corrections (`0bf3b16`): strict allowlisted diagnostics security review, strict benchmark schema/metrics/cache isolation & human rubric specs, deadline/cancellation review, versioned disclosure review, preliminary future public-distribution considerations (`2026-12-13`), 3-axis issue register, prototype device QA checklist, AI contribution disclosure, and changelog.
- `ai-latency-and-field-suggestions-audit/` — Root-cause investigation on `0bf3b16` of mobile AI latency, `gemini-3.5-flash-lite` 503 volatility + omitted-thinking fallback 14s hangs, `suggestTerms()` `SUGGEST_TERMS_ALL_INVALID` failure mechanics, `FieldScreen` race/spinner lifecycle, full AI workflow latency matrix (`AI-AUD-01`..`AI-AUD-11`), and PO device retest checklist *(investigation-only; no code changes)*.
- `ai-latency-field-fixes/` — **AI Latency & Field Remediation (`bbe9109`)**: fixes for `AI-AUD-01..11`, `GEMINI_TASK_PROFILES` & `3.1-flash-lite` prioritization, `2048`-token field ceiling + safe Pinyin sanitization, `FieldSuggestionRequestManager` + 15m cache, cross-screen `AbortController` cleanup, `T-REL-01..10` (`143/143` unique automated pass), Ubuntu CI `49566190039`, unsigned iOS IPA `49566475877`, and PO device retest checklist `PO-AI-FIX-01..13` (`docs/ai-latency-field-suggestions-fix-evidence`).
- `ai-chat-reasoning-regression/` — **Latest Verified Code & IPA (`fbc30f3`)**: AI Chat Reasoning regression verification (`HYPOTHESIS CONFIRMED`), structured learner-safe Pass 1 draft, tuned Pass 2 `36s` budget & `'medium'` thinking, categorized partial-reasoning UI notices, `R-01..R-16` (`156/156` unique automated pass), Ubuntu CI `49696281963`, unsigned iOS IPA `49696529889`, and PO checklist `PO-RSN-01..08` (`docs/ai-chat-reasoning-regression-fix-evidence`).
- `complete-feature-inventory-and-capture-plan/` — **Complete Feature Inventory & Capture Plan (`fbc30f3`)**: Exhaustive 4-level codebase audit (`9` L1 areas, **`42` L2 user-facing features**, `115` L3 sub-features, `128` L4 controls, `6` tabs, `13` modals, `13` user-facing AI functions, `8` excluded dev/dormant/planned groups), machine-readable `feature_inventory.csv`, and actionable Tier A/B/C screenshot + YouTube capture plan (`docs/complete-feature-inventory-and-capture-plan`).
- `final-submission/` — Central traceability index (`Project_Evidence_Index.md`) and English presentation evidence plan (`ENGLISH_PRESENTATION_EVIDENCE_PLAN.md`).
