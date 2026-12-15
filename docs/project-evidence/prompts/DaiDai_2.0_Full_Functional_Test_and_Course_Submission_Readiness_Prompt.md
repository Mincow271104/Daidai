# DaiDai 2.0 — Full Functional Regression Test & Course Submission Readiness Prompt

> **Execution type:** Verification-only / acceptance-test cycle / submission planning  
> **Primary objective:** Test the existing DaiDai 2.0 application as it currently exists, document what passed and failed, then produce a concrete Product Owner action plan for the course submission.  
> **Explicitly out of scope:** New features, UX upgrades, refactoring, product expansion, public launch, commercial release, and speculative future roadmap implementation.

---

## 0. Instructions to the Agent — Read Before Acting

You are operating as the implementation and QA agent for **DaiDai 2.0**, an academic course project / prototype. The Product Owner has explicitly decided:

1. **Do not implement upgrades now.** Do not start UX-P2, UX-P3, UX-P4, Priority C, or any other deferred feature package.
2. **Run one careful functional regression / acceptance-test round** against the existing application baseline. Test what can genuinely be tested in your current environment.
3. **After the test round, prepare a truthful, practical submission plan** explaining exactly what the Product Owner must still do to submit the project.
4. **Do not confuse automated tests with real user-interface, device, live-network, or model-quality tests.** Each evidence type must be labeled separately.
5. Preserve all existing work, branches, commits, project evidence, and user data.

Your task is not to make the app look more complete on paper. Your task is to establish its actual current state, expose any known gaps, and make the remaining submission work easy to execute.

### Non-negotiable rules

- Do not edit application source code under `src/`.
- Do not change `app.json`, `package.json`, lockfiles, Expo configuration, database schema, migrations, or production configuration.
- Do not modify existing automated test files or their expected results just to obtain a green test run.
- Do not install new dependencies unless they are already explicitly required by the current project setup. Do not change dependency versions.
- Do not fix product defects in this task. Reproduce, document, prioritize, and recommend the smallest next action only. The Product Owner has asked for a test-and-submission-planning cycle, not another implementation cycle.
- Do not implement UX-P2/P3/P4, Global UX Polish, Priority C extensions, or any new feature.
- Do not make public-release, Play Store, App Store, commercial deployment, or Google-terms clearance a requirement for this academic submission.
- Do not make external Gemini API calls, incur charges, upload real audio, or use any real API key unless an already-approved and explicitly available test configuration authorizes it. Default to offline, mocked, and local tests.
- Never print, copy, commit, or expose API keys, Bearer tokens, private audio, personal information, or credentials in logs, screenshots, reports, or Git diffs.
- Do not delete, reset, migrate, or overwrite the Product Owner's real local database or stored keys. Use isolated test databases, temporary fixtures, and disposable emulator profiles only.
- Do not manufacture screenshots, videos, successful outputs, timing measurements, user quotes, benchmark numbers, or test results.
- Do not call source inspection, TypeScript compilation, mocked tests, or a successful CI run a physical-device functional test.
- Do not call a mocked Gemini response a live Gemini result.
- Do not mark a test `PASS` unless the test was actually executed and the expected result was observed.
- If something cannot be run, state exactly why and mark it `NOT RUN`, `BLOCKED`, or `REQUIRES PRODUCT OWNER DEVICE ACTION`.
- Do not ask the Product Owner to make a series of decisions before doing the work. Proceed with the stated scope, preserve unresolved points in the final action plan, and ask for clarification only if a genuine technical blocker makes safe continuation impossible.

---

## 1. Project Identity, Scope, and Verified Baselines

### 1.1 Correct project framing

DaiDai 2.0 is an **academic course project / prototype** built for course demonstration, academic evaluation, and submission. It has not been publicly released and is not currently being prepared for public or commercial distribution.

Treat these as three separate reporting dimensions:

| Dimension | What it means | What this task must establish |
|---|---|---|
| Academic course project | Completeness and evidence for the course deliverable | What works, what can be demonstrated, and what submission assets remain |
| Technical validation | Automated, mocked, local-runtime, live-API, and physical-device verification | Exactly which checks were executed, on which commit, and with what result |
| Future public distribution | A separate future decision | Keep deferred; do not treat it as a blocker to the current course submission |

The Google Gemini API Terms assessment remains a preliminary future-distribution consideration. Do not state that DaiDai is approved for public release, and do not state that the unresolved public-distribution questions prevent the academic project from being submitted. Also do not infer a legal exemption for academic use. Keep the current task focused on the course prototype and actual course/institution requirements.

### 1.2 Required code baseline

The intended code baseline for this test round is:

- Repository: `https://github.com/Mincow271104/Daidai`
- Code branch: `fix/cloud-audio-benchmark-and-privacy-corrections`
- Expected source commit: `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994`
- Parent code commit: `fc118002a950f1c4a9602b97508eb7c4e6f06a33`
- Previously reported Ubuntu CI run: `49110636834` (`completed / success`) on `0bf3b16`
- One-Call audio mode: `audio_one_call_enabled = '0'` (OFF by default)

Before running tests:

