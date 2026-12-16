# DaiDai 2.0 — AI Chat Reasoning Regression Verification, Root-Cause Fix, Regression Tests & iOS IPA

**Task type:** Verify first → fix only confirmed defects → test → push → GitHub Actions → build iOS IPA → preserve academic evidence  
**Repository:** `Mincow271104/Daidai`  
**Known pre-remediation baseline:** `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994`  
**Current AI-latency remediation commit:** `bbe91095b837626d1a3a1f9a72cda1995efeff8f`  
**Current code branch:** `fix/ai-latency-field-suggestions-reliability`  
**Prior remediation evidence branch:** `docs/ai-latency-field-suggestions-fix-evidence`  
**Project framing:** Academic course prototype for DaiDai 2.0. It has not been publicly released. This task is not a commercial launch or public-distribution exercise.

---

## 0. Mission and decision rule

The Product Owner reports a regression in **AI Chat → Reasoning** after the AI latency remediation.

The visible iPhone result shows:

- The user selected **Reasoning**.
- The user asked in Vietnamese: **“Tôi muốn kêu họ tránh đường thì nói sao, ngoài ra còn có thể nói bao nhiêu cách”**.
- The assistant displayed one long Vietnamese prose block containing some Chinese phrases, Pinyin and glosses inline.
- The UI displayed a grey note equivalent to: **“Đã hiển thị bản nháp Lượt 1 (bước kiểm định Lượt 2 vượt ngân sách thời gian).”**
- The expected structured learning response (a clear primary Taiwan Traditional Chinese expression, corresponding Pinyin and meaning, useful alternatives/variations, and concise learning notes where appropriate) was not displayed as the normal completed Reasoning result.

A previous code review proposed this hypothesis:

1. Before remediation (`0bf3b16`), Reasoning used two Gemini calls: Pass 1 drafted a free-form answer, and Pass 2 independently audited/refined it into the structured response schema.
2. In remediation (`bbe9109`), a shared 32-second turn deadline was introduced. Pass 1 was capped at approximately 45% of the budget / 14 seconds to reserve time for Pass 2.
3. If Pass 2 throws an error, the new code may return the raw Pass 1 draft with empty `tw`, `pinyin`, `vi`, `en`, and `explanation`, marking `partial_reasoning: true`.
4. The user-facing note may say that Pass 2 exceeded its time budget even when the actual Pass 2 failure was a different error (for example 503, 429, 400/schema rejection, malformed response, or another transport/API error).
5. The new `T-REL-09` test may only prove that the partial-draft fallback happens, without verifying that a partial answer is useful and structured enough for the learner.

**These are hypotheses to verify, not instructions to assume the cause.** Inspect the live repository source and exact commits. The screenshot proves that the UI took a partial-result path; by itself it does not prove why Pass 2 failed or that the previous commit always produced a better answer.

### Required decision

At the end of investigation, choose and justify one of these outcomes:

- **HYPOTHESIS CONFIRMED:** The new Reasoning fallback / budget / result-contract change caused the user-visible regression. Implement a minimal, robust fix, add meaningful tests, push a dedicated code branch, run CI, and build a new IPA from the exact tested SHA.
- **HYPOTHESIS PARTIALLY CONFIRMED / DIFFERENT ROOT CAUSE:** Explain exactly which parts are supported and which are wrong. Fix a concrete defect only if source inspection or reproducible tests prove it and it is within this task's scope. Do not force the proposed solution onto a different cause.
- **HYPOTHESIS NOT CONFIRMED:** Do not make speculative code changes. Provide the exact alternative root cause or the evidence gap, the steps required to reproduce/observe it, and a precise report. Do not claim the issue is fixed or produce a new IPA merely to create an artifact.

Do not stop at “the fallback code is present.” Reproduce or deterministically simulate the path, inspect the exact failure reason, compare old and new contracts, and test the user-visible response quality.

---

## 1. Safety, scope and Git invariants

### 1.1 Academic prototype, not public release

DaiDai 2.0 is an academic course prototype. Focus on restoring the expected app behavior for demonstration and submission. Google public-distribution / commercial eligibility is not the subject of this task and must not be treated as a course-submission blocker.

### 1.2 Scope is limited to AI Chat Reasoning regression

