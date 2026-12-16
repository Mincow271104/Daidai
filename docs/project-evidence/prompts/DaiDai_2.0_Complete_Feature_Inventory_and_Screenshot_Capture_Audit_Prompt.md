# DaiDai 2.0 — Complete Feature Inventory, Functional Surface Audit & Screenshot Capture Plan

**Task type:** Read-only product/codebase audit + documentation-only evidence update  
**Primary objective:** Discover and count every implemented DaiDai 2.0 function, including small features and sub-features, then produce an actionable screenshot and demo capture plan for the university project submission.  
**Project context:** Academic course prototype. DaiDai 2.0 has not been publicly released and is not being prepared for commercial distribution.  
**Repository:** `Mincow271104/Daidai`  
**Known recent code baseline:** `fix/ai-latency-field-suggestions-reliability` @ `bbe91095b837626d1a3a1f9a72cda1995efeff8f`  
**Known recent evidence branch:** `docs/ai-latency-field-suggestions-fix-evidence`  
**Important:** Verify remote branch heads and CI status before selecting the final audit baseline. Do not blindly assume the known commit is still the newest valid code.

---

## 0. Mission and Expected Outcome

Perform an exhaustive, evidence-based inventory of DaiDai 2.0. The Product Owner needs to know exactly:

1. How many distinct user-facing functions the application actually contains.
2. How many smaller capabilities, sub-functions, interactions, screens, modals, settings, and functional flows exist inside those functions.
3. Which functions are implemented and reachable in the app, which are only partially implemented, which are hidden/internal, which are experimental or disabled, and which are only mentioned in plans but do not exist in working code.
4. Which functions have automated-test evidence, which have live API evidence, which have physical-device evidence, and which have not been tested in the relevant environment.
5. Exactly what the Product Owner should photograph or screen-record for the course PDF and the required YouTube demo.
6. How to cover the largest number of important functions with the smallest practical set of genuine screenshots, while retaining optional screenshots for small features that deserve separate proof.

This is **not** a feature-development task. It is an inventory and evidence-planning task. Do not add features, redesign screens, fix bugs, refactor code, change prompts, change model routing, or alter application behavior during this task.

The result must be specific enough that a non-programmer Product Owner can follow the capture instructions without guessing where a feature is located or what state must be visible.

---

## 1. Resolve the Exact Audit Baseline Before Scanning

### 1.1 Repository and branch checks

At the beginning, record:

- Repository root and remote URL.
- Current branch and current HEAD.
- Working-tree status (`git status --short`).
- Remote branches relevant to recent code work.
- Latest code commit that has a completed, successful GitHub Actions CI run.
- Latest Reasoning hotfix branch/commit, if one has been created after `bbe9109`.
- Latest evidence branch and its HEAD.

Inspect the remote state. The previous known code baseline is `bbe91095b837626d1a3a1f9a72cda1995efeff8f`, but a later AI Chat Reasoning verification/fix task may have created a newer branch. Search for it and inspect its commit and CI before deciding which version represents the current candidate.

### 1.2 Baseline selection rules

Use this priority:

1. If a newer Reasoning fix commit exists, has been pushed, and its relevant CI has completed successfully, use that commit as the primary candidate baseline. Also compare it with `bbe9109` to identify what changed.
2. If a newer branch exists but CI is pending or failed, do not call it verified. Audit it as an unverified candidate and use `bbe9109` as the last verified baseline unless the Product Owner explicitly says otherwise.
3. If no newer code fix exists, use `bbe9109` as the latest known verified baseline and prominently mark the known AI Chat Reasoning partial-answer regression as **pending verification / known issue under investigation**. Do not label Reasoning fully accepted merely because automated tests pass.
4. Do not use `master` or an older branch simply because it is the default branch.

Record full 40-character SHAs, not only abbreviated hashes. Record the relevant CI run URL and status. Do not state that a code commit is tested unless the test run actually references that commit.

### 1.3 Preserve work

- Do not reset, rebase, force-push, merge, cherry-pick, or overwrite any branch.
- Do not modify `main`, `master`, or `develop`.
- Do not modify `FINAL_PROJECT_PROPOSAL.md` or any private/untracked owner document.
- Do not change application code or tests.
- Keep the audit read-only with respect to application source.
- Documentation may be added on a new evidence-only branch after all inspection is complete.

If the working tree is dirty, do not discard or overwrite anything. Record the dirty state and use read-only inspection or a separate worktree if needed.

---

## 2. What Counts as a Function — Use a Strict Counting Method