1. Fetch/check the current remote refs.
2. Verify the branch name and exact `HEAD` SHA.
3. Record `git status --short --branch`, `git rev-parse HEAD`, `git log -1 --oneline`, and the remote URL (without exposing credentials embedded in URLs).
4. Confirm whether the worktree is clean.
5. If the branch head is not exactly `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994`, **do not silently switch branches or test an unknown newer snapshot**. Report the mismatch and only continue against the specified commit using a safe isolated worktree or a read-only checkout if available.
6. Never reset, force-push, rebase, merge, cherry-pick, or rewrite project history.

### 1.3 Existing evidence branches

The most recent course-evidence reframing branch is:

- `docs/course-project-evidence-reframing`
- Commit: `87f8c9339ef670e3f445d0f64ef95bcbd3fabc0c`
- Parent evidence commit: `823625b7e674389892b6ed8b6035bb6be5f889fb`

For new test/submission documentation, use a new documentation-only evidence branch:

- Proposed branch: `docs/course-submission-functional-test-pass`
- Base: `docs/course-project-evidence-reframing` at `87f8c9339ef670e3f445d0f64ef95bcbd3fabc0c`

First inspect whether the proposed branch already exists. If it exists, inspect its head and history before deciding how to proceed. Never overwrite an existing branch or commit. Create a new unique branch name only if necessary and record the reason.

**Branch restrictions:**

- Keep the application code branch unchanged.
- Do not merge any branch into `main`, `master`, `develop`, or another protected/default branch.
- Documentation changes belong only on the evidence branch.
- If you discover a test harness defect that prevents reliable execution, document it; do not patch the test harness in this task unless the change is strictly test-only, isolated, reviewed, and committed on a separate clearly named test branch. Prefer not to change test code at all for this pass.

---

## 2. What Has Already Been Tested — Do Not Misrepresent It

The code commit `0bf3b16` already has a reported automated test and static-check pass. The prior report states:

- `git diff --check`: PASS
- `npx tsc --noEmit`: PASS
- `npm test`: PASS
- `python tests/test_gpu_auth.py`: 7/7 PASS
- `python tests/test_gpu_server_concurrency.py`: 4/4 PASS
- `npx expo-doctor`: 21/21 PASS
- `npx expo install --check`: PASS
- `npx expo config --type public`: PASS
- GitHub Actions Run `49110636834`: completed / success

The `npm test` runner currently invokes the following groups in `tests/run_all_tests.mjs`:

1. Package 2 security suite (`tests/package2_security_test.mjs`)
2. Package 3 database, FSRS, offline quiz, and AI validation suite (`tests/package3_learning_test.mjs`)
3. Package 4 speech reliability and context-aware conversation suite (`tests/package4_speech_conversation_test.mjs`)
4. Package 5 analytics, backup, pronunciation history, and AI evaluation suite (`tests/package5_analytics_backup_eval_test.mjs`)
5. Stage E system integration (`tests/run_sit_all.mjs`, SIT-01 through SIT-08)
6. UX-P1 foundation, contrast, safe-area, and Settings readback suite (`tests/ux_p1_foundation_test.mjs`)
7. Gemini model fallback and error policy suite (`tests/gemini_model_fallback_test.mjs`)
8. Bilingual B1 foundation suite
9. Bilingual B2 UI localization suite
10. Bilingual B2 final hardening suite
11. Bilingual B3 AI localization suite
12. Bilingual B3 final hardening suite
13. Consolidated bilingual and core-functionality audit (`REC-01..18`, `LOC-01..10`, `AI-LOC-01..08`)
14. Cloud-Only Audio Pipeline and One-Call Optimization suite

The previous pass is useful evidence, but this task must **rerun the available suite on the exact source commit** and record fresh output and exit codes. A historical green CI run does not replace a fresh local test run. Conversely, if the environment cannot run a command, do not pretend it ran.

Important limitations already recorded:

- The Cloud Audio corrections tests use mocked fetch / fake clocks / synthetic sentinel values. They do not prove real Gemini audio quality.
- Benchmark CER/WER equal to zero on mocked echo fixtures proves metric/runner plumbing only.
- No live Gemini audio benchmark or human review corpus was recorded as completed.
- Native iOS/Android builds on `0bf3b16` were previously marked `NOT RUN`.
- Physical-device QA on `0bf3b16` was previously marked `NOT RUN`.
- Earlier native builds on parent commit `bed1028` or other older commits are historical evidence only; they do not validate `0bf3b16`.

Your report must preserve these boundaries.

---

## 3. Phase 0 — Pre-Test Safety and Environment Inventory

Complete this phase before running anything that could mutate local state.

### 3.1 Repository and environment checks

Record:

- Exact code branch and commit SHA.
- Worktree cleanliness and any pre-existing user changes.
- Node.js version and npm version.
- Python version and virtual environment status.
- Whether `node_modules` is present and whether dependencies match the lockfile.
- Expo CLI / EAS availability, without installing or upgrading tools.
- Whether Android emulator, iOS simulator, attached Android device, or attached iPhone is actually available.
- Whether a GPU server process is available locally and whether its test configuration is disposable.
- Whether local credentials are present only as a boolean fact (`AVAILABLE` / `NOT AVAILABLE`); never print their values.

### 3.2 Data-safety setup

- Use temporary directories and isolated SQLite test databases.
- Use synthetic API keys, synthetic user data, and mock audio fixtures for automated tests.
- If the app must be launched, use a disposable app data profile or emulator install. Do not wipe the Product Owner's personal app data.
- Do not export or upload any existing user backup.
- Do not run an actual Restore operation against the Product Owner's database.
- Do not invoke destructive UI actions against real entries. Use disposable test records and verify confirmation/cancel paths without destroying user data.

