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
