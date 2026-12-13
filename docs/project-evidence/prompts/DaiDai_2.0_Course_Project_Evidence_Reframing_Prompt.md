# DaiDai 2.0 — Course Project Evidence Reframing & Submission Readiness Audit

**Task type:** Evidence/documentation audit and correction  
**Primary objective:** Prepare a truthful, coherent evidence package for an academic course project submission.  
**Not the objective:** Preparing DaiDai 2.0 for public launch, commercial distribution, production rollout, or general-audience onboarding.  
**Working language:** All project evidence and report documents must remain in English. Communicate the final execution summary to the Product Owner in Vietnamese.  
**Repository:** `https://github.com/Mincow271104/Daidai.git`  
**Known latest code commit from the supplied execution output:** `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994`  
**Known evidence commit from the supplied execution output:** `823625b7e674389892b6ed8b6035bb6be5f889fb`  
**Known code branch:** `fix/cloud-audio-benchmark-and-privacy-corrections`  
**Known evidence branch:** `docs/cloud-audio-benchmark-and-privacy-corrections`  
**Course submission deadline previously provided by the Product Owner:** 21 December 2026, 23:59, Asia/Taipei. Reconfirm against the official course instructions if they are available in the repository; do not silently change this date.

---

## 0. Mandatory mission correction — read before doing anything

DaiDai 2.0 is currently an **academic course project / prototype being developed for demonstration and submission**. The Product Owner has explicitly clarified that it has **not been publicly released** and is **not currently being prepared for public commercial distribution**.

Your task is to correct the framing of the project evidence to reflect that reality.

Do not treat a public-release restriction, legal eligibility question, or production-readiness gap as automatically blocking the academic course submission. Do not represent this prototype as a launched product, a production service, a commercial service, or an app currently offered to the public.

At the same time, do not claim that academic use is automatically exempt from Google terms, platform rules, privacy obligations, or course requirements. The correct distinction is:

1. **Course-project status:** what has been implemented, tested, demonstrated, documented, and still needs to be prepared for the academic submission.
2. **Technical validation status:** what is supported by actual automated tests, CI, builds, live API experiments, human evaluation, or physical-device QA—and what is not.
3. **Potential future public-release considerations:** questions that would need further review if the Product Owner later decides to distribute the app publicly or commercially.

A Google Gemini API eligibility concern belongs in category 3 unless the official course assignment explicitly requires public distribution or the current course demonstration itself violates a clearly applicable requirement. Do not infer either conclusion. If the official terms do not clearly resolve the academic-prototype scenario, document the uncertainty as an unresolved compliance question, not as a finding that the course project cannot be submitted.

**The central question for this task is: “What evidence is needed to submit and explain this course project accurately?” — not “Is DaiDai ready to launch publicly?”**

---

## 1. Your role and operating principles

Act as a careful senior engineering auditor, academic evidence editor, and documentation maintainer. The Product Owner is responsible for product direction and final decisions. You are responsible for inspecting the repository, checking evidence, correcting misleading documentation, and recording limitations without exaggeration.

Follow these principles:

- Evidence before wording. Inspect repository state and source files before changing claims.
- Preserve provenance. Distinguish the original execution report, the code commit, the evidence commit, CI results, local tests, mock tests, live experiments, builds, and device QA.
- Do not upgrade a status merely because documentation has been created.
- Do not downgrade course-submission readiness solely because a future-release question remains unresolved.
- Do not invent course requirements. Use the official assignment/rubric if present. When a requirement is unknown, mark it `NOT VERIFIED` and ask for evidence in the final report rather than guessing.
- Do not invent screenshots, recordings, API results, evaluation scores, model outputs, Colab notebooks, demo links, user feedback, or deployment links.
- Do not call mocked tests “live tests,” mocked benchmark results “accuracy results,” or static reviews “legal approval.”
- Do not say that the app is compliant, approved, cleared, production-ready, or safe for public distribution unless authoritative evidence actually supports that exact claim.
- Use plain, academically appropriate English in repository evidence. Avoid marketing claims and launch language.
- Keep the project scope narrow. This is an evidence reframing and documentation correction task, not a feature-development sprint.

### 1.1 Non-negotiable scope boundary

**Default scope: documentation and evidence only.** You may inspect code to verify documentation claims, but do not modify application behavior, add features, alter API usage, change authentication, introduce backend infrastructure, or make release-oriented implementation changes as part of this task.

If you discover a genuine code defect that makes an existing evidence claim false:

1. Record the exact file, symbol, line range, reproduction/evidence, and impact in the issue register.
2. Explain whether it affects the academic demonstration or only hypothetical future distribution.
3. Do not silently fix it in this documentation task.
4. Only make a code change if the Product Owner explicitly authorizes a separate implementation task.

Do not delete prior evidence or rewrite Git history. Add clarifying context and superseding status notes while preserving the historical record.

---

## 2. Baseline facts supplied by the Product Owner — verify before relying on them

The following details were reported in the latest Agent execution output. They are starting points for verification, not permission to repeat unverified claims blindly.

### 2.1 Git state reported by the Agent

| Item | Reported value |
|---|---|
| Code branch | `fix/cloud-audio-benchmark-and-privacy-corrections` |
| Code commit | `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994` |
| Code parent | `fc118002a950f1c4a9602b97508eb7c4e6f06a33` |
| Evidence branch | `docs/cloud-audio-benchmark-and-privacy-corrections` |
| Evidence commit | `823625b7e674389892b6ed8b6035bb6be5f889fb` |
| Evidence parent | `70f8060b4d5cc19bd307300cea23ec14790f438a` |
| Protected branch claim | No merge into `main`, `master`, or `develop` |
| Proposal claim | `FINAL_PROJECT_PROPOSAL.md` was not modified |

