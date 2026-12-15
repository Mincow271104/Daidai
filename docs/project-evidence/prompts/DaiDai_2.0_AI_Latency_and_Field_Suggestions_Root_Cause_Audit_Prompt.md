# DaiDai 2.0 — AI Latency, Endless Loading & Field-Term Validation Root-Cause Audit

> **Task type:** Investigation, reproduction, source audit, and evidence report. **Do not implement fixes in this task.**
>
> **Project identity:** DaiDai 2.0 is an academic course-project prototype / demonstration app. It has not been publicly released and is not currently being prepared for commercial distribution.

---

## 0. Mission and Required Outcome

The Product Owner has installed and opened the iOS app built from the current application baseline, then observed that AI-backed features feel slow. In particular, the **Fields** tab's AI term-suggestion workflow displays a long-running loading state and, in another attempt, displays:

`All returned term suggestions failed validation.`

The Product Owner also reports that other AI functions return slowly. This task is to determine, with evidence, whether the cause is:

- Gemini model/API response latency;
- model-capability discovery and model fallback overhead;
- repeated retries, key rotation, rate limiting, or quota behavior;
- missing or incorrectly assigned task-specific timeout/budget profiles;
- large prompts, oversized exclusion lists, token budgets, or multi-pass workflows;
- schema/validator incompatibility with actual Gemini responses;
- an app-side state-management, async race, stale-request, or loading cleanup defect;
- network conditions (the supplied screenshots show a 4G connection);
- a combination of the above.

**The final deliverable must tell the Product Owner exactly what is happening, what has been proven, what remains unknown, which AI workflows are slowest, and what the next smallest safe fix should be.**

Do not assume that the model is slow merely because a spinner is visible. Do not assume that the network is at fault merely because the phone shows 4G. Trace the entire request lifecycle and distinguish waiting time at each layer.

---

## 1. Exact Baseline — Do Not Drift to Another Commit

Repository:

`https://github.com/Mincow271104/Daidai`

Application code branch:

`fix/cloud-audio-benchmark-and-privacy-corrections`

Application code commit to inspect:

`0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994`

Parent commit:

`fc118002a950f1c4a9602b97508eb7c4e6f06a33`

Latest course-evidence branch at the time of this task:

`docs/course-submission-functional-test-pass`

Evidence commit:

`9f1f8383edf943fdd983e902c3bd25b6b9fbbc51`

Prior automated verification was freshly run on December 15, 2026:

- `npm test`: 122/122 checks across 14 JS/Node suites;
- `npm run test:sit`: 9/9 SIT checks (already included in the full suite; do not double-count);
- Python GPU auth: 7/7;
- Python GPU concurrency: 4/4;
- TypeScript: PASS;
- Expo Doctor: 21/21;
- Expo install check: PASS;
- Expo public config: PASS.

These results are **automated / mocked / local SQLite evidence**, not proof of live Gemini latency or iPhone runtime behavior. Do not claim that this audit has repeated those tests unless you actually execute them.

The app is Cloud-only for mobile AI workflows. `audio_one_call_enabled` must remain OFF (`'0'`). The Product Owner is preparing a university submission, not a public release.

---

## 2. User-Provided Evidence — Inspect These Screenshots as Primary Evidence

Two screenshots were supplied in the current task. The archive contains:

1. `941d3722ee9e6ec0378f2.jpg`
   - iPhone screenshot, Fields tab.
   - Selected field: **Information Technology**.
   - An alert says: **“All returned term suggestions failed validation.”**
   - Behind the alert, the Fields tab has no suggestion cards.

2. `ea597766aeda2e8477cb1.jpg`
   - iPhone screenshot, Fields tab.
   - Selected field: **Daily Life & Conversation**.
   - Refresh button says **“Loading...”**.
   - Central spinner says **“Finding key industry terms...”**.
   - No suggestion cards are visible.

Both screenshots show a 4G mobile connection. That is an observed condition, not proof of poor network quality.

### 2.1 Interpret the two symptoms separately

**Symptom A — Validation alert:** The current `suggestTerms()` source contains a branch that throws `SUGGEST_TERMS_ALL_INVALID` when the returned `terms` array is non-empty but every item fails `validateVocabTerm()`. This points to a post-response data-validation failure, not necessarily an HTTP/network failure. Verify the actual rejection reasons safely; do not guess which field is malformed.