The Product Owner wants both major and minor functions counted. Do not report only six tabs, and do not inflate the total by counting every label or repeated button as a separate feature.

Use a four-level hierarchy:

### Level 1 — Product Capability Area

A broad functional domain, usually associated with a main tab or shared system area. Examples may include Home, Conversation, AI Chat, Vocab, Quests, Field, Settings, and shared application services. Determine the actual areas from the current app code; do not assume this example list is exhaustive or final.

### Level 2 — Distinct User-Facing Feature

A capability that a user would reasonably recognize as doing a distinct job. Examples:

- Paste text for analysis.
- Record speech for analysis.
- Translate a two-party conversation.
- Ask the AI tutor a question.
- Save an AI-generated phrase to a vocabulary scope.
- Search or filter vocabulary.
- Review a due vocabulary item.
- Export or restore a backup.

Each distinct L2 feature gets one unique stable ID, such as `HOME-01`, `CHAT-02`, `VOC-03`, or `SET-01`.

### Level 3 — Sub-feature / Behavior / Mode

A meaningful variant, branch, or smaller behavior that should be counted separately from its parent but should not inflate the number of major features. Examples:

- Flash versus Reasoning mode.
- Me versus Partner speaker.
- Polite versus Casual register.
- Communication versus Domain vocabulary scope.
- Due versus Not Due filtering.
- Again / Hard / Good / Easy FSRS ratings.
- Cache hit versus live refresh.
- English versus Vietnamese interface language.
- Retry, cancel, error, empty, and loading states where these are meaningful user-visible behaviors.

Give each L3 item a parent L2 ID and a unique child ID, such as `CHAT-02a`.

### Level 4 — UI Control / Interaction Detail

Buttons, chips, tabs, toggles, text inputs, icons, menu items, cards, and other small controls. Inventory them in a separate control list, but **do not count every control as a separate L2 feature**. A control may be important enough to warrant a screenshot if it demonstrates a meaningful capability, privacy control, or configuration.

### Counting rules

- Report separate totals for L1, L2, L3, and L4.
- The headline “number of features” must mean the number of distinct L2 user-facing features. Never combine L2, L3, and L4 into one unexplained total.
- Also report the number of distinct user-visible screens, modal/sheet/dialog surfaces, user task flows, background/system capabilities, AI workflows, and settings/configuration controls.
- A capability repeated in two screens is one L2 feature with multiple entry points unless the user outcome is genuinely different.
- A single screen can contain many L2 features.
- A single button that triggers a distinct task can represent an L2 feature; decorative controls do not.
- Do not count the same behavior twice because it has multiple handlers or is tested by multiple suites.
- Count meaningful modes as L3 when they share the same overall user goal but behave differently. Promote to L2 only when they solve a genuinely distinct user task.
- Do not count a dormant, disabled, unreachable, obsolete, or planned feature as a working L2 feature. List it separately with its true status.
- If a feature cannot be understood or confirmed from source code, mark it `UNCONFIRMED` and explain what evidence is missing.

The report must include a short explanation of the counting method so the Product Owner can defend the totals to the instructor.

---

## 3. Exhaustive Source-Code Scan — Do Not Stop at the Main Screens

Scan the actual selected code baseline comprehensively. Use code references and line numbers in the inventory.

### 3.1 App entry, routing, and all visible surfaces

Inspect at least:

- `App.tsx` and all navigation/tab configuration.
- Every file under `src/screens/`.
- Every file under `src/components/`.
- Nested modal, sheet, dialog, popover, context-menu, confirmation, and overlay components.
- Components that are only opened through a long press, card tap, header icon, floating action button, or secondary menu.
- All conditional rendering paths, feature flags, permission gates, and role/language-dependent UI.
- All navigation routes and deep links that lead to user-visible features.

Build a complete screen/surface map. Include secondary screens and modal surfaces, not just bottom tabs.

### 3.2 Every interactive control

Search and inspect all meaningful:

- `onPress`, `onLongPress`, `onSubmit`, `onChange`, `onValueChange`, and equivalent handlers.
- Pressable, Touchable, Button, TextInput, Switch, segmented controls, chips, tabs, icon buttons, menu rows, and card actions.
- `Alert.alert`, confirmation prompts, toast notifications, banners, and inline error states.
- Refresh, retry, cancel, clear, copy, share, export, import, restore, delete, pin, bookmark, save, move, and feedback actions.
- Form validation, input limits, empty states, disabled states, and destructive-action confirmation behavior.

Create a UI control inventory (Level 4) linked to its parent Level 2 feature. For each control, identify:

- Visible label or icon meaning.
- Screen/modal location.
- Handler function.
- Downstream service/store/database action.
- Whether the control is reachable in the selected build.

Do not infer behavior from the label alone. Follow the handler into the actual implementation.

### 3.3 Services, AI workflows, and network calls

Inspect all relevant files under:

- `src/services/`
- `src/services/ai/`
- `src/hooks/`
- `src/store/`
- `src/utils/`
- `src/constants/`

Map every user-facing AI or network operation to:

1. UI entry point.
2. Screen handler.
3. Exported service function.
4. Prompt builder and response schema, if applicable.
5. Gemini task profile/model routing, if applicable.
6. Validator/guardrail and result transformation.
7. Cache/local fallback behavior.
8. Persistence or state update.
9. User-visible success/error/loading state.
10. Relevant automated tests and live/device evidence.

Inventory every AI capability even if it is indirectly called through another service. Distinguish:

- Direct Gemini calls.
- Multi-pass AI workflows.
- Speech-to-text / audio-to-text operations.
- Text analysis and translation.
- Local-first lookups and offline fallback.
- AI-generated quizzes or roleplay.
- AI-generated suggestions.
- Background enrichment / Pass 2 tasks.
- AI-assisted diagnostics/evaluation tooling that is developer-only rather than user-facing.

Do not claim a model was used successfully merely because it appears in a candidate model catalog. Identify model selection/fallback behavior separately from actual model use evidenced by a live run.

### 3.4 Database, stores, and local learning behavior

Inspect:

- `src/database/` including schema, migrations, and repository functions.
- `src/store/` state and persistence.
- FSRS scheduling and due predicates.
- Vocabulary deduplication, category/scope/topic associations, and history.
- Conversation/session/message persistence.
- AI Chat history and feedback persistence.
- Backup/export/import/restore/checksum logic.
- Analytics aggregation.
- Local cache and offline phrase lookup.
- Notifications and reminder scheduling.

Inventory the user's actual data-management capabilities, not merely the fact that SQLite is present.

### 3.5 OS/native capabilities and permissions

Inspect actual usage and configuration for:

- Microphone and audio recording.
- Playback / TTS / speech output.
- Clipboard read/write.
- Share Sheet.
- Document Picker / file system.
- SecureStore and API key management.
- Local notifications / scheduled reminders.
- Haptics.
- App lifecycle, background tasks, and cleanup.
- Network connectivity checks.
- iOS and Android platform-specific behavior.

For every such capability, report if it is implemented in code, whether it has been tested on a physical device, and which screenshot/video could prove it.

### 3.6 Settings and configuration

Inspect all settings, key-management screens, language controls, model/AI toggles, privacy disclosures, diagnostics, backup settings, notification settings, and any legacy GPU/local-server controls.

Separate:

- Functional settings currently used by the running app.
- Settings that are visible but have no connected behavior.
- Deprecated or legacy settings.
- Feature flags currently OFF.
- Experimental functionality not suitable for a course demo.

Never recommend demonstrating a setting as functional unless its current handler and runtime behavior have been verified.

### 3.7 Constants, predefined content, and built-in learning material

Inspect all relevant constants/data collections, including (but not limited to):

- Fields/domains.
- Offline phrases.
- Roleplay scenarios.
- Vocabulary/topic categories.
- Default prompts.
- Quiz templates and distractor pools.
- Localization strings.

Distinguish content assets (preloaded data) from interactive features. Count a content collection as a capability only when a user can actually use it in a meaningful workflow. Report how many built-in categories/scenarios/options exist where useful, but do not confuse a data-row count with a feature count.

---

## 4. Build a Complete Feature Inventory

Create one canonical feature inventory. Each Level 2 row must include the following fields:

| Field | Required content |
|---|---|
| Feature ID | Stable unique ID, e.g. `HOME-01` |
| L1 Capability Area | Main functional domain |
| L2 Feature Name | Clear user-facing feature name |
| Purpose | What problem/task it solves |
| Entry Point | Exact screen, button, card, menu, or modal path |
| User Steps | Short sequence a user follows |
| L3 Sub-features | Child IDs and meaningful variants |
| UI Components | Relevant screen/component names |
| Handler / Service | Exact function names |
| Data / Persistence | Tables, store, cache, or local-only state affected |
| Network / AI | Local, offline, Gemini, native, or mixed |
| Reachability | Reachable / gated / hidden / disabled / developer-only |
| Implementation Status | See status vocabulary below |
| Test Evidence | Exact test ID/file and whether mock/live/device |
| Runtime Evidence | Physical device, simulator, workstation live API, or not run |
| Known Limitation | Specific known issue or limitation |
| Screenshot IDs | Which capture proves the feature |
| Code Reference | File path and exact line ranges |