Verify the live remote refs and ancestry using Git. If the branches have advanced, use the latest actual remote state and record the new SHAs. Do not reset or overwrite remote work.

### 2.2 Corrections reported as implemented

The latest output reports these changes:

- **CORR-01 — diagnostics sanitization:** strict allowlisting in `diagnostics.ts`; arbitrary error messages and raw nested objects are not retained; log call sites were reviewed in `api.ts`, `AiChatScreen.tsx`, `ConversationScreen.tsx`, and `run-ai-eval.ts`.
- **CORR-02 — benchmark contracts and reference metrics:** added `validateAnalysisResult()` and `validateConversationTranslationContract()`; removed permissive `items.length >= 0` fallback; added manifest sample kinds and translation reference metrics; added a human review rubric template.
- **CORR-03 — A/B semantics and cache isolation:** distinguishes `pairOrder` from `executionPosition`; adds `production_realistic` and `controlled_cloud` cache modes; exposes cache source and separate request/attempt counters.
- **CORR-04 — disclosure versioning and lifecycle:** adds disclosure version `2026-12-13.v1`, version-aware stored status, promise lifecycle controller, fail-closed read behavior, concurrent-call handling, and unmount disposal.
- **CORR-05 — cancellation/deadline hardening:** adds checks around key initialization/audio preparation and aborts foreground/background work on relevant conversation session changes.
- **CORR-06 / CORR-07 / CORR-08:** Google product eligibility remains unresolved for a possible public release; a real-human live audio corpus has not been collected/run; native builds and physical-device QA on the newest commit were not run.

Verify these statements against the current code and evidence documents. The `FIXED` label means the reported code change was implemented; it does not automatically mean the feature has been validated in a live production environment.

### 2.3 Verification reported by the Agent

The supplied output reports the following on code commit `0bf3b16`:

| Verification | Reported result | Correct interpretation |
|---|---|---|
| `git diff --check` | PASS | Whitespace/diff check passed for the recorded working tree at that time |
| `npx tsc --noEmit` | PASS | TypeScript typecheck passed at that time |
| `npm test` | PASS | The repository test runner passed at that time; inspect the runner and test output if available |
| Cloud Audio corrections suite | 10/10 PASS | Automated correction tests passed; classify as mock/contract tests where applicable |
| Package 3 learning tests | 7/7 PASS | Automated tests passed |
| Package 4 speech/conversation tests | 4/4 PASS | Automated tests passed |
| Package 5 analytics/backup/eval tests | 4/4 PASS | Automated tests passed |
| Python GPU Auth | 7/7 PASS | Automated Python tests passed |
| Python concurrency | 4/4 PASS | Automated Python tests passed |
| Expo Doctor | 21/21 PASS | Dependency/config diagnostic passed |
| Expo install check | PASS | Expo dependency version check passed |
| Expo public config | PASS | Public Expo config command completed |
| GitHub Actions `49110636834` | completed / success | CI passed on the commit actually associated with that run; verify commit SHA and run details |
| Native iOS/Android builds on `0bf3b16` | NOT RUN | No build evidence on the latest code commit |
| Physical-device QA on `0bf3b16` | NOT RUN | No device validation evidence on the latest code commit |
| Gemini live audio benchmark | NOT RUN | No live model/network quality result exists in the supplied output |

The previous iOS/Android build results belong to older commit `bed1028`, not `0bf3b16`. Do not present those builds as validation of the latest code commit.

### 2.4 Benchmark state reported by the Agent

The reported benchmark status is:

- Runner and schema-validation plumbing have been expanded.
- `transcriptCer`, `transcriptTokenWer`, `translationTwCer`, `translationViWer`, and `translationEnWer` are computed only when corresponding references exist.
- Missing references produce `null` / `NOT_MEASURED` rather than fabricated zeros.
- `highRiskTags` / `highRiskFacts` are represented for review.
- Mocked runs are labelled `MOCKED_DEVELOPMENT_ONLY`; human review is `NOT_REVIEWED`.
- Mock outputs with zero CER/WER demonstrate runner plumbing only. They do not demonstrate recognition or translation quality.
- A real-human audio corpus of at least 30 consented samples has not been run; the output says it requires Product Owner input, a locally protected `GEMINI_API_KEY`, and human rubric scoring.
- `audio_one_call_enabled = '0'` is reported as the default.

Preserve these distinctions. Do not call the corpus requirement a course submission gate unless the official assignment rubric explicitly says so. It may be described as a pending stronger evaluation / acceptance-quality live validation task.

---

## 3. Required first step — inspect the actual repository and evidence state

Before editing anything:

1. Fetch remote refs without modifying branches.
2. Record `git status --short --branch`, current branch, upstream, remote URLs, and local uncommitted changes.
3. Resolve and verify the actual commit SHAs for both known branches.
4. Confirm whether the evidence branch contains the 11 evidence documents listed in Section 5.
5. Inspect the repository's actual project overview, proposal, README, existing course rubric/instructions if present, and submission evidence plan.
6. Inspect the exact source code relevant to the claims: `diagnostics.ts`, `validators.ts`, `benchmark-audio-pipeline.ts`, `api.ts`, `repository.ts`, `cloudAudioDisclosureController.ts`, `useCloudAudioDisclosure.ts`, and the relevant screens.
7. Inspect the exact GitHub Actions run `49110636834` and verify its associated commit SHA, status, and jobs. If remote CI cannot be accessed, mark it `NOT INDEPENDENTLY VERIFIED` rather than assuming it is still valid.
8. Inspect each evidence document's claims and cross-references. Look for words such as `release`, `production`, `launch`, `blocked`, `acceptance gate`, `required`, `must`, `legal`, `compliant`, `approved`, and `ready` that may confuse a course prototype with public distribution.
9. Inspect any official course assignment/rubric in the repository or known project materials. Do not invent criteria absent from the supplied assignment.