Allowed scope:

- `sendAiChatMessage()` Reasoning orchestration and its Pass 1 / Pass 2 contract.
- Reasoning prompts and response schemas, only where necessary to preserve a complete structured answer.
- Reasoning result normalization, metadata, partial-state signaling and the matching UI notice/rendering.
- Reasoning-specific deadline allocation, fallback/error mapping and cancellation behavior.
- Tests directly needed to verify this behavior and protect existing functionality.
- Evidence documents and indexes describing this correction.

Do **not** reopen or casually refactor the already completed AI latency remediation:

- Field suggestions validation, caching, cancellation and scoped exclusions.
- Gemini model routing, cooldowns, 429 classification or model-capability cache.
- Word Context, Roleplay, Home Voice, Conversation, One-Call audio, or Quests behavior.
- Unrelated UX-P2/P3/P4 work or new features.

You may inspect these areas to ensure no regression, but do not change them unless a direct dependency is proven and the Product Owner's requested Reasoning defect cannot otherwise be fixed safely.

### 1.3 Branch and commit safety

1. Fetch remotes and verify the exact branch heads before changing anything.
2. Use `bbe91095b837626d1a3a1f9a72cda1995efeff8f` as the intended starting point, unless the remote shows a later authorized code commit. If a later code commit exists, inspect it and explain the baseline change before proceeding.
3. Create a new branch, for example:
   - `fix/ai-chat-reasoning-output-regression`
4. Do not commit application changes onto `master`, `main`, `develop`, or the existing `fix/ai-latency-field-suggestions-reliability` branch.
5. Do not rewrite, reset, force-push, or amend shared history.
6. Preserve the prior successful AI-latency remediation commit `bbe9109` and all earlier evidence branches.
7. Do not change `FINAL_PROJECT_PROPOSAL.md`.
8. Before committing, inspect `git status`, `git diff --check`, changed-file list, and secret scan. Do not commit API keys, user prompts, transcripts, private logs, provisioning profiles, certificates, or raw device diagnostics.

### 1.4 No destructive or unapproved live activity

- Do not delete or reset the Product Owner's app database or vocabulary.
- Do not print, persist, commit, or include any API key in output or evidence.
- Use mocked/deterministic tests as the primary regression gate.
- If a live Gemini probe is possible with an already available test credential, keep it bounded and disclose the number of calls. Never persist the credential. Do not use uncontrolled load tests or send repeated requests that may consume quota unnecessarily.
- Do not expose private model chain-of-thought. The app's Pass 1 / Pass 2 pipeline is an application-level draft-and-review workflow; only the learner-facing result and concise pedagogical notes should be shown.

---

## 2. Verify the screenshot symptom and establish the expected product behavior

### 2.1 Screenshot / exact query

Use the screenshot attached to the task if it is available to the Agent. If it is not available in the Agent's environment, use this exact user query as the reproduction fixture:

> Tôi muốn kêu họ tránh đường thì nói sao, ngoài ra còn có thể nói bao nhiêu cách

Reproduce in:

- App language: Vietnamese (`vi`).
- AI Chat mode: `Reasoning`.
- Network: mocked deterministic tests first; a bounded live probe only if a safe test credential is already configured.
- Also test a concise culture/usage question and a question that explicitly requests multiple alternative expressions.

### 2.2 Define expected completed Reasoning behavior from the old implementation and product contract

Inspect the old implementation at `0bf3b16` and all relevant prompt/schema/UI code. Do not invent an expectation based only on this prompt. Record exactly what the old code returned and rendered for successful Pass 2.

At minimum, the intended completed result for a language-learning request should be:

- A direct answer in the selected app language (Vietnamese for the reported query).
- One recommended natural Taiwan Traditional Chinese expression that actually satisfies the user's request.
- Correct tone-marked Pinyin corresponding 1-for-1 to the displayed Traditional Chinese phrase.
- A concise Vietnamese meaning / usage explanation.
- Alternative expressions when explicitly requested (the user's question asks “còn có thể nói bao nhiêu cách”); each alternative should include a Traditional Chinese form and useful translation, with Pinyin where the established schema supports it.
- Distinctions in politeness, urgency, context or register when helpful.
- Key vocabulary / cultural notes only when they genuinely add learning value.
- No invented phrase merely to fill a card; no repetitive filler; no long unstructured prose where the existing UI supports structured sections.

For pure culture/theory questions without a Chinese expression, follow the existing zero-bloat behavior and do not fabricate a phrase card.

The UI must distinguish a fully audited Reasoning answer from any partial/degraded answer accurately. Never label an unreviewed draft as a completed audited answer.

### 2.3 Inspect all related files, not just the catch block

At minimum inspect the live versions at both commits of:

- `src/services/api.ts`
  - `sendAiChatMessage()`
  - `GEMINI_TASK_PROFILES.AI_CHAT_REASONING`
  - Pass 1 and Pass 2 `callGemini()` options
  - `callGemini()` deadline / timeout / retry / fallback behavior
  - `validateAiChatResponse()` and schema constraints
  - `AiChatReply` and metadata shape
- `src/services/aiPrompts.ts`
  - `buildAiChatReasoningPass1System()`
  - `buildAiChatReasoningPass1Prompt()`
  - `buildAiChatReasoningPass2System()`
  - `buildAiChatReasoningPass2Prompt()`
  - Existing Flash prompt/system as a useful comparison, not as a reason to copy Flash behavior blindly.
- `src/screens/AiChatScreen.tsx`
  - Reasoning send path and `AbortController`
  - `partial_reasoning` rendering / notice
  - Final message rendering and structured metadata sections
- `src/i18n/vi.ts` and `src/i18n/en.ts`
  - Exact `partialReasoningNote` string and any timeout/error labels.
- `tests/ai_latency_field_reliability_test.mjs`
  - Especially `T-REL-09` and surrounding fixtures.
- Prior tests relevant to AI Chat response schema, role classification, localization and render contracts.

Use the exact source at `0bf3b16` and `bbe9109`; do not rely on line references from old reports if the code has moved.

---

## 3. Root-cause investigation — questions that must be answered with evidence

### 3.1 Did the new shared deadline cause Pass 2 to run out of time?

Trace and record:

- The default `AI_CHAT_REASONING.totalBudgetMs` and `timeoutMs`.
- How the UI calls `sendAiChatMessage()` and whether it overrides `totalBudgetMs`, `deadlineAtMs`, or thinking level.
- How Pass 1 gets its budget (including the `min/max` calculation and any hard 14-second cap).
- How much time is actually left for Pass 2 after Pass 1 returns.
- How Pass 2 receives its `deadlineAtMs`, `totalBudgetMs`, `maxAttempts`, `thinkingLevel`, and per-request timeout.
- Whether model capability discovery, SecureStore initialization, retries, cooldown, 429 handling and model fallback consume the same shared deadline.
- Whether Pass 1 can consume its full allocated budget while returning an excessively long or poorly structured draft.
- Whether `AI_CHAT_REASONING` allows too many attempts for the remaining Pass 2 time.
- Whether `thinkingLevel: 'high'` is an intentional quality requirement or a time-budget mismatch for the current model pool.

Do not assume 32 seconds is inherently too short or inherently correct. Use real code paths and measured/mock times.

### 3.2 Is Pass 2 failing only because of deadline expiry, or for any error?

Inspect the actual Pass 2 `try/catch` behavior. Determine whether its fallback path is reached for:

- Shared deadline exceeded.
- Per-attempt timeout / `AbortError` generated internally by the transport.
- HTTP 503 / service unavailable.
- HTTP 429 quota/rate limiting.
- HTTP 400 due to unsupported `thinkingConfig` or schema.
- HTTP 401/403 authentication/permission.
- Invalid or truncated JSON / response schema mismatch.
- Caller-initiated abort (user changes session / screen unmount).
- Unknown programming/runtime errors.

For each category, record the intended behavior and actual behavior. In particular:

- A caller-initiated abort must not be converted into a successful partial answer.
- A timeout may permit a clearly labeled structured partial answer if one is safe and useful.
- A 401/403, schema defect, malformed output or programming error must not automatically be described to the user as “exceeded time budget”.
- A recoverable 503/429 should follow the existing bounded model fallback policy where budget permits.
- A Pass 2 failure must never silently masquerade as a fully completed Reasoning audit.

### 3.3 Is the partial result contract itself defective?

Inspect whether Pass 1 is only `{ draft: string }` / free-form prose. Inspect what fields the fallback returns. Determine whether `tw`, `pinyin`, `vi`, `en`, `explanation`, `phrase_role`, `variations`, `key_words`, `cultural_insight`, and `thought_summary` are discarded or omitted on the partial path.

If so, determine whether the UI then renders the entire draft in the generic `content` field as one long paragraph, matching the screenshot. Confirm the answer using source and tests, not assumption.

Evaluate whether Pass 1 can be changed to produce a valid learner-facing structured draft matching the existing final result contract. If this is a good solution, preserve the existing successful Pass 2 refinement and validation path. Do not simply make raw Pass 1 prose look “complete” by removing the warning.

### 3.4 Is the warning text factually correct?

Inspect `partialReasoningNote` translations and how the note is selected. If every Pass 2 failure uses wording equivalent to “Pass 2 exceeded the time budget,” the UI is misleading for 503/429/schema/other failures. Determine whether the reason is retained safely in structured metadata and whether user-facing messages should distinguish timeout, temporary service failure, and other errors without exposing sensitive raw details.

### 3.5 What did the old commit actually do?

Compare old and new implementations line-by-line. Identify all relevant behavior differences, including:

- Old Pass 1 call options and return shape.
- Old Pass 2 call options and final schema.
- Old error handling if Pass 1 fails.
- Old error handling if Pass 2 fails.
- Old timeout/retry behavior and maximum duration.
- How old UI rendered a successful Reasoning response.
- Whether old code had a fallback at all, and whether the Product Owner's memory of prior successful structured output is consistent with the old code path.

Do not state that the old commit always succeeded unless a test or trace demonstrates it.

### 3.6 Was `T-REL-09` insufficient?

Inspect the exact assertions. Determine whether it only asserts that `partial_reasoning` is true and the draft contains a substring. If so, explain why that is insufficient to guarantee acceptable learner-facing output.

---

## 4. Reproduction matrix — execute before deciding on a fix

Create deterministic tests with mocked Gemini responses and a fake clock. No dependency on unpredictable live model behavior for the main regression gate.

At minimum cover:

| ID | Scenario | Expected behavior |
|---|---|---|
| R-01 | Pass 1 succeeds; Pass 2 succeeds with valid structured response | Final audited answer is returned with correct structured fields and `partial_reasoning` is absent/false. |
| R-02 | Pass 1 consumes most of its budget; Pass 2 completes within remaining shared budget | Pass 2 is not prematurely cut off; final structure is preserved. |
| R-03 | Pass 1 succeeds; Pass 2 hits shared deadline | Any fallback is clearly partial, useful, structurally safe and honest. It must not be a raw paragraph that loses all learner fields if a structured fallback can be designed. |
| R-04 | Pass 1 succeeds; Pass 2 gets HTTP 503, then another eligible model succeeds | Bounded fallback succeeds; no premature partial fallback if there is enough budget. |
| R-05 | Pass 2 gets generic quota/rate-limit HTTP 429 | Existing correct retry/fallback policy applies within remaining budget; no misclassification as hard billing error. |
| R-06 | Pass 2 gets hard billing/tier error | Stop safely and report an accurate, localized failure/partial status; do not disguise as timeout. |
| R-07 | Pass 2 gets HTTP 400 / unsupported thinking/schema | Handle according to existing model compatibility rules; final UI message must not falsely say deadline exceeded. |
| R-08 | Pass 2 returns malformed/truncated JSON | Bounded recovery if safe; no infinite retry; no fake completed result. |
| R-09 | User cancels / changes chat session during Pass 1 | Abort propagates; no stale message, no partial result saved as completed. |
| R-10 | User cancels / changes chat session during Pass 2 | Abort propagates; no Pass 1 fallback returned after caller abort; loading state clears only for the current request. |
| R-11 | Pass 1 fails; Pass 2 must not run with an empty/invalid draft unless explicitly designed and tested | Clear failure or separately defined safe behavior; no malformed final output. |
| R-12 | Vietnamese query asks for several alternative Taiwanese expressions | Result addresses every part; primary phrase and alternatives use Traditional Chinese, matching Pinyin and Vietnamese explanations; no unstructured draft-only output on successful completion. |
| R-13 | English app language asks an equivalent learning question | All user-facing content follows the existing EN/VI localization contract; Traditional Chinese/Pinyin fields remain correct. |
| R-14 | Pure culture/theory question without a phrase | Existing zero-bloat behavior is preserved; no fabricated Chinese phrase. |
| R-15 | Phrase-meaning / quoted-partner question | Preserve quote and correct `phrase_role`; do not apply the culture-question zero-bloat rule incorrectly. |
| R-16 | Flash mode | Existing Flash response behavior remains unchanged. |

For R-12, use the exact user query:

> Tôi muốn kêu họ tránh đường thì nói sao, ngoài ra còn có thể nói bao nhiêu cách

Add assertions for semantic completeness using deterministic fixture output: the test must verify that the answer includes a primary expression and at least the alternatives expected by the chosen product contract, and does not simply contain a matching substring.

---

## 5. Fix requirements if a concrete defect is confirmed

Choose the smallest design that protects both responsiveness and answer quality. The design decision must be documented before or alongside implementation.

### 5.1 Non-negotiable quality contract

1. **Never silently treat a free-form Pass 1 draft as a completed Pass 2 audited result.**
2. If the app shows a partial response, label it accurately and retain a machine-readable partial status/reason.
3. Do not discard useful structured fields merely because Pass 2 did not complete, if a safe structured Pass 1 result can be produced.
4. Preserve Traditional Chinese, Pinyin alignment, Vietnamese/English glosses, phrase role, alternatives and helpful learning fields according to the existing schema.
5. Preserve the distinction between `recommended`, `quote`, `analysis`, and `vocab`.
6. Preserve the old prompt requirements: direct answer, natural Taiwan Mandarin, quote preservation, epistemic humility, grammatical distinction, no stereotype, and zero-bloat where appropriate.
7. Do not fabricate Pinyin, translations, expressions or cultural claims as a fallback.
8. Do not expose `audit_notes` or technical internal review details to the learner.
9. Keep Pass 2's independent review/refinement when it succeeds.
10. Keep a bounded total deadline and cancellation semantics. Do not simply restore an unbounded 50-second wait without evidence and explicit justification.

### 5.2 Candidate fix directions — evaluate, do not blindly copy

Depending on the confirmed cause, evaluate one or more of these:

- Make Pass 1 produce a **structured learner-safe draft** that conforms to a dedicated schema compatible with the final `AiChatReply` / Reasoning metadata contract, rather than only `{ draft: string }`.
- Have Pass 2 refine that structured draft and keep the exact same final output schema.
- On Pass 2 timeout/temporary service error, return the structured Pass 1 result as a clearly labeled partial answer, preserving primary phrase, Pinyin, gloss and alternatives where validated.
- If Pass 1 remains free-form, do not return it as though it were a complete language-learning answer. Consider one bounded structured recovery call only if the remaining budget supports it; otherwise return a localized, actionable failure instead of misleading prose.
- Allocate the shared budget using measured historical stage latency and remaining time, not a fixed percentage without evidence. Reserve enough time for Pass 2. Keep an explicit minimum remaining budget before starting Pass 2.
- Reduce Pass 1 output bloat and keep prompts focused. Do not lower answer quality by indiscriminately shrinking the prompt or token ceiling.
- Select supported thinking levels per actual model. Preserve `resolveSupportedThinkingLevel()` compatibility and model fallback.
- Track stage timings and safe failure categories so the team can tell whether Pass 2 failed due to deadline, 503/429, schema, invalid JSON or caller cancellation.
- Correct localized partial/error messages so a 503 or schema failure is not described as a time-budget failure.

### 5.3 Do not make these unsafe shortcuts

- Do not remove Pass 2 entirely.
- Do not relabel raw Pass 1 as “Reasoning complete”.
- Do not suppress the partial warning just to make the screenshot look better.
- Do not hard-code the sample answer to the screenshot question.
- Do not silently increase total time to 50–60 seconds without measuring the result and explaining the trade-off.
- Do not expose private/internal reasoning traces, audit logs, raw prompts or model chain-of-thought.
- Do not relax validation to accept malformed Pinyin or missing Traditional Chinese.
- Do not change Flash behavior to work around Reasoning.
- Do not change the AI model catalog, One-Call audio default, BYOK/security behavior or privacy allowlists except where a proven direct dependency requires it.

---

## 6. User-visible acceptance criteria

For successful Reasoning (Pass 1 + Pass 2):

- The UI presents a complete answer, not raw implementation/debug text.
- The main response is easy to read and directly answers all parts of the user query.
- A primary Traditional Chinese expression appears clearly with accurate Pinyin and Vietnamese meaning when the question asks how to say something.
- Alternative expressions appear when requested, with meaningful differences in tone/context and useful translations.
- Additional sections (thought summary, variations, key words, cultural insight) appear only when populated and useful, using the existing collapsible UI.
- No generic one-paragraph draft replaces structured sections.
- `partial_reasoning` must be absent/false for a completed Pass 2 response.

For a safe partial result (only if designed and validated):

- UI clearly says the independent review/refinement did not complete.
- The partial result remains structurally useful and is not mistaken for a full audited answer.
- The note accurately identifies the cause category in user-friendly wording (e.g., temporary model/network issue vs time limit), without raw API messages or secrets.
- If there is no safe structured draft, display a clear retryable message rather than a misleading content blob.

For caller cancellation:

- No partial result is returned or persisted after a deliberate user abort/session switch.
- Spinner/loading state clears for the current request only.
- No stale response is appended to another session.

---

## 7. Required implementation tests and full regression gates

### 7.1 Focused Reasoning regression suite

Add/modify a dedicated test file or extend existing tests in a maintainable way. The test must exercise production `sendAiChatMessage()` and the actual response normalization path using the existing test harness, not merely grep source strings.

At minimum verify R-01 through R-16 above. Tests must assert:

- Correct model/task profile and thinking levels for both passes.
- Pass 1 / Pass 2 share the same overall deadline.
- Correct remaining budget is passed to Pass 2.
- Pass 2 success produces structured output.
- Timeout fallback, if retained, has valid structured fields and correct partial reason.
- HTTP 503 / 429 / 400 / malformed JSON are categorized correctly.
- Caller abort propagates and does not become partial success.
- Vietnamese and English response contracts remain valid.
- Phrase roles and zero-bloat behavior remain valid.
- Flash path is unchanged.

### 7.2 Review the weakness in existing T-REL-09

Replace the current weak assertion with tests that fail if the app returns only an arbitrary draft paragraph while dropping all learner-facing structured fields. Preserve coverage of the original shared-deadline behavior, but test the product quality contract too.

### 7.3 Full repository gates

Run and record exact results on the final code SHA:

1. `npm test` (include all registered suites).
2. `npm run test:sit` if the repository requires a separately reported SIT gate; avoid double-counting tests that already run inside `npm test`.
3. `python tests/test_gpu_auth.py` (or the repository's canonical command).
4. `python tests/test_gpu_server_concurrency.py` (or canonical command).
5. `npx tsc --noEmit`.
6. `npx expo-doctor`.
7. `npx expo install --check`.
8. `npx expo config --type public`.
9. `git diff --check`.
10. Secret scan of tracked diff, untracked files and evidence changes.
11. Confirm `audio_one_call_enabled` remains OFF by default.
12. Confirm no changes to `FINAL_PROJECT_PROPOSAL.md`.

Count unique assertions accurately. If an extra SIT command reruns tests already included in `npm test`, state the overlap and do not double-count.

### 7.4 Bounded live verification (optional, only when safe credentials already exist)

If a valid test API key is already configured in the local environment, run a small bounded live probe for:

- The exact Vietnamese query in Reasoning mode.
- An equivalent English query in Reasoning mode.
- One Flash control query.

Record exact model, status, total latency, per-pass latency, finish reason, token usage and whether the result is complete/partial. Do not record raw key, prompt content in telemetry, transcript or sensitive user data. If the key is unavailable, state `LIVE PROBE NOT RUN` and do not request the Product Owner to paste credentials into logs or GitHub.

---

## 8. Commit, push and GitHub Actions

Only after the focused tests and full local gates pass:

1. Run final source diff review and secret scan.
2. Commit the Reasoning-only fix and tests to `fix/ai-chat-reasoning-output-regression` (or another clearly named dedicated branch).
3. Push the branch.
4. Find the GitHub Actions run for the **exact pushed commit SHA**.
5. Wait for the run to complete and inspect job/step conclusions, not just the green summary badge.
6. If CI fails, diagnose and fix on the same feature branch, rerun the gates and CI. Do not build IPA from a failed or unverified commit.
7. Report the exact final code SHA and CI run URL.

Do not merge into a default branch. No Pull Request merge is authorized by this task.

---

## 9. Build a new iOS IPA only from the verified final SHA

If (and only if) the final code commit passes the required local gates and GitHub Ubuntu CI:

1. Run the existing `Build iOS IPA (Free Sideload)` workflow with the **exact final code branch / SHA**.
2. Verify the workflow checked out that exact SHA.
3. Verify every build step succeeded: Xcode/Swift setup, dependencies, Expo prebuild, CocoaPods, Xcode build, packaging and artifact upload.
4. Verify the `daidai-ipa` artifact exists, has not expired, and belongs to that exact workflow run and code SHA.
5. Record artifact ID, download/run URL, archive size, expiration date, IPA file size and SHA-256 if obtainable.
6. Inspect code-signing state. If `CODESIG_COUNT=0` / unsigned, state prominently that this is an **Unsigned IPA** and cannot be installed directly on stock iOS. Give Sideloadly/AltStore signing steps. Do not call it a signed install-ready IPA.
7. Do not commit the IPA, provisioning profile, certificate, or private signing material to Git.
8. Do not reuse or rename an IPA from a previous commit.

If the fix is not confirmed or no code change is warranted, do not create an unnecessary IPA. Report the existing `bbe9109` IPA only as historical and clearly state it does not contain any later fix.

---

## 10. Academic course evidence — preserve useful information for submission

The project is an academic course prototype, not a publicly released product. Preserve the engineering work as accurate course evidence.

Create a dedicated documentation branch, for example:

- `docs/ai-chat-reasoning-regression-fix-evidence`

Base it on the current evidence branch after verifying its actual remote head. Do not mix documentation commits into the code branch.

Create/update concise English Markdown reports under:

`docs/project-evidence/ai-chat-reasoning-regression/`

Required files:

1. `AI_CHAT_REASONING_REGRESSION_ROOT_CAUSE.md`
   - Screenshot symptom, exact code path, old-vs-new comparison, confirmed root cause, and evidence classification (`verified`, `reproduced`, `inferred`, `not reproduced`).
2. `AI_CHAT_REASONING_FIX_IMPLEMENTATION_REPORT.md`
   - Files changed, design decision, what changed and what deliberately did not change.
3. `AI_CHAT_REASONING_TEST_PLAN_AND_RESULTS.md`
   - R-01..R-16, regression test details, full gate results, unique test counts and live-probe status.
4. `AI_CHAT_REASONING_BEFORE_AFTER.md`
   - Old commit vs fixed commit, latency budget, output structure, success/partial/error behavior. Do not invent before/after live metrics.
5. `AI_CHAT_REASONING_DEVICE_RETEST_CHECKLIST.md`
   - Product Owner test instructions for iPhone, Wi-Fi and 4G/LTE; exact sample queries; expected complete/partial behavior; fields to record.
6. `IOS_IPA_BUILD_AND_INSTALLATION_EVIDENCE.md`
   - Exact code SHA, CI run, iOS workflow run, artifact metadata, signed/unsigned state, checksum, retention and installation steps.
7. `AI_AUDIT_ISSUE_REGISTER.md`
   - Update Reasoning-specific issues only; preserve previous AI-AUD issues and statuses. Clearly distinguish fixed in code/CI from pending physical-device QA.
8. `COURSE_EVIDENCE_UPDATE.md`
   - What new evidence should be used in the English presentation, what screenshot/video still needs to be captured by the Product Owner, and what limitations must be disclosed.

Also update the relevant existing:

- `docs/project-evidence/README.md`.
- `docs/project-evidence/final-submission/Project_Evidence_Index.md`.
- `docs/project-evidence/final-submission/ENGLISH_PRESENTATION_EVIDENCE_PLAN.md`.
- `docs/project-evidence/cloud-audio-benchmark-and-privacy-corrections/COURSE_EVIDENCE_CHANGELOG.md`.
- `docs/project-evidence/cloud-audio-benchmark-and-privacy-corrections/AI_ASSISTANCE_AND_STUDENT_CONTRIBUTION.md`.
- Current course scope/status and submission action plan, if they contain stale technical status.

Do not replace the project narrative or claim that public release approval is required for the course submission.

### Evidence facts that must remain explicit

- `0bf3b16` is the pre-AI-latency-remediation comparison baseline.
- `bbe9109` contains the AI latency remediation and is the current source for this Reasoning regression investigation.
- Only a new exact final SHA, if produced, contains this task's fix.
- Automated/mock tests do not prove iPhone behavior.
- Workstation live latency does not prove 4G/LTE latency.
- An unsigned IPA build success proves native compilation/package creation, not direct iOS installation.
- Device QA must remain `PENDING` until the Product Owner completes it.
- The Product Owner owns product decisions, test operation, screenshots, demo video and course presentation; Agent assistance must be disclosed accurately according to course policy.
- Never invent screenshots, live test results, physical-device test outcomes, professor requirements, or rubric facts.

---

## 11. Required final report to the Product Owner (Vietnamese)

At completion, provide a clear Vietnamese report with these sections:

1. **Verdict:** Was the previous diagnosis correct, partly correct, or incorrect?
2. **Exact root cause:** Specific functions/files/conditions. Explain why the screenshot had a raw paragraph and partial notice.
3. **Old vs new behavior:** What changed from `0bf3b16` to `bbe9109`, and what the final fix does.
4. **Implementation:** Exact files changed and commit SHA. State if no code fix was justified.
5. **Tests:** Focused R-01..R-16 results, full suite counts, static/security gates and CI run.
6. **Live verification:** Whether run; environment; model/status/latency; limits.
7. **iOS IPA:** Workflow URL, exact SHA, artifact link/name/ID, expiration, hash, signed or unsigned status, installation instructions.
8. **Remaining risks:** Explicitly separate code/CI verified, live workstation verified, physical iPhone QA pending.
9. **Course evidence:** Links to new reports and index updates; identify evidence suitable for PDF and what the Product Owner still needs to capture.
10. **Product Owner next actions:** Short ordered checklist, no unnecessary development tasks.

Do not say “all fixed” unless the evidence supports the exact claim. If the hypothesis is wrong, say so plainly and report the actual defect or evidence limitation. If CI or IPA fails, do not hide the failure or create a success claim.

---

## 12. Definition of Done

This task is complete only when the applicable items below are satisfied:

### Investigation
- [ ] Compared the actual code at `0bf3b16` and `bbe9109`.
- [ ] Confirmed or rejected the raw Pass 1 fallback hypothesis using source + deterministic reproduction.
- [ ] Determined the actual Pass 2 failure category or documented why it cannot be reconstructed retrospectively.
- [ ] Checked whether partial-reasoning UI text misstates non-timeout errors.
- [ ] Identified the weakness (if any) in old `T-REL-09` assertions.

### Fix (only if a code defect is confirmed)
- [ ] Corrected the verified root cause without removing successful Pass 2 review.
- [ ] Preserved a valid learner-facing structured response contract for complete and safe partial results.
- [ ] Kept cancellation, deadline and model fallback bounded and accurate.
- [ ] Preserved Flash, Fields, audio, Conversation, BYOK, privacy and One-Call OFF behavior.

### Verification
- [ ] Focused Reasoning regression matrix passes.
- [ ] Full automated and static/security gates pass on exact final SHA.
- [ ] GitHub Ubuntu CI passes on exact final SHA.
- [ ] Live probe is either completed safely or clearly marked not run.

### Build
- [ ] New iOS IPA workflow runs only after exact SHA passes CI.
- [ ] Artifact verified as belonging to exact final SHA.
- [ ] Signing state and installation caveats documented.

### Evidence
- [ ] Separate evidence branch pushed.
- [ ] All required reports/indexes updated.
- [ ] No secrets or user data included.
- [ ] Final Vietnamese report lists verified facts and remaining Product Owner tasks.

**Final principle:** Restore the behavior the product is supposed to provide, not merely the appearance of a green test suite. A Reasoning answer that is fast but incomplete, unstructured, misleadingly labeled, or missing the user's requested alternatives is not an acceptable fix.