### 3.3 Environment limitation decision

Classify each testing environment as:

- `AVAILABLE AND USED`
- `AVAILABLE BUT NOT USED` (explain why)
- `NOT AVAILABLE`
- `BLOCKED BY CREDENTIAL / PERMISSION / DEVICE`

Do not infer device availability from an old build log.

---

## 4. Phase 1 — Fresh Automated Regression and Static Verification

Run these commands on the exact code baseline, in this order where practical. Preserve terminal output, exit code, timestamp, and environment metadata.

### 4.1 Main automated suite

```bash
npm test
```

This should invoke `tests/run_all_tests.mjs`, including Package 2–5, SIT, UX-P1, Bilingual B1–B3, the consolidated core audit, and Cloud Audio tests.

Record each suite separately where the runner output allows it. Do not report only one global PASS if an individual suite failed, was skipped, or did not execute.

### 4.2 Python tests

```bash
python tests/test_gpu_auth.py
python tests/test_gpu_server_concurrency.py
```

Record individual test totals and the actual process exit codes. These tests may use a stub/mock Whisper model; label that limitation.

### 4.3 TypeScript and Expo checks

```bash
npx tsc --noEmit
npx expo-doctor
npx expo install --check
npx expo config --type public
```

Do not change dependency versions or configuration to force a pass. If the current environment cannot execute an Expo check, mark it `NOT RUN` with the exact reason.

### 4.4 SIT tests as a separately traceable group

If `npm test` does not provide sufficiently granular output, also run:

```bash
npm run test:sit
```

The Stage E matrix must be reported for:

- SIT-01 Startup / notifications
- SIT-02 BYOK / quota / privacy
- SIT-03 Closed learning loop / FSRS / vocabulary consistency
- SIT-04 Conversation / AI Chat relevance and context
- SIT-05 GPU client / FastAPI integration / authentication / fallback
- SIT-06 Backup / restore / settings / data integrity
- SIT-07 Cross-screen store synchronization
- SIT-08 Offline AI evaluation contract

### 4.5 Test result rules

Use these statuses consistently:

- `PASS` — executed and all expected assertions passed.
- `FAIL` — executed and one or more assertions failed.
- `BLOCKED` — test execution attempted but could not proceed due to a concrete blocker.
- `NOT RUN` — not attempted.
- `REQUIRES PRODUCT OWNER DEVICE ACTION` — needs the Product Owner's physical device, account, permission, or human judgment.
- `NOT APPLICABLE` — the feature is not present in the verified code baseline; cite the source evidence supporting this classification.

Separate test method:

- `AUTOMATED — STATIC/SOURCE`
- `AUTOMATED — MOCKED`
- `AUTOMATED — LOCAL RUNTIME`
- `EMULATOR/SIMULATOR`
- `PHYSICAL DEVICE`
- `LIVE THIRD-PARTY API`
- `HUMAN REVIEW`

A static source assertion is not a runtime functional test. A test with mocked fetch is not a live network test. A simulator test is not physical-device QA.

---

## 5. Phase 2 — Build a Complete Feature Inventory Before Writing the Functional Test Matrix

Inspect the actual source on `0bf3b16`, not just old reports. Start with:

- `App.tsx`
- All six tab screens: `ConversationScreen.tsx`, `AiChatScreen.tsx`, `HomeScreen.tsx`, `VocabScreen.tsx`, `QuestScreen.tsx`, `FieldScreen.tsx`
- Navigation setup, stores, hooks, services, repositories, modals, and reusable components used by those screens
- `app.json`, `package.json`, `SETUP.md`, and the evidence index / feature inventory documents on the documentation branch
- Existing test files and current test output

Create an inventory of **all implemented user-facing functions and important shared services**. For every function, identify:

1. User entry point (screen, button, modal, tab, OS permission, or workflow).
2. Expected behavior as supported by the actual code and current project documentation.
3. Relevant source file/function/component.
4. Existing automated test coverage (test file and test ID, if available).
5. Whether runtime testing is possible in the current environment.
6. What evidence is needed for a course demo (real screenshot, screen recording, test log, or no separate evidence).

Do not list a planned feature as implemented. Do not infer behavior from a label alone. If a feature is ambiguous or not wired into the UI, mark it `SOURCE-VERIFIED BUT NOT USER-REACHABLE`, `PARTIALLY WIRED`, or `NOT VERIFIED`.

### 5.1 Required functional areas to inventory

At minimum, inspect and account for these areas, while allowing the source code to add or remove sub-items based on actual implementation:

**A. App startup and navigation**
- First launch / app boot behavior.
- Six-tab navigation and initial tab.
- Store hydration and persistence after tab switches / app relaunch.
- Safe-area and offline notice rendering.
- Startup notification response routing, if applicable.

**B. Home / Learning**
- Actual learning dashboard, summaries, due counts, actions, and any analysis or phrase workflows present.
- Tap/select Chinese sentence or term interactions.
- Add/save vocabulary flow where implemented.
- Offline or empty-state behavior.

**C. Conversation**
- Microphone permission, record, stop, cancel, silence / short recording, and error feedback.
- Speech-to-text / translation flow and expected response structure.
- Polite/Casual register if present.
- Context handling and follow-up turn behavior.
- Background Pass 2 persistence, session switching, new session, and session deletion.
- Save suggested vocabulary and session history.