### 3.1 No assumptions from a stale report

If the repository state differs from the supplied output, the current remote code and evidence state take precedence for current status. Keep the supplied SHAs as historical provenance where relevant. Explain discrepancies in the report.

### 3.2 No branch damage

- Never force-push.
- Never amend or rewrite historical commits.
- Never merge into `main`, `master`, `develop`, or another protected branch.
- Never overwrite another contributor's branch.
- Do not reset a branch to the SHAs above if it has moved forward.
- Do not modify `FINAL_PROJECT_PROPOSAL.md` unless a concrete inaccurate statement directly conflicts with the clarified course-project scope and the Product Owner has authorized that specific change. Prefer an addendum/evidence note instead.
- If the working tree contains unrelated changes, do not discard them. Preserve them and stop before any operation that risks overwriting them.

---

## 4. Reframe the project's status model

Create a small, consistent status vocabulary and apply it throughout the evidence package.

### 4.1 Required top-level status categories

Use these distinct categories:

**A. Academic Course Project Status**

Describes whether the work needed to explain and submit the prototype is ready. Use values such as:

- `IMPLEMENTED` — a feature or correction exists in the inspected code.
- `AUTOMATED TESTS PASS` — the relevant automated suite passes on a named commit.
- `EVIDENCE AVAILABLE` — the required report, log, screenshot, or output exists and can be inspected.
- `PENDING SUBMISSION ASSET` — a required course deliverable has not yet been supplied or verified.
- `NOT VERIFIED` — evidence is insufficient to decide.

Do not use `BLOCKED` for a future public-release issue when assessing academic submission readiness.

**B. Technical Validation Status**

Use precise values:

- `PASS — AUTOMATED / MOCKED`.
- `PASS — LIVE API` only when a genuine API call was executed and evidence is available.
- `PASS — PHYSICAL DEVICE` only when a device test was performed and recorded.
- `NOT RUN`.
- `NOT INDEPENDENTLY VERIFIED`.
- `PARTIAL`.
- `FAILED`.

Always state the commit, test suite, environment, and test mode where available.

**C. Future Public-Release Readiness**

Use values such as:

- `NOT ASSESSED`.
- `OPEN QUESTION`.
- `REQUIRES FURTHER REVIEW BEFORE PUBLIC DISTRIBUTION`.
- `NOT APPLICABLE TO CURRENT COURSE DEMONSTRATION` — only where this is factually justified by the scope and course instructions.

Do not claim `COMPLIANT`, `APPROVED`, or `CLEARED` without authoritative evidence.

### 4.2 Mandatory terminology correction

Where a document currently says something like:

> `BLOCKED — AUTHORITATIVE GOOGLE / LEGAL PRODUCT-ELIGIBILITY CLARIFICATION REQUIRED`

Do not delete the historical finding or make it appear that the issue is resolved. Reframe it explicitly as:

> **Future public-release consideration: OPEN — authoritative clarification is required before any decision to distribute the app publicly or commercially. This is not, by itself, a finding that the current academic prototype cannot be submitted or demonstrated. The applicability of the terms to the project's exact academic use has not been legally determined.**

Use this exact or comparably clear meaning. If the official course instructions impose a specific requirement that changes the analysis, identify that requirement and explain it separately.

For the human-audio corpus:

> **Live quality-validation status: NOT RUN. This is a limitation of the current experimental evidence, not an automatic academic submission blocker unless the course rubric explicitly requires live human-audio evaluation.**

For native builds and device QA:

> **Latest-commit native build/device QA: NOT RUN. Automated CI evidence exists, but it does not substitute for a native build or physical-device test. Whether this is required for course submission must be checked against the official rubric.**

### 4.3 Avoid confusing labels

Do not label the whole project `BLOCKED` because one future-release issue is open. Do not label the project `READY FOR SUBMISSION` unless the actual course deliverables have been checked. It is acceptable to state:

> `Core implementation and automated verification evidence are available; final submission readiness remains subject to the course deliverable checklist and any missing demonstration assets.`

---

## 5. Evidence documents to audit and update

The latest output says these 11 files exist under:

`docs/project-evidence/cloud-audio-benchmark-and-privacy-corrections/`

Inspect and update each as needed:

1. `CLOUD_AUDIO_CORRECTIONS_IMPLEMENTATION_REPORT.md`
2. `SANITIZED_DIAGNOSTICS_SECURITY_REVIEW.md`
3. `AUDIO_BENCHMARK_VALIDATION_AND_METRICS.md`
4. `AUDIO_BENCHMARK_PROTOCOL_AND_RUNBOOK.md`
5. `END_TO_END_DEADLINE_AND_CANCELLATION_REVIEW.md`
6. `CLOUD_AUDIO_DISCLOSURE_VERSIONING_REVIEW.md`
7. `GEMINI_API_TERMS_AND_PRODUCT_ELIGIBILITY_ASSESSMENT.md`
8. `PRODUCT_OWNER_DEVICE_QA.md`
9. `ISSUE_REGISTER.md`
10. `AI_ASSISTANCE_AND_STUDENT_CONTRIBUTION.md`
11. `COURSE_EVIDENCE_CHANGELOG.md`

Also inspect and update these project-level indices/plans where appropriate:

- `docs/project-evidence/README.md`
- `docs/project-evidence/final-submission/Project_Evidence_Index.md`
- `docs/project-evidence/final-submission/ENGLISH_PRESENTATION_EVIDENCE_PLAN.md`
- The archived prompt at `docs/project-evidence/prompts/DaiDai_2.0_Cloud_Audio_Benchmark_Privacy_and_Evidence_Correction_Prompt.md` (do not rewrite its historical purpose; add a note only if necessary).

Create a new summary document:

`docs/project-evidence/course-project-scope-and-submission-status/COURSE_PROJECT_SCOPE_AND_SUBMISSION_STATUS.md`

This new document must become the authoritative, easy-to-understand explanation of the current project scope and status. It should link to the detailed correction evidence rather than duplicate every technical detail.

Optionally create a short companion:

`docs/project-evidence/course-project-scope-and-submission-status/COURSE_PROJECT_EVIDENCE_REFRAMING_CHANGELOG.md`

Use it only if needed to record exactly what was reclassified and why.

Do not remove or rename the old evidence folder. Keep previous evidence links resolvable.

---

## 6. Required content of the new authoritative scope/status document

The new `COURSE_PROJECT_SCOPE_AND_SUBMISSION_STATUS.md` must contain the following sections.

### 6.1 Project identity and scope

State clearly:

- DaiDai 2.0 is an academic course project / prototype.
- It is being developed for course demonstration, evaluation, and submission.
- It has not been publicly released, based on the Product Owner's clarification.
- Public/commercial distribution is not the current objective.
- The current evidence describes a project implementation and its validation limits, not a production service or deployed public product.

Do not add claims about active users, commercial customers, market traction, revenue, public adoption, or production service-level commitments.

### 6.2 What has been implemented

Summarize the five correction groups CORR-01 through CORR-05 using verified facts from the code. Include links to the exact detailed reports and, where practical, source file paths. Make clear that implementation status is not identical to live validation status.

### 6.3 What has been verified

Summarize the automated tests and CI results with:

- The actual verified code commit SHA.
- The exact CI run ID and commit association.
- Test suite names and counts as supported by logs.
- Test mode: local automated, mocked, fake-clock, fake-fetch, static review, or live.
- Date of verification if available from Git/CI.

Do not mix older build results with the latest code commit.

### 6.4 What has not been verified

Explicitly list at least:

- No live Gemini audio benchmark is evidenced in the supplied run output.
- No >=30-sample consented human-audio corpus has been completed.
- No physical-device QA on the latest code commit is evidenced.
- No Android/iOS native build on the latest code commit is evidenced.
- No human translation-quality assessment is completed unless an actual rubric record is present.
- No public release, store deployment, or production operation is claimed.

For each, say whether it appears to be a course rubric requirement, an optional quality-enhancement task, or `NOT VERIFIED` pending inspection of the official assignment.

### 6.5 Course submission status checklist

Build a concise checklist from actual official course requirements available in the repository/user-provided project materials. Previously supplied course deliverable context includes:

- English Project Presentation PDF.
- Project introduction video link, no longer than 3 minutes, placed on the first page of the PDF.
- Demo / implementation link with appropriate access permissions.
- Project objective and models used.
- Genuine screenshots of the actual implementation and results.
- AI assistance / student contribution disclosure.
- Colab link and screenshots only if the project was actually implemented in Colab; DaiDai is an Expo / React Native application, so do not invent a Colab link.

Check these against the official assignment if it exists. Mark each item:

- `VERIFIED COMPLETE` only when an actual asset/link/record has been inspected.
- `PENDING` when it has not been supplied.
- `NOT REQUIRED` only when supported by the official instructions or clear project facts.
- `NOT VERIFIED` when the requirement itself or its completion cannot be confirmed.

Do not create the final PDF, final presentation, or introduction video in this task. Do not fabricate links or screenshots. The purpose here is to make the evidence package accurate and identify what remains for the Product Owner to provide.

### 6.6 Future public-release considerations — separate from course submission

Place Google Gemini API terms and any future distribution concerns in a visibly separate section. The section must say:

- This is not a declaration that the current academic prototype is approved for public release.
- This is not a legal opinion.
- The applicability of specific terms to the exact academic demonstration context has not been conclusively determined by this repository audit.
- Questions around age restrictions, professional/business vs consumer use, geography, Paid/Unpaid Services, BYOK, and data handling must be re-evaluated if public distribution is considered.
- The current app reportedly cannot verify whether a user's BYOK key is associated with a Paid or Unpaid Gemini API project; verify this statement in code.
- Do not make an assumption that a disclosure modal alone makes the data processing or distribution model compliant.

Do not change the product's audience, add an age-gate, change geographic availability, add billing verification, build a backend proxy, or alter account/API-key architecture in this task.

### 6.7 What the Product Owner needs to do next

Split action items into:

**Course submission actions** — only items genuinely needed to complete the academic submission, based on the official rubric and missing assets.

**Optional stronger technical validation** — e.g. live benchmark corpus, human rubric review, latest-commit native builds, physical-device QA, if not mandated by the course.

**Future public-release review** — terms/legal/product eligibility and any production operational work, clearly deferred unless the Product Owner changes the project goal.

Do not mix these three lists.

---

## 7. Required correction guidance for each existing report

### 7.1 `CLOUD_AUDIO_CORRECTIONS_IMPLEMENTATION_REPORT.md`

- Keep the implementation details and commit provenance.
- Add a top-level note: this is a course-project prototype correction report, not a release-readiness report.
- Separate implementation facts from validation facts.
- Reclassify Google terms as a future public-release consideration, not a general project blocker.
- Reclassify live benchmark and physical device QA as outstanding validation; state whether course-required status is verified or unknown.
- Ensure `FIXED` refers only to the code change, not a claim that all real-world behavior is proven.

### 7.2 `SANITIZED_DIAGNOSTICS_SECURITY_REVIEW.md`

- Keep exact technical details, allowlists, tests, and test scope.
- State whether the result is static review, unit/contract test, integration test, or runtime/live validation.
- Do not make absolute claims such as “impossible to leak” or “fully secure.”
- If a privacy sentinel test exists, state exactly what input was injected and which captured outputs were checked.
- State limitations and untested logging pathways honestly.
- This technical security review can support the academic explanation of engineering care; it is not an external security certification.