**Symptom B — Persistent-looking spinner:** `FieldScreen.loadSuggestions()` sets a loading state, awaits `suggestTerms()`, and has a `finally` block intended to clear refs/loading. Determine whether the observed wait is a slow but finite request, repeated model discovery/fallback, a promise that does not settle, stale overlapping field requests, or a UI-state cleanup/race bug. The screenshot alone does not prove an infinite loop.

Do not merge these symptoms into one assumed root cause. They may be related, but each needs its own reproduction and evidence.

---

## 3. Verified Source-Code Leads to Confirm, Not Assumptions

The following observations were made against commit `0bf3b16`. Re-open the exact files and confirm line numbers and current behavior before writing conclusions.

### 3.1 `src/screens/FieldScreen.tsx`

The current `loadSuggestions(fieldKey)` workflow appears to:

1. Guard against a request already marked as loading for the same field.
2. Snapshot the UI language.
3. Await `ensureOnline(...)`.
4. Set `latestRequestedFieldRef`, `loadingFieldRef`, and `loading` state.
5. Read all saved vocabulary from SQLite.
6. Build a list of excluded terms from saved items and the previous batch.
7. Call `suggestTerms(fieldKey, excludeWords, 14, fieldPrompt, requestLang)`.
8. Filter duplicates and display at most 8 terms.
9. Clear loading state in `finally`, subject to the current ref values.

The screen also triggers suggestions when the selected field changes and lets the user press Refresh. Inspect:

- concurrent requests when switching fields while a request is still active;
- whether `ensureOnline()` can resolve after the selected field has changed;
- whether older responses can overwrite or suppress newer responses;
- whether `loadingFieldRef` and `latestRequestedFieldRef` can become inconsistent;
- whether the boolean `loading` accurately represents more than one in-flight request;
- whether `lastLoadedFieldRef` prevents a needed retry after a failed load;
- whether the UI can remain loading after an abort, navigation/unmount, or late response;
- whether pressing Refresh can duplicate work or be incorrectly blocked;
- whether the field-selection transition and refresh behavior are clear to the user.

Do not change this code in this task.

### 3.2 `src/services/api.ts` — `suggestTerms()`

At the inspected baseline, `suggestTerms()`:

- creates a prompt with `buildSuggestTermsPrompt()`;
- uses a structured JSON schema for `{ terms: [...] }`;
- uses `TERM_ITEM_SCHEMA` with `original_term`, `tw_traditional`, `pinyin`, and optional `vi`;
- marks `original_term`, `tw_traditional`, and `pinyin` as required;
- invokes `callGemini(..., 1000, undefined, { lang: reqLang })`;
- does **not** explicitly pass a `taskProfile`, `task`, `timeoutMs`, `totalBudgetMs`, `maxAttempts`, or a turn ID;
- filters each returned item using `validateVocabTerm()`;
- throws `SUGGEST_TERMS_ALL_INVALID` if `r.terms.length > 0` and `validTerms.length === 0`.

Verify whether the missing task profile is a material contributor to latency. Do not automatically add a profile without measuring and explaining the trade-off.

### 3.3 `src/services/validators.ts` — `validateVocabTerm()`

At the inspected baseline, a term fails validation when:

- it is not an object;
- `original_term` is not a non-empty string;
- `tw_traditional` is not a non-empty string;
- `pinyin` is not a string, or contains Han characters;
- `vi` exists but is not a string.

Determine which specific rule(s) rejected the actual IT response. Never log or publish full raw Gemini responses, complete user prompts, private vocabulary, API keys, or transcripts. Use **field-level rejection reason counts only** (for example `missing_original_term: 2`, `invalid_pinyin_type: 1`).

### 3.4 `callGemini()` — latency and fallback leads

The inspected generic defaults in `src/services/api.ts` include:

- request timeout default: 14,000 ms;
- total budget default: 25,000 ms;
- max attempts default: 6;
- model-capability discovery is performed before generating content;
- discovery timeout is capped at 2,500 ms for an individual capability lookup, constrained by remaining budget;
- the default model pool is assembled from eligible candidates, with actual availability filtered by the model catalog and capability discovery.