**D. AI Chat**
- Flash and Reasoning modes if exposed.
- Text prompt / response lifecycle.
- Voice input / transcription if exposed.
- Response accordions (key vocabulary, culture, or other sections actually present).
- Positive / negative feedback and persistence.
- Save selected vocabulary.
- Session list, session switching, and deletion.
- API key / quota / network error recovery.

**E. Vocabulary**
- Communication and Domain scopes.
- Search and topic filtering.
- Existing filters (`all`, `mastered`, `due`, `favorites`) and whether each is actually reachable from UI.
- Favorite toggle and persistence.
- Vocabulary detail / contextual actions.
- Move topic / delete flows.
- Correct synchronization with FSRS and analytics.

**F. Quests / Practice**
- Communication vs Domain scope.
- Due count / quiz entry / no-due / empty states.
- Question rendering and answer validation.
- Wrong, timeout, and correct answer behavior.
- FSRS `Again`, `Hard`, `Good`, `Easy` behavior if exposed in the current build.
- Offline distractors and fallback/self-check mode.
- Exit quiz / return state.
- Analytics dashboard and its data consistency.
- Roleplay scenarios and custom scenario flows if reachable through this screen or a linked modal.

**G. Field / Domain**
- Select active field.
- Pin/unpin field if implemented.
- Custom field creation and reload persistence.
- Field/domain suggestions and add-to-vocabulary behavior.
- Correct `domain` scope and topic mapping.
- Empty state / failed AI suggestion behavior.

**H. Settings, BYOK, and shared modals**
- Add, test, reorder, rotate, and remove Gemini keys as supported by the actual UI.
- SecureStore migration and key persistence contract.
- Quota status / retry / model availability feedback.
- Local GPU URL/token configuration and status if user-reachable.
- App language setting and persistence.
- Notification time/toggle readback.
- Cloud Audio Disclosure acceptance, cancellation, re-prompt version behavior, and settings review entry point.
- Diagnostics visibility and privacy constraints, if exposed.

**I. Speech and pronunciation**
- Recorder permissions and lifecycle.
- Short recording cleanup and meaningful no-speech / uncertain-metering behavior.
- STT result display and error states.
- SpeakPractice playback, recording, result comparison, and history persistence.
- Native Feedback sample recording / transcription if reachable.
- Temporary versus persistent audio-file handling.
- Local GPU attempt and Gemini fallback only under safe mocked/local test conditions unless live testing is explicitly approved.

**J. Roleplay and learning support**
- Predefined scenarios.
- Custom scenario generation and save/list/start/delete, if implemented.
- Turn progression, answer selection, explanation, summary, and vocabulary save.
- Back/exit behavior.

**K. Analytics, backup, and persistence**
- Analytics counts and date windows.
- Backup export and file sharing.
- Backup validation / import / duplicate handling / restore rollback.
- API keys, GPU tokens, caches, and transient audio exclusion from backup.
- Database migration version and persistence across relaunch.

**L. Localization and AI output**
- Vietnamese and English UI language switching.
- All six tabs and shared modals after locale switch.
- Language consistency in AI prompts and result labels.
- Taiwanese Mandarin Traditional Chinese output, Pinyin, vocabulary fields, register and Taiwan Guardrails where implemented.
- Fallback behavior when translation or localization strings are missing.

**M. Notifications and OS integration**
- Permission granted / denied behavior.
- Toggle and time configuration.
- Notification schedule synchronization.
- Cold-start, foreground, and background tap routing where testable.
- Microphone permissions, file picker, Share Sheet, haptics, and text-to-speech as applicable.

**N. Privacy and failure recovery**
- No raw API key, Bearer token, transcript, translation, or private audio data in diagnostics.
- Network unavailable / timeout / 429 / malformed response / empty response behavior.
- Cancellation, session changes, and stale async result handling.
- Disclosure fail-closed behavior on database read error.

---

## 6. Phase 3 — Execute a Full Functional Test-Case Round

Use the inventory from Phase 2 to create a comprehensive matrix. Do not blindly copy a stale historical matrix. Update test steps to match the actual UI and source on `0bf3b16`.

### 6.1 Test-case format

Every test case must include:

| Field | Required content |
|---|---|
| Test ID | Unique stable ID, e.g. `APP-001`, `CONV-012`, `VOC-008` |
| Feature / user flow | Specific behavior being checked |
| Priority | `P0`, `P1`, `P2`, or `P3` with a short reason |
| Preconditions | State, fixture, locale, key availability, permission, or test data |
| Steps | Numbered, reproducible user or test actions |
| Expected result | Observable, objective behavior |
| Actual result | Exact observed output; no generic “works fine” |
| Test method | Automated / mocked / local runtime / simulator / physical / live API / human review |
| Status | Use the status definitions in §4.5 |
| Evidence | Log path, test name, screenshot filename, screen recording, commit, or blocker |
| Defect reference | Issue ID if failed or partially passed |

### 6.2 Coverage expectations