### 7.3 `AUDIO_BENCHMARK_VALIDATION_AND_METRICS.md`

- Make the distinction among runner validity, metric implementation, mocked plumbing, live model quality, and human review unmistakable.
- Explain that CER/WER = 0 in a mock echo fixture is a plumbing check, not proof of model accuracy.
- Make `NOT_MEASURED` / `null` semantics explicit for absent references.
- Explain that `translationTwCer` is a character-level similarity metric, not semantic adequacy.
- Explain that translation quality needs human evaluation for meaning, fluency, terminology, and high-risk fact preservation if such evaluation is performed.
- Keep actual results separate from example/template results.
- Never add made-up averages, confidence intervals, sample sizes, p-values, latency comparisons, or quality improvements.
- If no live data exists, headline the document accordingly: `No live audio quality result is available yet`.

### 7.4 `AUDIO_BENCHMARK_PROTOCOL_AND_RUNBOOK.md`

- Retain reproducibility instructions and explain the two cache modes.
- Distinguish a controlled cloud-only comparison from production-realistic behavior.
- Define A/B pair order separately from execution position.
- Explain logical tasks vs model requests/HTTP attempts/responses, discovery requests, retries, fallbacks, phrasebook/cache hits, and background Pass 2.
- Include the exact conditions needed before a valid live run can occur (consented samples, manifest references where required, secure local API key, clear cache mode, and human review plan).
- State explicitly that a runbook is not evidence that a run has been performed.
- Do not require 30 samples for the course by default; qualify this as a proposed acceptance-quality live validation threshold unless the course rubric says otherwise.

### 7.5 `END_TO_END_DEADLINE_AND_CANCELLATION_REVIEW.md`

- Preserve actual implementation details and tests.
- Describe tested cases and their test mode precisely.
- Distinguish foreground audio processing deadline, recording duration, connectivity checks, preparation stages, API requests, and background Pass 2 semantics.
- Do not claim every asynchronous operation is instantaneously interruptible unless proven.
- Explain what happens when a request expires, is aborted, or the user changes/deletes a session.
- State whether any physical-device or live network tests were run; do not infer them from fake timers/fetch.

### 7.6 `CLOUD_AUDIO_DISCLOSURE_VERSIONING_REVIEW.md`

- Describe the consent/disclosure UI as an implemented prototype control and versioning mechanism.
- State the consent text and storage behavior only as verified in source.
- Distinguish “the user sees disclosure and can accept/cancel” from “the overall data processing model is legally approved.”
- Record unmount/concurrency/fail-closed tests and whether they are mocked or actual device tests.
- Avoid implying that acknowledgement itself resolves Google terms, privacy law, or public-release eligibility.

### 7.7 `GEMINI_API_TERMS_AND_PRODUCT_ELIGIBILITY_ASSESSMENT.md`

This file needs particularly careful re-framing.

- Retain the date and exact official source URLs that were checked, but verify that the links still point to official Google sources if network access is available.
- Do not turn the document into legal advice.
- Change its title/intro/subheadings only if needed to make its scope explicit, e.g. `Preliminary Future Public-Distribution Considerations — Not a Course Submission Gate`.
- Put an executive note at the top: the app is presently a course prototype and has not been publicly released; this assessment records questions to revisit before any public distribution; it does not determine that the course project cannot be submitted.
- Carefully distinguish what the official text says from the Agent's interpretation and from unresolved questions.
- The phrases `professional/business use`, `not for consumer use`, age restrictions, geography and Paid/Unpaid Services must be quoted/paraphrased with context and sources; do not flatten them into a definitive legal ruling about this academic prototype.
- Do not claim that academic use is automatically exempt.
- Do not claim that the project is currently compliant or approved.
- Explain BYOK limitations only if source code confirms them.
- If Google support/legal clarification has not been obtained, state `NO AUTHORITATIVE CASE-SPECIFIC CLARIFICATION OBTAINED`.
- Keep a future-release question list, but label it as deferred decision work unless the course assignment explicitly requires distribution.
- Do not create a fake Google support response, legal memo, or compliance certificate.

### 7.8 `PRODUCT_OWNER_DEVICE_QA.md`

- Rename its framing in the introduction to “Course Prototype Device Verification Record” if appropriate.
- Mark tests performed on the newest commit and device models only when actual records exist.
- Explicitly state latest-commit native builds and physical-device QA are `NOT RUN` if still true.
- Do not import older commit build results into the latest-commit verification table without a conspicuous historical-commit label.
- Separate course demonstration checks from broad production readiness checks.
- Provide a short, practical checklist the Product Owner can execute if device testing is required or feasible before submission.

### 7.9 `ISSUE_REGISTER.md`

Use distinct labels/columns for:

- `Course submission impact`.
- `Technical validation impact`.
- `Future public-release impact`.
- `Status`.
- `Evidence / owner / next action`.

Do not let a future public-release issue inherit the label `submission blocker` automatically.

Classify known issues conservatively:

- Google Terms / eligibility question: future public-release review; academic-submission impact `NOT ESTABLISHED` unless course instructions say otherwise.
- Live human-audio corpus: live quality-validation pending; course impact depends on official rubric.
- Native build / device QA on latest commit: technical validation pending; course impact depends on official rubric and demo requirements.
- Any actual functional defect: classify based on whether it affects the course demonstration, with reproducible evidence.

### 7.10 `AI_ASSISTANCE_AND_STUDENT_CONTRIBUTION.md`

Make the disclosure accurate and useful for academic integrity:

- Distinguish Product Owner/student contributions: project idea, problem framing, product decisions, requirements, prioritization, review, testing decisions, interpretation, and final submission ownership only where supported by the record.
- Distinguish AI/Agent contributions: code suggestions/implementation, test generation, documentation drafting, analysis, refactoring, or other actions evidenced in the history.
- Do not portray AI-generated code as entirely hand-written by the student.
- Do not erase the student's actual product/design/technical contributions.
- Avoid generic claims such as “AI was only used for grammar” if the Agent implemented code.
- Include a concise reproducible disclosure statement suitable for the English presentation/report.
- Ensure it is consistent with the course's AI-use policy if available. If the policy is unavailable, mark policy alignment `NOT VERIFIED` and recommend checking it.

### 7.11 `COURSE_EVIDENCE_CHANGELOG.md`

- Preserve chronological history.
- Add a clearly dated entry for this evidence reframing task.
- Explain that the change clarifies the difference between course-project status and potential public-release considerations; it does not change code behavior.
- Do not rewrite previous entries to hide the original wording. Use a new superseding note.

### 7.12 Project evidence README and final-submission index/plan

- Make the course-project scope and status document the first recommended starting point for readers.
- Clearly label technical implementation evidence, test evidence, benchmark limitations, course submission assets, and future public-release considerations as separate sections.
- Keep links relative and valid.
- Do not make the evidence package read like a public-launch checklist.
- Ensure the presentation evidence plan prioritizes the course rubric, demonstration story, real screenshots, and honest evaluation limitations.
- Do not create final slides/PDF/video during this task.

---

## 8. Evidence quality and academic presentation requirements

The evidence package should make it easy for an instructor to answer:

1. What problem does DaiDai 2.0 address?
2. What did the student/Product Owner set out to build?
3. What architecture, models, and services are actually used?
4. What did the student decide, design, prioritize, and evaluate?
5. What did AI tools/agents help implement or produce?
6. What features/corrections exist in the inspected code?
7. What tests were actually performed, on which commit, and with what outcomes?
8. What does the benchmark measure, and what does it not yet prove?
9. What are the limitations and next steps?

### 8.1 Evidence traceability

For every material claim, link at least one of:

- Source code path and symbol.
- Test file and test case.
- CI run and associated commit.
- Actual screenshot or recorded output.
- Human review record.
- Official assignment instruction.
- Official policy/terms source.

When no evidence exists, explicitly say so. Do not use a report document as proof of its own claim if the underlying log/source can be checked.

### 8.2 Screenshots and demo evidence

Do not generate illustrative screenshots and label them as real app screenshots. Do not recreate a UI image with an image generator and present it as a captured app state. If an image is needed, identify the missing screenshot and tell the Product Owner exactly which screen/state should be captured from the actual running app.

Recommended actual capture targets, only if the screens exist and can be opened:

- Home / main learning flow.
- Vocabulary or learning validation behavior.
- Speech or conversation workflow.
- Cloud audio disclosure dialog.
- Relevant benchmark output clearly labelled mocked/development-only.
- Any useful test/report dashboard that is actually part of the project.

Do not expose API keys, tokens, private user recordings, personal data, or sensitive diagnostics in screenshots.

### 8.3 Benchmark reporting

A course presentation may show that a benchmark pipeline was designed and tested with mocks, provided the slide clearly says this is a mocked pipeline demonstration. It must not show mock CER/WER as measured model performance.

If live evaluation remains unavailable, an academically honest limitation is preferable to invented performance numbers. Explain the planned protocol and what additional evidence would be needed to answer the quality question.

### 8.4 AI assistance and student contribution

The report must distinguish:

- Student/Product Owner work.
- AI-assisted analysis and suggestions.
- Agent-executed code changes.
- Agent-generated tests and documentation.
- Student review/approval and final responsibility.

Use verifiable records. Do not overstate or understate either side.

---

## 9. Course submission checklist — do not confuse it with product release readiness

Build a status table in the authoritative scope document and update `ENGLISH_PRESENTATION_EVIDENCE_PLAN.md` with the same information.

Use this initial checklist as a guide; verify each item against the official course instructions and current assets.

| Potential submission item | Current knowledge | Required verification |
|---|---|---|
| English Project Presentation PDF | Not confirmed complete | Locate actual PDF or mark pending; do not create it here |
| Intro video link, <= 3 minutes, on PDF first page | Required by previously supplied project instructions; asset not confirmed here | Find actual video and verify duration/link/access, or mark pending |
| Demo / implementation link | Expected from prior project instructions; actual link/access not confirmed | Verify link and permissions; never invent |
| Project objective | Project context exists | Ensure concise and consistent statement in evidence plan |
| Models/services/architecture | Technical repository exists | Verify actual model/provider/service configuration from code |
| Genuine app screenshots | Not confirmed complete in this output | Locate existing captures or list exact missing captures |
| Actual test evidence | Agent reports automated tests and CI PASS | Verify logs/commit association and link exact evidence |
| Live Gemini audio results | Not run according to supplied output | Mark not run; do not turn mock results into live results |
| AI contribution disclosure | Document reported as created | Inspect content and align with actual Agent activity and course policy |
| Colab notebook/link | DaiDai is an Expo / React Native application; no Colab implementation is reported | Do not invent a Colab link; mark `NOT APPLICABLE` only if official instructions make Colab conditional |
| Native Android/iOS builds on latest commit | Not run according to supplied output | Mark pending/not run; course impact depends on rubric |
| Physical-device QA on latest commit | Not run according to supplied output | Mark pending/not run; course impact depends on rubric |

Important: A course assignment may ask for a working demonstration or video, but that does not automatically mean a public app-store release is required. Follow the actual rubric, not assumptions.

---

## 10. Google Gemini API terms — safe and accurate treatment

The previous Agent report lists concerns about age, intended audience, professional/business vs consumer use, supported regions, Paid/Unpaid Services, data handling, and whether the app can determine the status of a BYOK API key.