Other task profiles have different settings, including shorter task-specific budgets. `suggestTerms()` currently supplies only `{ lang: reqLang }`, so it appears to use generic defaults. Verify actual runtime behavior, the final model list after filtering, discovery request count, retries, and time spent before the first `generateContent` request.

Do not infer that every fallback candidate is actually called. Inspect the real loop and collect evidence showing which branches were taken.

### 3.5 Diagnostics caveat in `suggestTerms()`

The inspected validation diagnostic append currently appears to use fixed values such as `latencyMs: 0`, `httpAttemptCount: 1`, `retryCount: 0`, and a synthetic model label `suggestTerms`. Audit whether this gives a misleading picture when `callGemini()` actually used discovery, fallback, retries, or multiple HTTP attempts. Do not alter the privacy allowlist or expose raw content. Report this as a measurement/evidence gap if confirmed.

---

## 4. Investigation Scope — Audit All AI Workflows, Not Only Fields

The user reports slow AI responses generally. Inspect all key AI paths in the current baseline and build a workflow matrix.

At minimum include:

| UI / workflow | Source area to trace | Required questions |
|---|---|---|
| Fields → suggested terms | `FieldScreen.tsx`, `suggestTerms()` | Is a task profile missing? Why did all terms fail validation? Why does loading persist? |
| Home → text analysis / paste | `HomeScreen.tsx`, `analyzeText()` | Cache/phrasebook hit vs live call; model discovery; prompt/token size; final processing stages. |
| Home → voice analysis | `HomeScreen.tsx`, `processAudio()` / STT path | Number of sequential Gemini calls; audio validation/Base64 time; STT vs analysis time; cancel/deadline behavior. |
| Conversation → Me / Partner | `ConversationScreen.tsx`, `transcribeSpeech()`, `translateInstantFirstPass()` | Two-stage baseline call count; context/cache/phrasebook short-circuit; optional background Pass 2; when UI stops foreground loading. |
| AI Chat → Flash | `AiChatScreen.tsx`, `sendAiChatMessage()` | Actual request count and response time; history and feedback preparation time; fallback model behavior. |
| AI Chat → Reasoning | `AiChatScreen.tsx`, Reasoning pass functions | Confirm intended multiple passes (draft + audit); distinguish intended quality cost from accidental repeated API requests. |
| Word context / sentence selection | `WordContextModal.tsx` and corresponding API function | Number of calls, prompt size, cache use, loading/error handling. |
| Quests / distractors / roleplay | `QuestScreen.tsx`, quest and dialogue API functions | Whether they use live Gemini, local fallback, or saved data; separate generation from local DB/UI work. |
| Background enrichment | `analyzeBackgroundSecondPass()` and related screen code | Is it truly background? Does it block the primary result or keep a shared spinner active? |

Also inspect shared infrastructure:

- `src/services/api.ts` — `callGemini()`, model routing, key rotation, fallback, retry/backoff, request deadlines;
- `src/services/geminiTransport.ts` — HTTP attempt and timeout behavior;
- `src/services/modelCapabilities.ts` — `/models` discovery cache, timeout and cache invalidation;
- `src/services/secureKeys.ts` — SecureStore initialization/migration behavior;
- `src/services/diagnostics.ts` — safe metrics and stage spans;
- `src/services/aiPrompts.ts` — relevant prompt lengths and response contracts;
- `src/services/network.ts` — online check and connection behavior;
- `src/database/repository.ts` — local cache, phrasebook, and vocabulary access time;
- corresponding screens/hooks/components for loading lifecycle and stale async results.

Do not assume every workflow should be one API call. For example, Conversation's two-stage STT + translation and AI Chat Reasoning's draft + audit may be intentional design choices. Identify unnecessary calls separately from intentional quality passes.

---

## 5. Required Investigation Phases

### Phase 0 — Repository and build provenance

1. Confirm the repository and exact source branch/commit.
2. Confirm the currently installed iOS build is actually from `0bf3b16` (the Product Owner may provide the GitHub build run/artifact metadata). If that cannot be established, mark the installed build's source SHA `UNVERIFIED`; do not assume it matches.
3. Check `git status`, current branch, and worktree. Do not discard or overwrite user changes.
4. Do not switch the working application branch without preserving current state.
5. No changes to `src/`, tests, schema, `app.json`, `package.json`, lockfiles, model catalog, API settings, or prompt files.