### 4.1 Status vocabulary — use exactly

- `IMPLEMENTED — USER REACHABLE`: source implementation exists and the feature can be reached through the normal UI; runtime acceptance may still be pending.
- `IMPLEMENTED — DEVICE VERIFIED`: user-visible workflow was actually run on a physical device and the result is documented.
- `IMPLEMENTED — AUTOMATED/MOCK VERIFIED`: automated tests cover the behavior but network/OS/UI may be mocked.
- `PARTIALLY IMPLEMENTED`: some required behavior exists but one or more important steps are missing or broken.
- `VISIBLE BUT UNWIRED`: UI exists but the relevant action is not connected to a working handler.
- `HIDDEN / INTERNAL`: not normally reachable by a regular app user.
- `DISABLED / FEATURE FLAG OFF`: code exists but current app configuration intentionally disables it.
- `EXPERIMENTAL / NOT ACCEPTED`: exists but must not be presented as a stable completed feature.
- `KNOWN REGRESSION / FAILING`: evidence shows the current behavior fails or regresses.
- `PLANNED ONLY / NOT IMPLEMENTED`: appears in docs/roadmap but not in working source.
- `OBSOLETE / DORMANT`: legacy or unused code not part of the active user experience.
- `UNCONFIRMED`: cannot determine from evidence.

A feature may be `IMPLEMENTED — USER REACHABLE` while device testing is still `NOT RUN`. Do not upgrade it to `DEVICE VERIFIED` because a CI test passed.

### 4.2 Feature counts and coverage statistics

Report:

1. Number of L1 capability areas.
2. Number of distinct L2 user-facing features.
3. Number of L3 sub-features/modes/behaviors.
4. Number of L4 interactive controls.
5. Number of unique navigable screens.
6. Number of distinct modal/sheet/dialog surfaces.
7. Number of distinct end-to-end user workflows.
8. Number of AI/network workflows.
9. Number of local/offline workflows.
10. Number of background/system capabilities.
11. Number of features by implementation status.
12. Number of L2 features with automated evidence, live API evidence, simulator evidence, and physical-device evidence.
13. Number of features not yet mapped to a test.
14. Number of features not yet mapped to any screenshot or video evidence.

Provide a summary table with counts and percentages. Percentages must use clearly stated denominators. Do not claim “100% complete” just because all inventory rows have been assigned a status.

---

## 5. Create a Separate Screen, Modal, and State Inventory

Feature inventory alone is not enough for screenshot planning. Create a screen-surface inventory covering:

- Every primary tab.
- Every secondary page.
- Every modal/sheet/dialog.
- Every significant nested modal state.
- Every important expanded/collapsed state.
- Every distinct tab/segmented-control mode.
- Meaningful empty, loading, error, success, and confirmation states.
- Any system permission prompt required to demonstrate a feature.

Each surface row must include:

- Surface ID.
- Display name.
- Screen/component file.
- How to open it (exact navigation path and taps).
- Required preconditions or sample data.
- Important UI elements to show.
- Whether it is safe and useful to capture for the course PDF.
- Privacy concerns (API key, personal data, voice, chat, tokens, device details).
- Related feature IDs.

Do not invent navigation labels. Use the actual labels and labels' current language. If English localization is available, give both English and Vietnamese navigation labels where helpful.

---

## 6. Produce an Actionable Screenshot Capture Plan

This is one of the most important deliverables. The Product Owner needs to know exactly what to capture.

### 6.1 Capture goals

Produce three tiers:

**Tier A — Essential course evidence**  
The smallest set of genuine screenshots needed to demonstrate the project's purpose, core features, actual AI input/output, and final results against the instructor's rubric.

**Tier B — Strong completeness evidence**  
Additional screenshots for meaningful smaller capabilities, settings, offline behavior, FSRS, backup, accessibility, privacy, or other features that strengthen the project-completeness score.

**Tier C — Optional appendix evidence**  
Screenshots of secondary features, detailed settings, diagnostics, less central modal states, or developer/engineering evidence that need not appear in the main PDF.

Do not force the user to capture one screenshot for every button. Group related features in a screenshot when the screen can show them clearly without becoming cluttered. Split captures where different screens or states are required.

### 6.2 Required screenshot table

For every proposed screenshot, provide:

| Field | Required content |
|---|---|
| Shot ID | Stable ID, e.g. `SHOT-A01` |
| Priority | Essential / Strong / Optional |
| Filename | Clear English filename `.png` |
| Screen / Surface | Exact screen or modal |
| Features Covered | List all L2/L3 IDs demonstrated |
| Exact Navigation | Step-by-step taps from app launch |
| Preparation | Sample records, language, API key/test state, network, due-card preparation, permissions |
| Exact Visible State | What must be visible in the frame |
| Proof Value | What this image demonstrates to the instructor |
| Privacy Check | What must be hidden/masked |
| Capture Type | Screenshot / short screen recording / GitHub browser screenshot |
| Limitations | Anything this image must not be used to claim |

For screenshots with AI-generated content, require both:

1. The input/prompt or user question visible in the app or actual AI interface.
2. The corresponding generated output visible in the same or a paired capture.

For development-agent evidence, require actual screenshots of:

1. The prompt/instructions given to the coding agent.
2. The agent's relevant output or code/result.
3. The verification result (commit, tests, CI, or working app), when applicable.

A GitHub commit alone is not proof of the exact prompt used. Do not invent missing prompt screenshots. Mark them as `PRODUCT OWNER MUST CAPTURE FROM ORIGINAL AI TOOL UI`.

### 6.3 Screenshot coverage matrix

Create a matrix mapping every L2 feature to one or more screenshot IDs. Mark each feature:

- `DIRECTLY PROVEN`: visible in the screenshot.
- `INDIRECTLY SUPPORTED`: screenshot contributes context but does not show the feature itself.
- `VIDEO ONLY`: best demonstrated through motion/interaction.
- `CI / REPORT EVIDENCE`: screenshot of a test report/CI needed instead of app UI.
- `NO CAPTURE REQUIRED`: low-value internal capability or redundant control.
- `NOT DEMONSTRABLE`: implementation incomplete, disabled, or no verified route.

The report must identify:

- Features with no visual evidence.
- Features that need video rather than a still image.
- Features that should not be shown because they are unverified, failing, disabled, or privacy-sensitive.
- Any screenshots in old evidence folders that are historical, mockups, stale builds, or not from the selected baseline. Do not reuse them as current product proof unless verified.

### 6.4 Minimal versus comprehensive capture sets

Provide both:

- **Minimum viable capture set:** the smallest recommended number of screenshots that covers the key rubric requirements.
- **Comprehensive capture set:** the recommended screenshots to prove the broad range of small and large functions.

Calculate feature coverage for both sets. Explain what is omitted from the minimum set.

---

## 7. Audit All AI Features and the Prompt/Output Evidence Specifically

The instructor explicitly requires proof of generative-AI usage, including prompts and generated results, plus the student's own understanding. Therefore, create an AI-specific matrix.

For every AI feature identify:

- AI feature ID.
- User goal.
- Exact input/prompt source (static prompt builder, dynamic user query, system instruction, prompt template).
- Model routing/task profile (candidate models versus model actually used in a live result must be distinguished).
- Output schema and important fields.
- Output location in the UI.
- Whether the AI workflow is one call or multiple passes.
- Local fallback/cache behavior.
- Evidence currently available (source code, prompt file, report, live probe, app screenshot, prompt screenshot, output screenshot).
- What additional capture is needed.
- Any known current reliability issue.

Pay special attention to:

- Home text analysis and speech analysis.
- Conversation speech recognition and translation (`Me` / `Partner`).
- Conversation contextual or background Pass 2.
- AI Chat Flash.
- AI Chat Reasoning, including Pass 1 / Pass 2 and any current regression/fix status.
- Fields / Domain term suggestions.
- Word Context lookup.
- Topic classification.
- Roleplay scenario and turn generation.
- Quests generation, while distinguishing online generation from offline quiz review.
- Any indirect helper that delegates to another AI workflow.

Do not count offline FSRS review as a Gemini feature. Do not call a local SQLite lookup an AI call. Do not claim a live model response if the evidence is only mocked.

### 7.1 Prompt and output capture register

For each AI feature chosen for course demonstration, specify:

- A safe sample input the Product Owner can manually enter.
- What a correct output should visibly contain.
- Which language fields should appear (`zh-TW`, Pinyin, Vietnamese, English) according to that feature's actual design.
- Whether to capture input and result in one screenshot or two.
- Whether the original AI coding tool prompt must also be captured separately.

Do not fabricate sample outputs. Sample inputs are allowed as test instructions; actual outputs must be generated by the running app and photographed by the Product Owner.

---