For this task:

1. Preserve the official URLs and effective dates already recorded, but re-open official sources if network access is available.
2. Record the date on which they were checked.
3. Quote or paraphrase only what the relevant official text actually says.
4. Separate the following labels in the document:
   - `OFFICIAL SOURCE TEXT / REQUIREMENT`.
   - `PROJECT FACT VERIFIED IN CODE`.
   - `PRELIMINARY INTERPRETATION`.
   - `UNRESOLVED QUESTION`.
5. Do not infer that the academic prototype is exempt from terms.
6. Do not infer that the academic prototype is prohibited or cannot be submitted.
7. Do not offer legal advice or represent the document as legal approval.
8. Do not use public-release uncertainty as a blanket blocker for course submission.
9. Do not perform product changes in response to this preliminary assessment.

Recommended summary wording:

> DaiDai 2.0 is currently an academic prototype and has not been publicly released. This document records preliminary Gemini API terms and data-handling questions that should be revisited before any decision to distribute the app publicly or commercially. The repository audit does not provide a legal determination about the exact academic demonstration context, and this future-distribution review is not, by itself, a course submission blocker. The project must still follow applicable course, institutional, platform, and data-handling requirements for its current demonstration.

If the course instructions require the app to be publicly accessible to evaluators, do not assume that this is identical to a general public commercial release. Record the specific distribution/access pattern and raise it as a separate question for the Product Owner/instructor.

---

## 11. Documentation architecture and consistency rules

Create one source of truth for project status: `COURSE_PROJECT_SCOPE_AND_SUBMISSION_STATUS.md`.

Use the detailed evidence docs for technical depth. Other index documents should summarize and link to the source of truth.

Use consistent terms across the repository:

- `academic course project` / `course prototype`.
- `course demonstration`.
- `automated test`.
- `mocked development test`.
- `live API experiment`.
- `human evaluation`.
- `physical-device QA`.
- `future public distribution`.
- `future public-release consideration`.

Avoid or qualify these terms:

- `production-ready`.
- `launch blocker`.
- `release blocker`.
- `legal approval`.
- `fully compliant`.
- `acceptance gate`.
- `blocked`.

Use `BLOCKED` only for a specific activity genuinely unable to proceed, and identify the scope of that activity. For example, `Live benchmark execution BLOCKED pending consented corpus and secure API key` is acceptable if accurate. It must not be presented as `Course project BLOCKED`.

### 11.1 Status vocabulary examples

Good:

- `Course submission impact: NOT ESTABLISHED; verify against official rubric.`
- `Live model-quality validation: NOT RUN.`
- `Automated mocked contract tests: PASS on commit <sha>.`
- `Future public distribution: OPEN QUESTION; further review required before any public distribution decision.`
- `Latest-commit native build: NOT RUN.`

Bad:

- `The project is blocked because Google terms are unclear.`
- `The app is compliant because the user accepted the disclosure.`
- `AI quality is 100% because mock CER is zero.`
- `The latest version is verified on iOS/Android` when builds are from an older commit.
- `Ready for production` based only on CI.

---

## 12. Git workflow and deliverables

### 12.1 Branch strategy

This is a documentation-only evidence correction.

- Start from the latest remote `docs/cloud-audio-benchmark-and-privacy-corrections` state after verifying it.
- Prefer a new evidence branch named `docs/course-project-evidence-reframing`.
- If that branch already exists, inspect it and do not overwrite it. Create a safe, descriptive alternative branch if needed.
- Do not make changes on the code branch unless specifically required to inspect it; do not commit documentation there.
- Do not modify application source code.
- Do not merge into protected branches.
- Do not force-push.

### 12.2 Expected changed files

At minimum, deliver:

1. New `COURSE_PROJECT_SCOPE_AND_SUBMISSION_STATUS.md`.
2. Corrected existing 11 evidence documents where needed.
3. Updated `docs/project-evidence/README.md`.
4. Updated `Project_Evidence_Index.md`.
5. Updated `ENGLISH_PRESENTATION_EVIDENCE_PLAN.md`.
6. A dated entry in `COURSE_EVIDENCE_CHANGELOG.md`.

Do not create unnecessary duplicate documents. Use relative links and verify them.

### 12.3 Validation before commit

Run documentation checks appropriate to the repository:

- `git diff --check`.
- Check all relative Markdown links touched by the task.
- Check headings, tables, dates, SHAs, branch names, and CI run IDs for internal consistency.
- Search all updated documents for `BLOCKED`, `release`, `production`, `legal`, `compliant`, `ready`, `required`, `30 samples`, and confirm each occurrence is scoped correctly.
- Verify no application source files changed.
- Verify no generated personal recordings, API keys, manifests containing private data, benchmark payloads, or local secrets were staged.
- Review `git diff --stat` and the full diff before committing.

If the repository has a documentation linter or markdown-link checker, run it. Do not run costly app build/test pipelines solely for a documentation-only change; instead state that no code changed and point to the already verified code CI. If any tool is unavailable, report that fact.

### 12.4 Commit and push

Commit only after all checks pass. Use a message such as:

`docs: clarify DaiDai course project scope and evidence status`

Push only the new evidence branch. Record:

- Branch name.
- Commit SHA.
- Parent SHA.
- Files changed.
- Verification commands and outcomes.
- Confirmation that application code was not changed.
- Confirmation that protected branches were not modified.

If push fails, do not claim it was pushed. Provide the local commit and exact failure.

---

## 13. Final report to the Product Owner

Create a concise but complete English file:

`docs/project-evidence/course-project-scope-and-submission-status/COURSE_PROJECT_EVIDENCE_REFRAMING_REPORT.md`

It must report:

### A. Scope correction

Confirm that the evidence now describes an academic prototype/course submission, not a public product launch.

### B. Git provenance