### Phase 1 — Screenshot-led source trace

1. Trace the exact user-visible error string to its translation key and throw site.
2. Trace the Fields tab's loading text to its state setter and every path that can clear it.
3. Draw the async call chain from `FieldScreen` through `suggestTerms`, `callGemini`, model discovery, HTTP transport, response parsing, validation, filtering, SQLite reads, and UI rendering.
4. Mark every `await`, timeout, retry, fallback and state update.
5. Identify any promise that is not covered by the current total deadline.
6. Verify whether a response from a previously selected field can race with the currently selected field.

### Phase 2 — Reproduction plan and safe collection

The Agent may not have direct access to the Product Owner's iPhone or private API key. Be honest about that limitation.

Prepare a minimal reproduction protocol that the Product Owner can run on the already installed build. Use at most a small number of controlled requests to avoid unnecessary API costs/quota use.

Record these conditions for each test:

- exact app build SHA (or `UNVERIFIED`);
- device and OS version;
- app language (`en` or `vi`);
- network type (Wi-Fi or 4G/5G), without assuming signal quality;
- selected field key (`daily`, `it`, etc.);
- whether it was automatic load after field switch or manual Refresh;
- number of API keys configured (count only; never record key values);
- approximate elapsed time from tap/field selection to first result or error;
- visible error text and whether loading cleared;
- whether switching fields while loading changes the final UI.

Use no real personal audio or private vocabulary. Use simple, non-sensitive test phrases/fields. Do not ask for API keys, raw request headers, or full transcript/response dumps.

If access to the actual device is unavailable, complete a source-level trace and create a **Product Owner reproduction checklist**; do not fabricate live timings or claim reproduction.

### Phase 3 — Latency decomposition

For every investigated AI workflow, distinguish these stages where applicable:

1. UI event → state enters loading;
2. `ensureOnline()`;
3. SecureStore/key initialization;
4. SQLite cache / Offline Phrasebook lookup;
5. prompt preparation and local filtering;
6. model-capability `/models` discovery;
7. first `generateContent` request;
8. retries / 400 compatibility retry / 429 cooldown / model fallback / key rotation;
9. response body read and JSON parse;
10. Taiwan guardrail and schema validation;
11. local DB writes / state update / render;
12. background Pass 2 completion (must be reported separately from foreground response time).

Report **wall-clock end-to-end time** separately from the sum of measured stage times. Identify whether the current diagnostics truly measure each stage. Do not fabricate missing stage durations.

### Phase 4 — Field term validation root cause

For the Information Technology screenshot:

1. Verify that `r.terms` is non-empty when the error is thrown.
2. Determine the exact per-field validator rejection reasons from safe test fixtures or a privacy-safe local diagnostic method.
3. Compare the actual expected response schema to the prompt and the validator's requirements.
4. Check if model structured output behavior, field naming, Pinyin format, empty strings, or Traditional/Simplified normalization can create the observed failure.
5. Check whether a valid item could be dropped because of an overly strict or incorrectly applied condition.
6. Check how many invalid items and valid items remain; distinguish all-invalid from partially valid response behavior.
7. Determine whether the app should display valid partial results if only some candidates are invalid. This is a product/quality decision; recommend, do not silently change behavior.
8. Explain whether this is:
   - invalid Gemini structured output;
   - prompt/schema mismatch;
   - overly strict application validator;
   - post-processing corruption;
   - locale-specific issue;
   - unsupported/incorrect field prompt;
   - or another proven cause.

**Privacy rule:** Do not print raw term strings, full prompts, full Gemini JSON, API keys, or user-entered vocabulary in logs or reports. Use synthetic fixtures and field-level counts.

### Phase 5 — Loading lifecycle and concurrency audit

For `FieldScreen.loadSuggestions()` and every other affected AI screen:

1. Enumerate every loading state transition (`true` and `false`).
2. Enumerate success, empty-response, invalid-response, thrown-error, timeout, AbortSignal, network-loss, screen-unmount and field-switch paths.
3. Check if `finally` is guaranteed to run and whether its ref conditions can prevent the state from clearing.
4. Test or reason through rapid sequences: Daily → IT, IT → Daily, multiple fast taps, Refresh while loading, navigate away/back, and a second request resolving before the first.
5. Check for multiple concurrent `loadSuggestions` requests and the correctness of `loadingFieldRef`, `latestRequestedFieldRef`, `lastLoadedFieldRef`, and `prevBatchTermsRef`.
6. Check whether a request can remain in-flight beyond its advertised deadline because an awaited setup stage is not bounded.
7. Check whether cancellation or request-generation IDs are required to prevent stale results.
8. Determine whether the UI has an appropriate empty state, retry action, timeout message and recoverable error state.

Do not label this an “infinite spinner bug” unless the reproduction and control-flow evidence prove that the loading state can remain stuck indefinitely.

### Phase 6 — General AI latency audit

For each workflow in Section 4:

- Record which `callGemini()` options it supplies (task profile, timeout, total budget, max attempts, thinking level, signal, deadline, turnId).
- Record the actual number of sequential and parallel Gemini requests by workflow.
- Identify whether `/models` discovery is cached, repeated, invalidated too often, or performed per API key.
- Verify if fallback model ordering contains stale, slow, incompatible, or no-longer-available candidates. Use current authoritative provider evidence if necessary; never rely solely on model names in old documentation.
- Determine whether a 429 causes appropriate waiting and whether the UI makes that wait visible.
- Determine whether text/audio payload sizes and output tokens are appropriate to each task.
- Check if Reasoning's multiple calls are intentional and whether the UI can show a foreground result before optional background enrichment.
- Check whether any screen does duplicate reads, duplicate API calls, or redundant model discovery.
- Check whether caches are actually used for the relevant calls and whether cache keys include required locale/field/context dimensions.
- Separate time spent by Gemini from local work. Do not simply reduce timeouts so the spinner disappears while causing valid answers to fail more often.

### Phase 7 — Existing tests and additional test proposals

1. Inspect existing tests relevant to API fallback, request budgets, cancellation, model capability cache, validation, Field screen logic, and screen async races.
2. Run existing tests only if the environment and dependencies are already ready; record actual commands and exit codes.
3. Do not change or add tests in this audit-only task.
4. Propose targeted tests that should be added before a fix is accepted, including:
   - valid term list accepted;
   - all-invalid term list reports exact safe reason counts;
   - partially valid term list behavior is deterministic;
   - model response with CJK accidentally in Pinyin is handled as intended;
   - missing/empty Pinyin behavior is explicit;
   - malformed/missing `terms` response has a distinct error;
   - timeout clears loading and allows retry;
   - network/API failure clears loading;
   - rapid field switching never displays stale suggestions under the wrong field;
   - older request completion cannot clear the newer request's loading state;
   - duplicate Refresh is blocked or safely deduplicated;
   - multiple API keys/model fallback stays within the total budget;
   - `/models` discovery is accounted separately from generation requests;
   - Reasoning and background Pass 2 do not block a foreground result unless intentionally specified.

---

## 6. Required Metrics and Report Tables

### 6.1 AI Workflow Latency Matrix

Create a table with at least these columns:

| Workflow | Foreground API calls | Optional/background calls | Profile | Default request timeout | Total budget | Max attempts | Model discovery | Cache path | Known latency risk | Evidence status |
|---|---:|---:|---|---:|---:|---:|---|---|---|---|

Use actual values from code. If a field or runtime measurement is unavailable, write `NOT MEASURED` or `NOT VERIFIED`.

### 6.2 Fields Suggestion Root-Cause Table

| Question | Evidence | Finding | Confidence | What remains unknown |
|---|---|---|---|---|
| Why does IT show “All returned term suggestions failed validation”? | | | | |
| Which validator rule(s) rejected the items? | | | | |
| Was HTTP 200 received? | | | | |
| How many models were discovered? | | | | |
| How many generateContent attempts occurred? | | | | |
| What was total wall-clock latency? | | | | |
| Why does Daily show a prolonged spinner? | | | | |
| Can switching fields create stale/in-flight requests? | | | | |
| Does `finally` always clear loading? | | | | |

### 6.3 Slow AI Functions Ranking

Rank investigated workflows by measured latency only when real comparable measurements exist. Otherwise rank **potential latency risks from source inspection** and label the ranking `SOURCE-BASED RISK — NOT LIVE MEASUREMENT`.