## 8. Map the Inventory to the Course Rubric

Use the exact instructor requirements supplied by the Product Owner:

### Deliverable

One Project Presentation PDF.

### Mandatory video/link

- YouTube introduction/demo video of no more than 3 minutes.
- Video URL must appear on the PDF cover/first page.
- Confirm link permission so the instructor can open it.

### Implementation link rule

- If implemented with Colab, provide the Colab link and key screenshots.
- If not Colab but it can generate a link demonstrating the implementation result, provide that link plus key screenshots.
- If the generative model cannot create a demonstration link, provide text and screenshots of the model interaction process.

DaiDai is a React Native / Expo application, not a Colab notebook. Do not fabricate a Colab link. Recommend the real GitHub code link, exact branch/commit link, successful CI link, and genuine app demo video as supported evidence.

### Required content

1. Introduce the model(s) used.
2. Explain the project's objective.
3. Present the key project process with text and screenshots, including adjustments and guidance/prompting.
4. Present the final result.

### Grading weights

- Project completeness: 35% (3.5 points).
- Creativity and practicality: 35% (3.5 points).
- Reflection, explanation, and demo: 30% (3.0 points).
- Missing demo video: deduction of 1 point.

### Special AI evidence rules

- For generated images: original output plus the small image in the model interface as proof of the specific model's generation.
- For generated text: generated text plus a screenshot of the text in the model interface.
- Any generative-AI assistance must be explicitly described, with the student's own-understanding explanation and screenshots including prompts and results; otherwise it may be treated as AI plagiarism.
- Verify link access permissions.

Map each major L2 feature and screenshot to at least one grading criterion. Explain how the screenshot, video, prompt evidence, or technical evidence supports the criterion. Do not promise a particular grade.

---

## 9. Separate Product Functionality from Developer / Engineering Capabilities

Some items in the repository are developer tools, test harnesses, diagnostics, build workflows, local GPU server utilities, or dormant infrastructure. They may be important engineering evidence but are not necessarily features that an app user can use.

Classify each item as one of:

- `USER-FACING APP FEATURE`
- `USER-FACING SETTINGS / PRIVACY CONTROL`
- `BACKGROUND APP CAPABILITY`
- `DEVELOPER / EVALUATION TOOL`
- `BUILD / CI / RELEASE TOOLING`
- `DORMANT / LEGACY INFRASTRUCTURE`
- `PLANNED / NOT IMPLEMENTED`

Do not mix all categories into the headline app-function count. Provide separate totals.

Examples to classify carefully (do not assume their current status):

- AI benchmark harness and evaluation templates.
- Diagnostics and Copy Report.
- Python GPU Auth / concurrency tests.
- Local GPU server and Cloudflare Worker.
- GitHub Actions CI.
- IPA / APK build workflows.
- One-Call audio optimization flag.
- Model catalog and fallback logic.

---

## 10. Verify Existing Evidence Assets Before Calling Them Available

Search the repository and evidence branches for:

- Existing genuine app screenshots.
- Historical screenshots from older commits.
- Mockups / Figma exports / generated illustrative images.
- Screen recordings and videos.
- Prompt screenshots from the coding-agent UI.
- Prompt files and agent output logs.
- CI screenshots and build artifacts.
- Existing PDF or presentation drafts.

For every asset, report:

- Exact path/URL.
- Branch and commit where it exists.
- Whether it is genuine or illustrative.
- Which code commit/app build it represents.
- Whether it is suitable for current course submission.
- Whether privacy masking is required.

Never claim an asset exists because a Markdown plan names a future filename. `PENDING` means it does not exist yet unless an actual file is found and verified.

Do not create synthetic screenshots, fake device frames, fabricated outputs, fake prompt histories, or sample videos.

---

## 11. Required Deliverables

Create the following documents on a new documentation-only evidence branch:

Suggested branch name: `docs/complete-feature-inventory-and-capture-plan`

Before creating it, check whether it already exists. If it exists, inspect its current HEAD and history; do not overwrite or force-push it. Branch from the latest appropriate evidence branch and preserve existing history.

Create a directory:

`docs/project-evidence/complete-feature-inventory-and-capture-plan/`

### Required file 1 — `EXECUTIVE_FEATURE_INVENTORY_SUMMARY.md`

A concise Vietnamese report for the Product Owner containing:

- Exact audit baseline and CI status.
- Headline L2 feature count.
- L1/L2/L3/L4 totals.
- Screen/modal/workflow/AI/offline/background counts.
- Status distribution.
- The 10–15 most important functions to demonstrate, ranked by course value.
- The most important unknowns and risks.
- A plain-language explanation of what “total feature count” means.