- Cover every implemented user-facing flow discovered in Phase 2.
- Include happy-path, empty-state, invalid-input, permission-denied, offline, loading, timeout/error, and recovery cases where relevant.
- Include data integrity checks for save, edit, delete, reload, scope separation, deduplication, and backup/restore.
- Include cross-screen consistency checks: Home ↔ Vocab ↔ Quests ↔ Field; Conversation ↔ AI Chat; session and locale changes; notification routing.
- Include accessibility/readability spot checks that can genuinely be verified in the available runtime.
- Avoid redundant cases. One test may cover more than one invariant only if its evidence clearly demonstrates all of them.
- Mark areas already covered by automated tests and whether those tests are mocked or real runtime.
- Identify functions that have source implementation but no meaningful automated or runtime test coverage.

### 6.3 Minimum coverage structure

Create test groups and assign all applicable cases:

- `APP` — startup, navigation, persistence, safe areas
- `HOME` — Home / Learning flows
- `CONV` — live conversation workflow
- `CHAT` — AI Chat workflow
- `VOC` — vocabulary and filters
- `QUEST` — quizzes, FSRS, analytics entry points
- `FIELD` — field/domain workflows
- `SET` — Settings, BYOK, disclosure, locale, notification settings
- `AUDIO` — recorder, STT, pronunciation, temporary file lifecycle
- `ROLE` — roleplay and scenario flows
- `BACKUP` — analytics, backup, restore, data safety
- `LOC` — Vietnamese/English localization and AI prompt locale
- `NOTIF` — notification scheduling and routing
- `SEC` — diagnostics, secrets, and privacy
- `GPU` — Local GPU discovery, authentication, error handling, fallback
- `XFLOW` — cross-screen and end-to-end scenarios

The matrix should be comprehensive enough to serve as a repeatable acceptance test, not just a short checklist. Use the actual feature inventory to determine the final number of cases. There is no need to inflate the count with meaningless one-line tests.

### 6.4 Runtime execution rules

If a simulator/emulator or device is available:

1. Build or launch only from the verified `0bf3b16` source baseline.
2. Prefer an already-supported development or preview workflow. Do not upgrade Expo or dependencies.
3. If a native build is necessary and the environment supports it without new credentials or risky config changes, run it and record exact build commit and artifact.
4. Use a disposable app profile and synthetic test data.
5. Capture genuine screenshots of key workflows with credentials masked and private content excluded.
6. Test both default and alternate app language if this can be done safely.
7. Test small-screen / larger font behavior only when an actual simulator/device setting is available.

If no emulator or device exists, do not simulate a physical test by reading source code. Complete the test case design and execute the automated/local portions, then create a clear Product Owner device checklist for what remains.

### 6.5 Live API / live audio restrictions

- Default state: **do not call Gemini live**.
- Do not run `benchmark-audio-pipeline.ts --live` unless a valid approved key, approved corpus, consent, and explicit test authorization are already available.
- Do not ask the Product Owner to provide a secret in chat or place one in a committed file.
- If a live test is unavailable, mark it `NOT RUN` and preserve the current truthful limitation.
- If one live call is already authorized, record exact model, date, task, request count, and whether it incurred cost, but never include secrets or private user audio in evidence.
- Do not use mocked CER/WER or fake latency as product quality claims.

### 6.6 Destructive actions and test data

Test delete/cancel/restore cases only with disposable records. For destructive UI flows:

- Verify that a confirmation appears where it is implemented.
- Verify Cancel leaves test data unchanged.
- Verify Confirm removes only the disposable test item.
- If no confirmation currently exists, record the actual behavior as a defect or UX gap; do not implement a new dialog now.
- Verify backup restore rollback and duplicate behavior using isolated temporary databases only.

---

## 7. Phase 4 — Defect Triage Without Implementing Fixes

For every failing, partially passing, or untestable case:

1. Assign an issue ID (`TEST-001`, etc.).
2. Classify severity:
   - `P0 — Critical`: data loss, credential/privacy exposure, app cannot start, major corruption.
   - `P1 — High`: core task blocked, recording/translation/learning flow unusable, severe incorrect behavior.
   - `P2 — Medium`: important workflow works with workaround or a non-core screen issue.
   - `P3 — Low`: cosmetic, wording, or minor usability issue.
3. State whether it affects:
   - Course demonstration / submission.
   - Automated or technical validation.
   - Only optional polish / future product quality.
4. Record exact reproduction steps and source location if known.
5. Distinguish a confirmed defect from an environment limitation or unverified behavior.
6. Recommend the smallest corrective action and its risk, but do not implement it.
7. Do not silently defer P0/P1 defects. Highlight them in the top-level report and recommend whether the affected feature should be excluded from the demo until fixed.

If all tests pass, still report the untested boundaries; do not claim the application is bug-free.

---

## 8. Phase 5 — Produce the Course Submission Evidence and Action Plan

After completing the test round, determine exactly what the Product Owner still needs to do to submit DaiDai 2.0. The plan must be practical, ordered, and traceable to test evidence.

### 8.1 Re-read course submission evidence

Use the existing evidence files, especially:

- `docs/project-evidence/course-project-scope-and-submission-status/COURSE_PROJECT_SCOPE_AND_SUBMISSION_STATUS.md`
- `docs/project-evidence/course-project-scope-and-submission-status/COURSE_PROJECT_EVIDENCE_REFRAMING_REPORT.md`
- `docs/project-evidence/final-submission/ENGLISH_PRESENTATION_EVIDENCE_PLAN.md`
- `docs/project-evidence/final-submission/Project_Evidence_Index.md`
- Existing package implementation/test reports, bilingual audit reports, device QA checklists, and `FINAL_PROJECT_PROPOSAL_PUBLIC.md`

