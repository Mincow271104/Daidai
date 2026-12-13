# DaiDai 2.0 — Project Development Evidence

This directory stores the academic development evidence, architecture blueprint, prompts, implementation reports, testing records, and decision logs for **DaiDai 2.0** (`https://github.com/Mincow271104/Daidai.git`).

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
- `cloud-audio-benchmark-and-privacy-corrections/` — Cloud Audio Benchmark, Privacy & Evidence Corrections (`0bf3b16`): strict allowlisted diagnostics security review, strict benchmark schema/metrics/cache isolation & human rubric specs, deadline/cancellation review, versioned disclosure review, re-verified Google Terms (`2026-12-13`), issue register, PO device QA checklist, AI contribution disclosure, and changelog.
- `final-submission/` — Central traceability index (`Project_Evidence_Index.md`) and English presentation evidence plan (`ENGLISH_PRESENTATION_EVIDENCE_PLAN.md`).