### Required file 2 — `COMPLETE_FEATURE_INVENTORY.md`

The exhaustive canonical inventory of every L2 feature and its L3 sub-features, with all fields from Section 4 and source references/line numbers.

### Required file 3 — `SCREEN_AND_MODAL_SURFACE_MAP.md`

Every primary/secondary screen, modal, bottom sheet, dialog, nested surface, meaningful UI state, navigation path, and connected feature IDs.

### Required file 4 — `UI_CONTROL_AND_INTERACTION_CATALOG.md`

A detailed L4 catalogue of buttons, chips, tabs, toggles, menus, form controls, destructive actions, refresh/retry/cancel controls, and other significant interactions. Group repetitive controls where they have the same behavior, but preserve exact counts and paths.

### Required file 5 — `AI_FEATURE_PROMPT_OUTPUT_EVIDENCE_MATRIX.md`

Every AI workflow, prompt source, schema, model routing, UI output, multi-pass behavior, live/mock status, known issue, and exact prompt/output screenshots required for course evidence.

### Required file 6 — `COURSE_SCREENSHOT_AND_VIDEO_CAPTURE_PLAN.md`

Tier A/B/C screenshot plan, exact tap-by-tap preparation, filename, feature coverage, expected visible content, privacy notes, and video-only items. Include the minimum viable and comprehensive capture set with coverage counts.

### Required file 7 — `FEATURE_TEST_AND_EVIDENCE_COVERAGE_MATRIX.md`

Map every L2 feature to tests, test type (mock/unit/integration/live/device), CI run, device evidence, screenshot, video, and outstanding evidence. Explicitly distinguish absent evidence from failed behavior.

### Required file 8 — `FEATURE_INVENTORY_METHODOLOGY_AND_LIMITATIONS.md`

Explain counting rules, deduplication, source scan coverage, excluded categories, uncertainty, and known limitations. This file should make the count auditable and defensible.

### Useful machine-readable export

Also create `feature_inventory.csv` (or JSON if CSV cannot preserve nested relationships cleanly) with stable feature IDs, level, parent ID, name, status, UI path, code references, and screenshot IDs. Do not make the CSV the only deliverable; Markdown remains canonical.

---

## 12. Update Repository Navigation Carefully

If the following files exist on the selected evidence base, add a small link to the new inventory directory without rewriting unrelated content:

- `docs/project-evidence/README.md`
- `docs/project-evidence/final-submission/Project_Evidence_Index.md`
- `docs/project-evidence/final-submission/ENGLISH_PRESENTATION_EVIDENCE_PLAN.md`

In `ENGLISH_PRESENTATION_EVIDENCE_PLAN.md`, add a link to the full feature inventory and screenshot capture plan, and explicitly note that the new inventory uses a newer code baseline where applicable. Do not silently rewrite historical records or replace their original baseline data.

Update `AI_ASSISTANCE_AND_STUDENT_CONTRIBUTION.md` only if the new audit materially adds a factual contribution record. Do not claim the Product Owner personally performed code-level work that was performed by an AI coding agent. Preserve clear attribution between Product Owner decisions, Agent implementation, and Product Owner's real device/demo tasks.

Do not create the final PDF or final video in this task.

---

## 13. Accuracy and Integrity Rules

These rules are mandatory:

1. **Source code is the primary evidence for implementation.** Documentation and roadmap files are secondary evidence and must not inflate feature counts.
2. A test proves only what it actually executes. A mocked API call is not proof of a live Gemini response. A CI pass is not physical-device QA.
3. A build artifact is not proof that the app was installed or that all functions work.
4. A UI label is not proof that its action is wired.
5. A service function is not automatically a user-facing feature if there is no reachable UI path.
6. A visible but unwired control must be listed as `VISIBLE BUT UNWIRED`.
7. A hidden test/developer operation must not be counted as a normal app feature.
8. A feature behind a disabled flag must not be presented as available by default.
9. A partially functioning or known-regressed AI workflow must be marked honestly.
10. Avoid stale baseline references. Every claim about a commit/test/build must identify the exact SHA/run.
11. Cite relevant source file paths and line numbers. Prefer precise source references over generic statements.
12. Do not expose API keys, tokens, prompts containing private data, transcripts, personal details, or sensitive diagnostics in the reports/screenshots.
13. Do not use the user's real private conversation or voice as sample data. Use generic non-sensitive sample inputs for capture instructions.
14. Do not fabricate screenshot/video assets or pretend the agent has taken real-device screenshots.
15. Do not say that the project has a particular exact feature count until the complete scan and deduplication have been performed.