Do not invent milliseconds, percentile latency, success rates, or provider availability.

### 6.4 Severity and Impact

Use:

- `P0`: data corruption, credential/privacy exposure, or app unusable;
- `P1`: main learning/AI workflow repeatedly unusable or no recovery;
- `P2`: significant delay or recoverable AI workflow failure;
- `P3`: minor UI/diagnostic issue with workaround.

Classify each finding separately for:

1. course-demo impact;
2. technical correctness impact;
3. privacy/security impact.

Do not inflate severity. The user is preparing a course submission.

---

## 7. Strict Scope — Audit Only, No Fixes Yet

This is an investigation task, not authorization to redesign the AI architecture.

**DO NOT:**

- edit application source code under `src/`;
- alter `callGemini()`, model catalog/order, timeout budgets, retry limits, token budgets, prompt text, or model names;
- modify validators or weaken validation to suppress the screenshot error;
- turn off validation or silently accept invalid AI terms;
- add streaming, new AI providers, a backend proxy, new paid service, new API key, or new dependency;
- enable One-Call audio (`audio_one_call_enabled` must stay `'0'`);
- modify database schema/migrations or delete user data;
- change localization semantics or remove existing bilingual behavior;
- log raw prompts, responses, transcripts, API keys, Authorization headers, or private vocabulary;
- claim an actual device reproduction if you did not access the Product Owner's device;
- fabricate provider response times or model availability;
- fix UX-P2/P3/P4 or unrelated feature backlog;
- change `FINAL_PROJECT_PROPOSAL.md` or any submission deliverable content as part of this audit;
- merge into `master`, `main`, or any protected/application branch.

If you discover a likely fix, document:

1. exact root cause;
2. smallest proposed code change;
3. behavior before/after;
4. risks and regressions;
5. exact tests required;
6. rollback plan;
7. whether the Product Owner must approve a model, quality, latency, UX, or cost trade-off.

**Stop after the audit and wait for the Product Owner to authorize a separate fix task.**

---

## 8. Evidence Branch and File Deliverables

First verify the current remote refs and working-tree state. Do not overwrite an existing branch. Create a documentation-only branch from the latest appropriate evidence head, ideally the current `docs/course-submission-functional-test-pass` head if it still matches the recorded commit. Suggested branch name:

`docs/ai-latency-and-field-suggestions-audit`

If the name already exists, choose a unique safe name and explain it. Do not alter the application code branch.

Create these English Markdown reports under:

`docs/project-evidence/ai-latency-and-field-suggestions-audit/`

1. `AI_LATENCY_AND_LOADING_AUDIT.md`
   - executive summary;
   - exact baseline and method;
   - all-AI workflow latency matrix;
   - end-to-end call-chain diagrams;
   - model discovery/fallback/retry analysis;
   - source-based risk vs live measurements;
   - prioritized findings.

2. `FIELD_TERM_SUGGESTIONS_VALIDATION_ROOT_CAUSE.md`
   - exact mapping of screenshot alert to throw site;
   - validator contract and safe rejection reason counts;
   - prompt/schema/response compatibility analysis;
   - likely root cause with evidence and confidence;
   - what still requires device/live reproduction.

3. `FIELD_LOADING_STATE_AND_ASYNC_RACE_REVIEW.md`
   - all loading transitions;
   - request concurrency and stale response analysis;
   - error/timeout/unmount/field-switch handling;
   - whether a stuck spinner is proven, disproven, or unknown;
   - smallest proposed correction if required.

4. `AI_WORKFLOW_LATENCY_MATRIX.md`
   - Home, Conversation, AI Chat Flash/Reasoning, Fields, Word Context, Quests/Roleplay, background Pass 2;
   - API call counts, task profiles, budgets, retries, discovery, cache, validation, UI completion.

5. `AI_REPRODUCTION_AND_TEST_PLAN.md`
   - minimal safe steps to reproduce both screenshots;
   - network/4G vs Wi-Fi comparison protocol;
   - controlled measurements and privacy rules;
   - focused new automated test cases proposed (not implemented).

6. `PRODUCT_OWNER_AI_RETEST_CHECKLIST.md`
   - exact step-by-step actions for Product Owner on iPhone;
   - what to record and what screenshot/diagnostic output to send back;
   - how to distinguish request latency from loading-state failure;
   - do not request secrets or raw response content.

