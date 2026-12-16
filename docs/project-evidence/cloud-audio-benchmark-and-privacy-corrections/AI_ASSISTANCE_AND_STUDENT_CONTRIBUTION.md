# DaiDai 2.0 — AI Assistance & Student Contribution Disclosure

- **Course AI-Use Policy Alignment:** `NOT VERIFIED` *(official syllabus/AI-policy document is not stored in the repository; the Product Owner should verify alignment with instructor guidelines before submission)*.

## 1. Division of Contributions

### Student / Product Owner Decisions & Ownership
- Originated the DaiDai 2.0 Taiwanese Mandarin learning concept, problem framing, and academic project objectives.
- Decided on the **Cloud-Only Gemini AI** audio direction and rejected maintaining local Whisper/GPU inference dependencies.
- Mandated keeping experimental One-Call **OFF (`'0'`)** by default until live accuracy evidence exists.
- Mandated strict privacy protection (no fabricated human audio, no secret/transcript leakage) and clarified the academic course-prototype scope.
- Reviewed engineering outputs, requested corrections (`CORR-01`–`CORR-08`), and retains sole responsibility for genuine device captures, <= 3-min demo video, and final course PDF presentation.

### AI Coding Assistant / Agent Contributions
- Audited source files (`api.ts`, `diagnostics.ts`, `validators.ts`, `benchmark-audio-pipeline.ts`, `repository.ts`, `ConversationScreen.tsx`, etc.).
- Implemented the code changes, allowlisted diagnostics, strict benchmark contracts, versioned disclosure controller, deadline/cancellation hardening, automated mocked/sentinel tests, and structured English evidence documentation.

## 2. Reproducible Disclosure Statement (For Course Presentation / Report)

> *"The DaiDai 2.0 project objective, architectural direction (Cloud-only Gemini BYOK, Taiwanese Mandarin focus, and accuracy-first evaluation rules), and acceptance reviews were defined by the student/Product Owner. AI coding assistants were used to implement TypeScript/React Native modules, automated mocked/unit test suites, the A/B benchmark harness, and technical documentation under student review. All automated test results on commit `0bf3b16` are real CI/local runs; no live human-audio corpus or physical-device QA has been fabricated."*

---

## 3. Addendum — `2026-12-15` AI Latency & Field Suggestions Remediation (`bbe9109`)

- **Student / Product Owner Direction:** Executed real physical-iPhone 4G testing on `0bf3b16`, reported `"Loading..."` hang and `"All returned term suggestions failed validation."` errors via screenshots, provided a transient key solely for bounded diagnostic debugging, approved prioritizing `AI-AUD-01..11` stability before final submission capture, and retains sole responsibility for Sideloadly IPA testing (`49566475877`), screenshots, and demo recording.
- **AI Coding Assistant Contribution:** Isolated root causes across Gemini REST probes (`api.ts`, `validators.ts`, `FieldScreen.tsx`, `modelCapabilities.ts`, `diagnostics.ts`), implemented the 17-file remediation committed at `bbe9109`, authored `T-REL-01..10`, verified GitHub Actions CI `49566190039` (`143/143` unique automated assertions) and unsigned iOS IPA build `49566475877`, and authored the audit-fix evidence documents under `docs/project-evidence/ai-latency-field-fixes/` without fabricating cellular device outcomes or storing credential values.

---

## 4. Addendum — `2026-12-16` AI Chat Reasoning Regression Fix (`fbc30f3`)

- **Student / Product Owner Direction:** Reported the post-remediation iPhone Reasoning regression (*"Tôi muốn kêu họ tránh đường..."* showing unstructured Pass 1 prose + generic time-budget notice on `bbe9109`) and directed verification-first investigation before implementing a clean fix and new IPA.
- **AI Coding Assistant Contribution:** Compared `0bf3b16` vs `bbe9109`, confirmed the hypothesis, upgraded Pass 1 to a structured learner-safe JSON draft, tuned Pass 2 (`36s` / `'medium'`), added honest Pass 2 error-category UI notices (`AiChatScreen.tsx`, `vi.ts`, `en.ts`), built `R-01..R-16` (`156/156` unique automated pass), verified CI `49696281963` + unsigned IPA `49696529889`, and authored `docs/project-evidence/ai-chat-reasoning-regression/` without fabricating live or device tests.

---

## 5. Addendum — `2026-12-16` Read-Only Feature Inventory & Capture Plan (`fbc30f3`)

- **Student / Product Owner Direction:** Requested an exhaustive, strictly deduplicated inventory of all implemented DaiDai 2.0 user-facing functions (`L1`/`L2`/`L3`/`L4`) and an actionable Tier A/B/C screenshot & demo capture plan aligned to the course grading rubric.
- **AI Coding Assistant Contribution:** Performed a read-only source scan at verified commit `fbc30f3` across all screens, modals, components, services, SQLite tables, stores, hooks, and constants; reconciled counts via `feature_inventory.csv` (`9` L1, `42` L2, `115` L3, `128` L4, `8` excluded dev/dormant/planned groups); and verified `0` genuine `.png` assets currently exist in the repo. All device captures, original AI-tool UI screenshots, demo video, and PDF assembly remain the Product Owner's responsibility.