---

## 14. Quality-Control Checklist Before Publishing the Evidence Branch

Before committing:

- [ ] Reconcile every screen file and exported screen route.
- [ ] Reconcile every modal/sheet/dialog component and its entry points.
- [ ] Reconcile every meaningful interactive handler with its actual service/store/database effect.
- [ ] Reconcile all AI call sites and indirect AI delegations.
- [ ] Reconcile important local/offline/FSRS/database/backup/notification capabilities.
- [ ] Distinguish every visible control that is unwired, disabled, dormant, or experimental.
- [ ] Check feature IDs are unique and parent-child relationships are valid.
- [ ] Recalculate L1/L2/L3/L4 totals from the canonical inventory, not by manual estimates.
- [ ] Ensure the summary counts match the full inventory and CSV.
- [ ] Ensure each screenshot ID is unique and referenced by the coverage matrix.
- [ ] Ensure every Tier A screenshot has precise navigation steps and preparation instructions.
- [ ] Ensure screenshot coverage percentages use the correct L2 denominator.
- [ ] Ensure all source references and relative Markdown links resolve.
- [ ] Ensure no stale commit or CI result is presented as current.
- [ ] Run `git diff --check`.
- [ ] Verify only documentation/evidence files changed; no `src/`, `tests/`, `app.json`, `package.json`, database, or workflow changes.
- [ ] Do not run live Gemini calls or consume paid API quota for this inventory task.

If the scan cannot be completed exhaustively, report the unscanned files/modules and label the count **provisional**, not exact.

---

## 15. Final Git Procedure and Agent Response

### Git procedure

1. Finish the read-only scan first.
2. Create/use the dedicated evidence branch only after confirming branch state.
3. Add only the eight reports and machine-readable inventory, plus minimal navigation links.
4. Run link/format checks and confirm no source-code changes.
5. Commit and push the evidence-only branch.
6. Do not merge into `master`, `main`, or `develop`.
7. Do not modify the active code branch.

### Final response to the Product Owner — Vietnamese

Return a Vietnamese summary that answers these questions directly:

1. **Chính xác có bao nhiêu chức năng L2?** Also give L1/L3/L4, screen, modal, workflow, AI, offline, and system totals.
2. Which 10–15 features are most valuable to demonstrate for this course?
3. What is the smallest screenshot set that proves the core project, and how many L2 features does it cover?
4. What extra screenshots are recommended to show smaller functions and improve completeness?
5. Which screenshots must show both AI prompt/input and actual generated output?
6. Which items should be demonstrated by video instead of a still screenshot?
7. Which features are unverified, partially implemented, broken, disabled, or unsuitable for the demo?
8. What exact files/paths should the Product Owner use as the capture checklist?
9. What is the exact code baseline and what evidence branch/commit contains the report?
10. What are the next actions for the Product Owner, ordered by priority?

Include direct GitHub links to the new reports and report commit SHA. Never say “all features work” unless the appropriate runtime and device evidence supports that claim.

---

## 16. Final Acceptance Criteria

This task is complete only when:

- [ ] The selected code baseline is exact and justified by branch/commit/CI evidence.
- [ ] The source scan includes all relevant screens, components, handlers, services, stores, database modules, hooks, constants, and native integrations.
- [ ] Every distinct user-facing L2 feature has a stable ID and source reference.
- [ ] Small but meaningful sub-features have been captured as L3 rather than lost inside broad screen names.
- [ ] UI controls are catalogued at L4 without inflating the headline feature count.
- [ ] The report clearly distinguishes user-facing functions from internal tools, dormant code, and planned work.
- [ ] Counts reconcile across the summary, canonical inventory, and CSV/JSON export.
- [ ] Every feature is mapped to current test/runtime evidence and a screenshot/video recommendation.
- [ ] The screenshot plan is actionable for a non-programmer and includes exact tap paths and expected visible states.
- [ ] Prompt/output evidence needs are explicitly mapped for AI features and AI coding assistance.
- [ ] Known Reasoning regression/fix status is accurately reflected using the selected baseline.
- [ ] The evidence branch is pushed with documentation-only changes and no code modification.
- [ ] The final Vietnamese response gives the Product Owner a concrete, prioritized capture checklist.

**Do not stop after listing the six main tabs. The assignment is to inventory every meaningful major and minor function from source code and turn that inventory into a defensible, practical screenshot plan for the course submission.**