7. `AI_AUDIT_ISSUE_REGISTER.md`
   - finding ID, severity, impact, exact source path/line, evidence, confidence, recommended next action, owner, approval requirement.

8. `AI_LATENCY_AUDIT_CHANGELOG.md`
   - documentation-only changes, date, source baseline, branch, commit, and what was not changed.

Update only the relevant navigation links in `docs/project-evidence/README.md` and `docs/project-evidence/final-submission/Project_Evidence_Index.md` if needed. Do not rewrite old evidence or change the prior test results. Do not modify `COURSE_SUBMISSION_READINESS_REPORT.md` unless a short link to this audit is appropriate; preserve its historical snapshot.

Run and record:

- `git diff --check`;
- relative Markdown link validation;
- documentation-only path audit (`src/`, `tests/`, config, schema unchanged);
- secret/privacy keyword scan to ensure no credentials or raw user data entered reports;
- confirm source code branch and commit still match the baseline;
- confirm no merge to protected branches.

Commit and push only the documentation branch if the repository state is clean and all documentation checks pass. Report exact commit SHA and changed files.

---

## 9. Product Owner Inputs — Request Only What Is Truly Needed

The Product Owner has already supplied two screenshots. Do not ask for them again.

After completing all source analysis, if live reproduction remains impossible, request only the missing evidence. Prefer:

- app build run URL / artifact metadata confirming which commit was installed;
- approximate seconds from tapping Refresh to result/error;
- whether it eventually stops or remains spinning indefinitely;
- whether the same field fails on Wi-Fi as well as 4G;
- safe, copied Diagnostics output from the app, after verifying it contains no API key, transcript, translated text, file URI or personal data;
- whether one or multiple Gemini keys are configured (count only);
- which AI workflow is slow (Fields, Home, Conversation, AI Chat Flash, AI Chat Reasoning, Word Context, Roleplay).

Do not ask the user to paste the API key. Do not ask them to expose it in a screenshot or send it to the Agent.

---

## 10. Final Response Format to Product Owner (Vietnamese)

When the audit is complete, return a Vietnamese report with these sections:

1. **Kết luận tổng quát:** Is this a confirmed bug, multiple bugs, network/model latency, or still partly unknown?
2. **Hai lỗi trong ảnh:** Explain precisely the validation error and prolonged loading state; distinguish proven facts from hypotheses.
3. **AI nào đang chậm:** Provide a matrix for every audited AI workflow, separating real measurements from source-based risk.
4. **Nguyên nhân gốc:** Cite exact file paths, functions, relevant lines, and the evidence supporting each root cause.
5. **Tác động:** Which workflows are affected, how often the issue can happen, and severity.
6. **Có cần sửa trước khi nộp không?:** Recommend only fixes necessary for a stable course demo; keep advanced optimization out of scope unless it blocks the demo.
7. **Đề xuất xử lý tiếp theo:** Smallest safe fix and a separate task boundary, but do not implement it before approval.
8. **Những gì Product Owner cần thử:** Give short, clear device steps and precisely identify the diagnostics to provide.
9. **Git evidence:** documentation branch, commit SHA, changed files, and confirmation that application source code is untouched.

Do not conclude “AI đã được fix” unless a separate authorized implementation and verification task has actually been completed.

---

## 11. Completion Criteria

This audit is complete only when:

- both screenshots have been mapped to exact source paths and state/error transitions;
- the `SUGGEST_TERMS_ALL_INVALID` path has been traced and its validator conditions documented;
- the Field loading lifecycle has been audited for request overlap, timeout, errors and stale results;
- all major AI workflows have a source-based call-count/profile/timeout/retry analysis;
- real runtime timings are clearly separated from source-based inference;
- existing tests have been inspected and any additional required tests proposed;
- no application code or configuration has been changed;
- privacy-sensitive values have not entered logs or evidence;
- documentation and navigation are committed to a separate evidence branch;
- the Product Owner receives a concrete Vietnamese explanation and a short next-step checklist.

**Do not mark this task complete just because the Markdown reports were created. The reports must contain the actual source audit, evidence, uncertainty, and actionable findings.**