List actual branches and SHAs after work, including parent SHAs.

### C. Documents updated

List created/updated documents and the most important change in each.

### D. Status reclassification

Show separate statuses for:

- Academic course submission.
- Automated technical verification.
- Live model-quality validation.
- Latest-commit native builds/device QA.
- Future public-distribution considerations.

Do not assign an overall submission `PASS` unless the actual course deliverable assets and rubric have been checked.

### E. Evidence gaps

List missing screenshots, video link, demo permissions, final PDF, live tests, native builds, or other items only when they are genuinely absent or unverified.

### F. Product Owner actions

Divide tasks into:

1. Must do for course submission (rubric-backed only).
2. Recommended but optional technical validation.
3. Deferred future public-release review.

### G. Verification

List exact commands, outputs, branch cleanliness, link-check status, and whether the new documentation commit was pushed.

The Agent's final message to the Product Owner must be in Vietnamese. It must summarize actual outcomes and explicitly mention anything not done. Do not use generic “all completed” language if evidence gaps remain.

---

## 14. Acceptance criteria — all must be satisfied

### Scope and framing

- [ ] The documentation clearly states DaiDai 2.0 is an academic course prototype and has not been publicly released, based on the Product Owner's clarification.
- [ ] Course submission status is separated from future public-release readiness.
- [ ] Google terms questions are not presented as an automatic course submission blocker.
- [ ] The documentation does not falsely claim that academic use is exempt or already approved.
- [ ] No public-launch or production-readiness claim is made.

### Evidence integrity

- [ ] All reported commit SHAs and CI associations are verified or labelled not independently verified.
- [ ] Automated/mock/live/human/device validation are clearly separated.
- [ ] No mock metric is described as live model quality.
- [ ] No older build is represented as a build of the latest commit.
- [ ] Missing evidence is labelled `NOT RUN`, `PENDING`, or `NOT VERIFIED`, as appropriate.
- [ ] AI assistance and student contribution are represented honestly.

### Course submission planning

- [ ] The course deliverable checklist is based on actual available course instructions.
- [ ] The intro video <=3 minutes and first-page placement requirement is preserved if it remains in the official instructions.
- [ ] Demo/implementation access and actual screenshots are addressed.
- [ ] No fabricated Colab link, demo link, video link, screenshot, result, or PDF is created.
- [ ] Missing items are converted into specific Product Owner actions.

### Repository safety

- [ ] No application source code was modified.
- [ ] No protected branch was changed or merged.
- [ ] No force-push or history rewrite occurred.
- [ ] All changed Markdown links are valid or explicitly marked as unresolved.
- [ ] `git diff --check` passes.
- [ ] Final diff has been reviewed.
- [ ] New evidence branch and commit provenance are recorded accurately.

---

## 15. Explicit prohibitions

Do not:

- Treat DaiDai as already launched or as a product currently serving the public.
- Tell the Product Owner to resolve every future-release issue before submitting the course project.
- Claim a legal exemption for an academic project.
- Claim Google has approved the current use case without an authoritative response.
- Add age verification, billing verification, geofencing, account restrictions, a server proxy, or other public-release controls.
- Change Gemini API provider/model strategy, One-Call defaults, feature flags, or app behavior.
- Enable `audio_one_call_enabled`; the supplied output reports it is OFF by default and this task must not change it.
- Run a live benchmark without the necessary user consent, secure credentials, corpus, and explicit authorization.
- Collect or commit private speech recordings, personal data, raw transcripts, API keys, or local manifests.
- Fabricate a 30-sample benchmark, human scores, model accuracy, performance improvement, or latency reduction.
- Make an app-store release or public deployment.
- Create the final course PDF, slide deck, or video as part of this task.
- Rewrite or delete historical evidence to hide earlier release-oriented wording.
- Claim the entire assignment is ready without inspecting the official rubric and all required assets.

---

## 16. Recommended execution sequence

Follow this sequence; do not skip directly to editing prose.

1. **Repository baseline:** verify current branch, working tree, remote refs, known SHAs, and CI run association.
2. **Course requirement audit:** locate official assignment/rubric/instructions in the repository. Extract only requirements actually present.
3. **Code-to-evidence audit:** verify the five correction groups and the mock/live/test status from source and logs.
4. **Document consistency audit:** inspect all 11 reports and the project evidence indices; list inaccurate or ambiguous framing before editing.
5. **Define the three-axis status model:** academic submission, technical validation, and future public-release considerations.
6. **Create the authoritative scope/status document:** write the new status overview and course checklist first.
7. **Update detailed evidence docs:** correct each document according to Section 7 while retaining technical substance and historical provenance.
8. **Update navigation docs:** README, index, and presentation evidence plan.
9. **Cross-document consistency pass:** search for inconsistent labels, incorrect claims, broken links, wrong SHAs, old build/run associations, and accidental statements that public release is the current goal.
10. **Git review and commit:** documentation-only diff, validation checks, commit, push new evidence branch.
11. **Final report:** create the English report and send a Vietnamese summary with exact status and remaining Product Owner actions.

If the repository or official course requirements are inaccessible, proceed with the evidence that is available, mark unknowns explicitly, and do not invent missing details. Do not ask the Product Owner to repeat information already stated in this prompt. Make reasonable documentation decisions within the scope above and report any genuine ambiguity.

---

## 17. Final instruction

The success condition is **not** “DaiDai is ready for public release.”

The success condition is:

> The repository contains a coherent, traceable, honest evidence package that explains DaiDai 2.0 as an academic course prototype; separates implemented work from mock/live validation; identifies the actual course submission assets and gaps; and defers future public-distribution questions to a clearly separate section without misrepresenting them as automatic barriers to the current academic submission.

Proceed carefully, inspect before editing, preserve all evidence, and report only what you can prove.