The official assignment handout is not known to be stored in the repository. Do not claim to have verified course requirements against the original handout unless you actually locate and read it. Label requirements as:

- `CONFIRMED FROM OFFICIAL COURSE HANDOUT` — only if the original handout is available and inspected.
- `RECORDED IN EXISTING PROJECT EVIDENCE` — supported by the current evidence archive.
- `PRODUCT OWNER MUST VERIFY` — not supported by a primary course source.

In particular, preserve the current project records about the English Project Presentation PDF, the <= 3-minute YouTube introduction/demo link on page 1, implementation/demo link and access permissions, project objective/models, real screenshots, project process/prompts/results, AI assistance disclosure, reflection, and recorded rubric categories. Do not present rubric percentages or penalty rules as official unless the original handout confirms them.

### 8.2 Decide which tested features are safe to demonstrate

Build a **Demo Feature Readiness Table**:

| Feature / user story | Test status | Runtime/device evidence | Demo recommendation | Risk / limitation |
|---|---|---|---|---|

Classify each feature as:

- `READY TO DEMONSTRATE` — tested on an actual runnable app or supported by adequate real evidence.
- `DEMONSTRATE WITH DISCLOSURE` — core behavior exists and has automated/mock evidence, but a runtime/live boundary remains.
- `DO NOT DEMONSTRATE YET` — a confirmed serious defect or missing runtime evidence makes the demonstration unreliable.
- `NOT PART OF THE DEMO` — optional feature not needed for the course story.

Do not choose features merely because they are technically impressive. Prefer a short, coherent, verified story that demonstrates the project's practical value.

### 8.3 Genuine screenshot checklist

Create a specific Product Owner screenshot capture list based on the final test matrix. At minimum, consider actual app captures of:

- Home / Learning screen.
- Conversation workflow and a genuine translated result (mask private content).
- AI Chat result showing an actual feature/mode supported by the app.
- Vocabulary list with meaningful saved entries / filtering.
- Quest or FSRS practice flow.
- Field / Domain learning workflow.
- Settings and language selection, with all keys masked.
- Cloud Audio Disclosure screen only if it is relevant to the demo story.
- Analytics / backup only if the feature is reachable and the output can be shown with real sample data.

For each requested screenshot, specify:

- Screen / state to capture.
- Exact navigation steps.
- Test data needed.
- Expected visible elements.
- Privacy precautions.
- Suggested filename.
- Whether the screenshot has already been genuinely captured or is still `PENDING PRODUCT OWNER ACTION`.

Never use design mockups, source-code screenshots, placeholder assets, generated UI, or fabricated outputs as substitutes for app screenshots.

### 8.4 Demo video plan (target <= 3 minutes, subject to handout confirmation)

Create a concise demo video shot list and script outline with time ranges. Use only features classified `READY TO DEMONSTRATE` or `DEMONSTRATE WITH DISCLOSURE`.

Include:

- Opening: project name, course context, student objective.
- Problem / intended learners and Taiwan Mandarin use case.
- A coherent end-to-end app walkthrough.
- One or two distinctive features backed by actual test evidence.
- A brief closing statement on project value and honest limitations.

The plan must state exactly which screens to open and which actions to perform. Do not write dialogue claiming a live API result if only mock tests exist. Do not claim measured accuracy or latency unless a real valid benchmark supports it.

The video itself must remain unrecorded until the Product Owner captures it. Do not invent a YouTube URL or state that a video has been uploaded.

### 8.5 English Project Presentation PDF outline

Create a slide/page planning outline for the English PDF, aligned with the recorded course requirements and actual tested evidence. Possible structure (adapt as necessary):

1. Cover page with project title, course/student metadata, and verified <= 3-minute video link if required.
2. Problem statement, target learners, and project objective.
3. DaiDai architecture / technologies / models and services actually used.
4. Main user journeys and application functionality.
5. Implementation process and important engineering decisions.
6. Functional testing methodology and verified test results.
7. Genuine application screenshots and demo evidence.
8. AI assistance disclosure and student contribution.
9. Challenges, limitations, reflection, and future work.
10. Repository / implementation link, access instructions, and references.

For every planned page/slide, identify its evidence source, what the Product Owner must provide, and which statements must be qualified. Do not create the final PDF in this task unless separately instructed. The deliverable here is the detailed content and evidence plan.

### 8.6 GitHub and submission links

Prepare explicit links to:

- Repository: `https://github.com/Mincow271104/Daidai`
- Exact code branch and commit: `fix/cloud-audio-benchmark-and-privacy-corrections` @ `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994`
- Evidence branch: `docs/course-project-evidence-reframing` @ `87f8c9339ef670e3f445d0f64ef95bcbd3fabc0c` (or the new test evidence branch once committed)
- Relevant CI run `49110636834` and the fresh run, if any
- Project proposal / implementation documents needed by the evaluator

Verify branch visibility and link permissions if the available GitHub environment supports it. Do not expose private credentials. Do not assume the repository default branch contains the latest code branch.

### 8.7 AI assistance and student contribution

Use the existing `AI_ASSISTANCE_AND_STUDENT_CONTRIBUTION.md` as a basis, but verify it against the actual history and work logs. Clearly distinguish:

- Product Owner / student responsibilities: project idea, goals, product decisions, requirements, review/acceptance, testing decisions, evidence capture, and final academic explanation.
- AI-assisted work: code generation/refactoring, test assistance, technical audits, documentation drafts, and prompt-based iteration as actually evidenced.
- Student understanding: the student must be able to explain the architecture, main flows, constraints, test methods, failures, and design decisions during the presentation.

Do not exaggerate independent student coding or conceal material AI assistance. Flag any course-specific AI policy item that needs Product Owner confirmation.

---

## 9. Submission Timeline and Priority Plan

Use the recorded deadline **December 21, 2026 before 23:59 Asia/Taipei** as the working deadline, but mark it `RECORDED IN EXISTING PROJECT EVIDENCE` until compared with the official handout.

Build an actionable schedule from the current date of execution. If running this prompt on December 15, 2026, use the following planning frame and adjust only where actual test results require it:

| Date / window | Priority | Work | Deliverable / Definition of Done |
|---|---|---|---|
| Dec 15 | P0 | Verify baseline, run fresh automated suites, complete test inventory and functional test matrix | Test results with exit codes, failures, and untested areas recorded |
| Dec 16 | P0 | Execute available emulator/device workflows; complete required manual checklist | Genuine runtime evidence or explicit PO device tasks |
| Dec 17 | P0 | Capture genuine screenshots and finalize demo story | Screenshot index, privacy review, tested demo sequence |
| Dec 18 | P0 | Record and upload <=3-minute intro/demo video if confirmed required | Verified video URL and access setting |
| Dec 19 | P0 | Draft and assemble English Project Presentation PDF | Complete draft with sources and genuine images |
| Dec 20 | P0 | Final quality review: facts, links, AI disclosure, PDF layout, rubric cross-check | Submission candidate and completed checklist |
| Dec 21 | P0 | Final file/link verification and submission before recorded deadline | Submitted artifact and proof of submission, only after Product Owner actually submits |

If the schedule is no longer current at execution time, recalculate from the real current date. Do not pretend the dates are future if they have passed. Do not schedule work asynchronously; provide the completed plan in the current run.

Separate:

- `MUST DO FOR SUBMISSION`
- `RECOMMENDED BEFORE DEMO`
- `OPTIONAL TECHNICAL VALIDATION`
- `DEFERRED FUTURE PRODUCT WORK`

Do not place Google Terms public-distribution review, Play Store publishing, cloud sync, F0 DSP, UX-P2/P3/P4, or 30-sample live audio benchmark under `MUST DO FOR SUBMISSION` unless the official course handout explicitly requires them.

---

## 10. Required Deliverables on the Evidence Branch

Create a new evidence branch from the verified latest course-evidence branch and write documentation only. Create the following Markdown files in a clearly named folder, for example:

`docs/project-evidence/course-submission-functional-test-pass/`

### 10.1 `FULL_FUNCTIONAL_REGRESSION_TEST_PLAN.md`

Must include:

- Verified code baseline and test environment.
- Feature inventory summary.
- Full test-case matrix with IDs, preconditions, steps, expected results, and test method.
- Links to existing automated test coverage.
- Cases that require simulator/physical device/live API/human review.

### 10.2 `FULL_FUNCTIONAL_REGRESSION_TEST_RESULTS.md`

Must include:

- Actual date/time and commit tested.
- Commands executed with exit codes.
- Suite-level results and exact totals.
- Test case status summary.
- Defect register, blockers, and reproducible steps.
- Evidence pointers and limitations.
- Explicit statement that test completion does not imply “bug-free”.

### 10.3 `PRODUCT_OWNER_MANUAL_DEVICE_TEST_CHECKLIST.md`

Must include:

- Only tests that genuinely require Product Owner action or physical devices.
- Android and iOS steps separately where different.
- Precondition, step-by-step actions, expected result, privacy precautions, and pass/fail field.
- A small set of high-value end-to-end scenarios first.
- No duplicate checklist for already executed automated tests unless the device test proves a separate property.

### 10.4 `DEMO_FEATURE_READINESS_AND_SCREENSHOT_SHOTLIST.md`

Must include:

- Tested features that are safe to demonstrate.
- Features to demonstrate only with limitation disclosure.
- Features to avoid in the demo.
- Screenshot capture instructions and suggested filenames.
- All screenshot status fields set truthfully (`CAPTURED`, `PENDING`, `NOT APPLICABLE`).

### 10.5 `COURSE_DEMO_VIDEO_SCRIPT_AND_SHOTLIST.md`

Must include:

- Video outline with timestamps totaling no more than 3 minutes if that limit is confirmed or retained as a recorded requirement pending confirmation.
- Narration outline in English.
- Exact app actions / screen transitions.
- Which claims are supported by tests.
- Warnings against fake/live-metric claims.
- YouTube upload/link checklist (URL remains `PENDING` until real upload).

### 10.6 `COURSE_SUBMISSION_ACTION_PLAN.md`

Must include:

- Exact remaining work for the Product Owner, in priority order.
- A realistic Dec 15–21 schedule if still applicable.
- Dependencies and estimated effort bands (e.g. short / medium / long; do not promise completion times).
- What can be done in parallel versus must happen in sequence.
- Required assets and where to save them.
- Risks that could threaten submission.
- Final submission-day checklist.

### 10.7 `COURSE_SUBMISSION_READINESS_REPORT.md`

Must include an executive summary with three separate verdicts:

1. **Application / technical status** — based on exact fresh tests.
2. **Functional demo readiness** — based on runtime/device evidence, not only code tests.
3. **Submission package readiness** — PDF, video, screenshots, links, AI disclosure, and course-rule verification.

Use only these readiness labels:

- `READY`
- `READY WITH DISCLOSED LIMITATIONS`
- `NOT READY — ACTION REQUIRED`
- `NOT VERIFIED`

The report must state exactly what the Product Owner should do next, not simply say “continue testing”.

### 10.8 Update existing navigation documents

Update, with minimal changes and without erasing history:

- `docs/project-evidence/README.md`
- `docs/project-evidence/final-submission/Project_Evidence_Index.md`
- `docs/project-evidence/final-submission/ENGLISH_PRESENTATION_EVIDENCE_PLAN.md`
- `docs/project-evidence/course-project-scope-and-submission-status/COURSE_PROJECT_SCOPE_AND_SUBMISSION_STATUS.md`
- The appropriate issue register / changelog, if one exists for this evidence series.

Add links to the new test-pass folder and keep previous historical snapshots clearly labeled. Do not bulk-rewrite old historical implementation records just to make them match the latest status.

---

## 11. Final QA of the Documentation Work

Before committing:

1. `git diff --check` must pass.
2. Verify all relative Markdown links in the newly created/modified docs resolve on disk.
3. Verify all file paths and commit SHAs are real and point to the intended branch/commit.
4. Verify the test report contains no `PASS` claims for `NOT RUN` or source-only checks.
5. Verify no mock output is described as a live model result.
6. Verify no screenshot or video is described as captured/uploaded unless the real file/link exists.
7. Verify no secrets, raw API keys, Bearer tokens, private transcripts, or personal audio appear in the documentation or Git diff.
8. Verify the app source and test harness were not modified in this documentation-only task.
9. Verify no future public-release requirement is misclassified as a course-submission must-do.
10. Verify the submission checklist does not overstate unverified course instructions.
11. Preserve all previous reports and branch history.

If a check fails, correct only the documentation created in this task and rerun the check. Do not change app code to fix documentation QA.

---

## 12. Commit and Push Rules

- Commit only the evidence documentation changes to the dedicated evidence branch.
- Do not commit temporary logs, raw test artifacts containing private information, app databases, audio samples, API keys, `.env`, or build caches.
- Do not push application source changes.
- Do not merge any branch.
- Record the evidence branch name, commit SHA, parent SHA, and file list.
- If GitHub push is not available, leave the work in the local branch and state that it was not pushed; never claim success.

---

## 13. Final Response Required to the Product Owner

At the end, respond in Vietnamese. Be specific and concise enough to be actionable, but include all important results.

### A. What has actually been retested?

- Exact source commit.
- Fresh automated test suite result.
- Python / TypeScript / Expo checks.
- Simulator / physical device status.
- Live API status.
- Any test failures or blocked areas.

### B. What works and what does not?

- Summarize by the six tabs and major shared workflows.
- Separate automated-only from runtime-verified behavior.
- Highlight P0/P1 defects first.
- Identify areas that remain unverified.

### C. What does the Product Owner need to do to submit?

Give a numbered, prioritized checklist with:

1. Required action.
2. Exact asset or proof to produce.
3. Where it should be saved.
4. Dependency / prerequisite.
5. Whether it is genuinely mandatory or only recommended based on the available course evidence.

### D. Submission plan

Provide the execution schedule through the recorded deadline, updated for the actual execution date. Include screenshot capture, demo recording, English PDF, link permissions, AI disclosure, final review, and submission proof.

### E. Branch / commit information

Report exact evidence branch and commit SHA; confirm no app source was changed and no protected branch was merged.

### F. Download / navigation links

Link the new evidence reports and point to the evidence branch. Do not link to paths that do not exist.

### G. No false completion statement

Do not say DaiDai is “fully tested”, “bug-free”, “production-ready”, or “ready to publish”. The correct final status must reflect actual test execution and remaining course assets.

---

## 14. Definition of Done for This Task

This task is complete only when all applicable items below have been addressed:

- [ ] Verified source branch and exact commit SHA.
- [ ] Fresh `npm test` run attempted and suite-level results recorded.
- [ ] Python test suites attempted and results recorded.
- [ ] TypeScript and Expo checks attempted and results recorded.
- [ ] Stage E SIT-01..08 results accounted for.
- [ ] Feature inventory created from actual source.
- [ ] Full functional test-case matrix created for all implemented user-facing areas.
- [ ] All tests that can safely run in the current environment were executed.
- [ ] Remaining emulator/device/live/human tests clearly marked and converted into a Product Owner checklist.
- [ ] Failures and product risks triaged without implementing fixes.
- [ ] Demo feature readiness table created.
- [ ] Genuine screenshot shotlist created.
- [ ] <=3-minute video shotlist/script prepared subject to official requirement confirmation.
- [ ] English PDF content/evidence outline prepared.
- [ ] AI assistance/student contribution verification included.
- [ ] Product Owner action plan and deadline schedule prepared.
- [ ] Evidence docs committed to a documentation-only branch.
- [ ] Markdown links, `git diff --check`, privacy, and branch-safety checks passed.
- [ ] Final Vietnamese report states exact status without exaggeration.

**Stop after this acceptance-test and submission-planning cycle. Do not proceed into feature implementation or UX upgrades.**
