# DaiDai 2.0 — Unified AI Latency & Field Reliability Fix, Full Regression, and iOS IPA Build

**Execution type:** Authorized code-fix + automated regression + CI + conditional iOS IPA build  
**Project:** DaiDai 2.0 academic course prototype (not a publicly released or commercial product)  
**Date context:** 15 December 2026, Asia/Taipei  
**Repository:** `Mincow271104/Daidai`  
**Exact code baseline:** `fix/cloud-audio-benchmark-and-privacy-corrections` @ `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994`  
**Prior audit evidence branch:** `docs/ai-latency-and-field-suggestions-audit` @ `f5dcd68d706d1b17f0fea770ec7509b94a2b0671`

---

## 0. Mission and Required Outcome

Act as the senior React Native / Expo / TypeScript engineer, Gemini API integration engineer, QA lead, and evidence maintainer for DaiDai 2.0.

The Product Owner has explicitly authorized one consolidated remediation cycle. You must:

1. Fix the 11 root-cause issues in the prior AI Latency & Field Suggestions audit, not merely hide their visible symptoms.
2. Apply consistent, task-appropriate Gemini model/thinking/timeout policies to the other affected AI workflows identified by the audit.
3. Fix the Fields loading lifecycle, request races, cancellation, cache behavior, output validation, and diagnostics.
4. Add deterministic regression tests for every corrected failure mode and for cross-feature regressions.
5. Run the complete project test and static-check suite on the resulting code commit.
6. Push a dedicated code branch and obtain a successful GitHub Actions CI run for that exact commit.
7. **Only after all required quality gates pass**, trigger the existing iOS IPA build workflow for the exact tested commit, verify the build run and artifact, and provide the artifact location/link and installation/signing limitations.
8. Preserve all useful academic evidence for the course submission: before/after latency data, exact commit SHAs, test results, CI run, IPA build identity, known limitations, and truthful AI-assistance contribution records.

This is a reliability and performance correction cycle, not a feature-expansion cycle. Do not start UX-P2/P3/P4, cloud sync, F0 DSP, store publishing, or other postponed roadmap items.

### 0.1 Definition of success

The task is complete only when all of the following are true:

- The Fields validation error is fixed at its source and covered by tests.
- The Fields spinner has bounded, correct lifecycle behavior and cannot be left stuck by stale requests or race conditions.
- AI fallback no longer repeatedly spends 14 seconds on unsuitable models because a caller omitted thinking configuration.
- 429 handling distinguishes account/project billing restrictions from model-specific or transient quota/rate-limit responses; it neither stops healthy fallback prematurely nor bypasses a real account billing block.
- Other affected AI functions use explicit task policies and cancellation/deadline semantics appropriate to their workflow.
- Diagnostics can explain safe failure categories and stage latency without storing API keys, prompts, user speech, translations, raw response bodies, or other sensitive content.
- Full regression tests, static checks, and GitHub CI pass on the final code commit.
- An iOS IPA artifact is built from that same final tested commit. If the existing workflow produces an unsigned IPA, clearly label it **unsigned** and explain the signing/sideload requirement; never claim it is directly installable unless verified.
- A complete evidence package is committed and pushed separately from application code.

If a required gate fails, do not claim success and do not produce an IPA as though it were a validated release candidate. Fix the issue and rerun the relevant gates. If the IPA build infrastructure itself is unavailable after code gates pass, document that as a build blocker with the exact error and do not fabricate an artifact.

---

## 1. Product, Architecture, and Evidence Constraints

### 1.1 Correct project scope

DaiDai 2.0 is an **academic course project / prototype** being developed for demonstration, evaluation, and submission. It has not been publicly released and is not being prepared for public or commercial distribution in this cycle.

Do not treat Google public-distribution eligibility, Play Store/App Store release, commercial operations, or production SLA as blockers for this academic prototype. Keep any future public-release/legal questions clearly separate from course submission and from this technical fix.

### 1.2 Preserve core product decisions

Do not silently change or regress:

- Six-tab navigation: Conversation, AI Chat, Home, Vocab, Quests, Field.
- Taiwanese Mandarin output: Taiwan Traditional Chinese (`zh-TW`), accurate tone-marked Pinyin, Vietnamese/English support, and Taiwan-specific language guardrails.
- BYOK design and secure key storage. Never commit or print API keys. Gemini keys must continue to be sent through the `x-goog-api-key` header, not URL query strings.
- Cloud Audio Disclosure and its versioned acknowledgement behavior.
- Allowlisted diagnostics and privacy restrictions.
- Existing SQLite schema/data compatibility, vocabulary deduplication, FSRS semantics, offline quiz behavior, backup format, and user settings.
- Existing two-stage Cloud Audio behavior as the default. Keep `audio_one_call_enabled = '0'` / One-Call OFF by default. Do not promote experimental One-Call based on mock tests or workstation probes.
- Existing AI prompts and domain semantics unless a minimal change is demonstrably needed to enforce valid output or control latency. Do not weaken language quality or Taiwan guardrails to make tests pass.

### 1.3 Preserve current course evidence

Prior evidence says the baseline `0bf3b16` passed 133 unique automated checks (122 JavaScript/Node + 11 Python), TypeScript, Expo Doctor, Expo dependency/config checks, and prior CI `49110636834`. These are historical baseline results, not proof that your new commit passes.

After this remediation, rerun tests on the **new code commit** and record new results separately. Never reuse the old count or old CI run as evidence for the new code. Never claim live Gemini quality or physical-device tests were performed unless you actually performed them.

### 1.4 Branch and repository safety

Use dedicated branches. Suggested names:

- Code: `fix/ai-latency-field-suggestions-reliability`
- Evidence: `docs/ai-latency-field-suggestions-fix-evidence`

Before creating a branch:

1. Fetch remotes and inspect all relevant local/remote branches and exact commit heads.
2. Confirm the starting code HEAD is exactly `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994` (or stop and explain if repository state differs; do not silently substitute another baseline).
3. If a suggested branch already exists, inspect it. Do not overwrite or force-push it. Choose a unique suffix if needed.
4. Keep code and evidence commits separate.
5. Never merge into `master`, `main`, or `develop`; do not change the default branch; do not modify `FINAL_PROJECT_PROPOSAL.md`.
6. Do not rewrite Git history or force-push.
7. Do not include `.env`, API keys, local manifests/audio, real recordings, generated private data, or machine-specific files.
8. Keep the working tree clean before switching branches. Do not discard user changes. If untracked or modified user files are present, preserve them and work around them.

The prior audit branch and reports are important historical evidence. Do not rewrite or delete them.

---

## 2. Root-Cause Audit Findings — All 11 Items Must Be Addressed

Use the prior audit as the source of the issue definitions:

`docs/ai-latency-and-field-suggestions-audit/AI_AUDIT_ISSUE_REGISTER.md`

Audit code baseline: `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994`.

### AI-AUD-01 — Missing task profiles / thinking level across AI functions (P0)

Affected functions identified by the audit include:

- `suggestTerms()`
- `explainWordInContext()`
- `classifyTopicForContent()`
- `analyzeChunks()`
- `generateFullDialogueScenario()`
- `generateDialogueTurn()`
- `generateQuests()` (only the paths that actually invoke Gemini; retain offline quiz behavior)
- AI Chat Flash and Reasoning callers, which do not correctly use the declared `GEMINI_TASK_PROFILES.AI_CHAT` configuration.

Problem: calls fall back to generic `MODEL_POOL`, undefined `thinkingLevel`, 14-second per-attempt timeout, 25-second total budget, and up to 6 attempts. Audit probes observed non-Flash-Lite models timing out at ~14 seconds when thinking configuration was omitted.

Required correction:

1. Define/use explicit task profiles for every latency-sensitive AI function. Avoid a one-size-fits-all profile.
2. Ensure the fallback models used by a task receive a thinking configuration explicitly supported by each selected model. For short extraction/translation/classification tasks, use an explicitly tested low-latency setting such as `minimal` where supported.
3. Preserve the deliberate educational quality of AI Chat Reasoning. Do not blindly downgrade Reasoning to Flash or remove its self-audit behavior. Give Flash and Reasoning explicit policies. Reasoning must use a shared logical-turn deadline across its sequential passes and must not silently consume two independent 25-second budgets.
4. Make each profile's primary/fallback model order evidence-based and compatible with the current authoritative model catalogue. Re-check current model availability/capabilities at execution time. Do not assume a model ID is permanently available merely because it appeared in the December 15 probe.
5. Ensure `taskProfile`, `thinkingLevel`, `timeoutMs`, `totalBudgetMs`, `maxAttempts`, `signal`, and `deadlineAtMs` are propagated through every applicable call chain.
6. Add automated tests proving the selected profile and thinking settings are actually used by each affected call path.

### AI-AUD-02 — Field suggestion token cap, truncation, schema, and validation (P0)

Audit evidence:

- `FieldScreen` asks for 14 suggestions to allow filtering down to 8.
- `suggestTerms()` passes `maxTokens = 1000`; `callGemini()` clamps this to 1,024 output tokens.
- The audit measured 763–824 candidate tokens for 14 valid IT terms on successful probes, leaving limited headroom.
- `repairTruncatedJson()` can syntactically close a partial JSON object without restoring missing required fields.
- `TERM_ITEM_SCHEMA.pinyin` has no descriptive constraint preventing Hanzi in the Pinyin field.
- `suggestTerms()` validates raw objects before normalization and throws `SUGGEST_TERMS_ALL_INVALID` if all terms are rejected.

Required correction:

1. Choose an output-token budget based on measured output distribution for the requested count and language. The audit suggested at least 2,048 for the 14-term request; verify the selected value with real schema-constrained output and do not increase it without reason.
2. Add clear schema descriptions for Pinyin: Latin Pinyin with tone marks, separated syllables, no Hanzi, and no explanatory Chinese annotations. Keep the schema and prompt consistent.
3. Detect `finishReason` and truncation explicitly. Do not treat a repaired partial object as a complete successful list. Keep JSON repair only where it is safe and testable.
4. Validate the shape before normalizing, but distinguish missing required content from harmless formatting. Normalize only safe, deterministic cases; never fabricate missing translations/Pinyin or relax the validator to accept broken data.
5. If structured generation is truncated or all entries fail validation, implement at most one bounded recovery attempt with an explicit format-correction strategy and a shared deadline. Avoid unbounded regeneration or silently accepting empty/invalid lists.
6. Keep partial valid entries when appropriate, with a clear safe UI state, rather than throwing away an otherwise useful batch because one entry is invalid.
7. Preserve Taiwan Traditional Chinese normalization and Pinyin integrity. Never remove meaningful content by indiscriminate regex cleanup.
8. Add test fixtures for: valid bilingual term; Hanzi accidentally included in Pinyin; missing `tw_traditional`; missing Pinyin; malformed/truncated JSON; `MAX_TOKENS`; mixed valid/invalid list; empty list; recovery success; recovery failure; no endless retry.

### AI-AUD-03 — Diagnostics cannot explain validation failures (P1)

Current problems identified:

- `model: 'suggestTerms'` is not a valid model identifier and is sanitized to `unknown`.
- `latencyMs` is hardcoded as 0.
- `valid_terms:N` warning is dropped by the allowlist.
- Per-field validator reasons are discarded.
- `SUGGEST_TERMS_INVALID` and `SUGGEST_TERMS_ALL_INVALID` are not in the error-code allowlist and collapse to `UNKNOWN_ERROR`.

Required correction:

1. Record the actual safe model ID and measured latency from the AI transport result, not an operation label masquerading as a model ID.
2. Record an allowlisted operation/task label separately from model ID.
3. Record aggregate validation counters only (e.g. counts of `missing_original_term`, `missing_tw_traditional`, `invalid_pinyin_type`, `invalid_vi_type`, `valid_terms`, `dropped_invalid_terms`). Never record raw term content or prompts.
4. Add only safe, narrowly defined error and warning codes to diagnostics allowlists. Keep bounded cardinality and avoid arbitrary strings.
5. Preserve HTTP status, finish reason category, usage token counts, attempt counts, retry/fallback count, model-discovery time, request time, parse/validation time, and total latency where safely available.
6. Do not store API keys, raw HTTP bodies, prompt text, transcripts, translations, or user vocabulary in diagnostics.
7. Add sentinel privacy tests using fake secrets/transcripts to prove none can leak.

### AI-AUD-04 — Timeout cooldown and overly broad 429 billing classification (P1)

Audit probe:

- Transient 503/timeout fallback can revisit slow models on the next request because a model timeout does not trigger cooldown.
- The 429 classifier can interpret generic text such as “check your plan and billing details” as a hard billing/tier restriction, stopping fallback even when another model may be usable.

Required correction:

1. Mark a model temporarily unhealthy/cooldown after a genuine model timeout or repeated 503/5xx, but **do not** cooldown on a caller-initiated cancellation or unmount.
2. Give cooldown a bounded TTL and reset/recover safely. Do not permanently blacklist a model based on one transient failure.
3. Parse structured provider error details and distinguish:
   - account/project billing disabled or genuinely hard account-tier restriction;
   - project-wide daily quota exhaustion;
   - model-specific quota / RPM / RPD / capacity restriction;
   - transient 429/rate limiting with Retry-After;
   - 503/UNAVAILABLE/high demand;
   - network failure/timeout.
4. Only stop fallback for a confirmed hard account-level block. Permit appropriate alternate-model/key fallback for model-specific or transient limits.
5. Respect `Retry-After` without sleeping past the shared deadline. Do not create retry storms or parallel probes.
6. Add deterministic tests for structured and textual 429 variants, generic billing wording, hard billing disabled, project quota, model quota, 503, timeout, external abort, cooldown expiry, and fallback to a healthy model.

### AI-AUD-05 — Fields request races, no cancellation, stale responses (P1)

Required correction in `FieldScreen.tsx` and the relevant API call path:

1. Use an `AbortController` for the active field-suggestion request; pass `signal` through `suggestTerms()` to `callGemini()` and transport.
2. Use a monotonically increasing `requestId` (not `fieldKey` equality alone) to identify the latest request.
3. Abort the prior request whenever the selected field changes, a newer refresh starts, the Fields screen blurs/unmounts, or the component unmounts.
4. Set request identity/guards before awaiting network preflight (`ensureOnline`) so the pre-spinner race is closed.
5. Ensure every request's `finally` may update UI only if it is still the latest active request. An older `Daily` request must never clear a newer `Daily` spinner or overwrite its results in a `Daily -> IT -> Daily` sequence.
6. Treat user abort as cancellation, not as an AI error alert.
7. Ensure loading always ends on success, empty result, validation error, timeout, network failure, abort, and unmount.
8. Avoid state updates after unmount.

### AI-AUD-06 — No Fields cache and unwanted prefetch (P1)

Required correction:

1. Gate automatic loading on `useIsFocused()` / actual Fields-tab focus. Do not make an API request merely because the tab component mounted in the background.
2. Add a bounded cache for field suggestions keyed at minimum by `fieldKey + locale + prompt/schema version`. Consider user vocabulary/exclusion fingerprint only if necessary to avoid showing saved items; never use raw secrets.
3. Define a documented TTL and bounded memory/storage policy. Do not add a database schema migration unless it is clearly necessary and approved by evidence; prefer existing `ai_cache` or an in-memory cache if it meets persistence and correctness needs.
4. Manual Refresh must bypass or invalidate the relevant cache intentionally.
5. A successful add-to-vocabulary action must update/invalidate cached suggestions so saved terms do not reappear.
6. Do not show stale cached content as a new live AI result. Clearly distinguish cached content while refreshing if retained on screen.
7. Test cold focus, tab not focused, focus/blur, cache hit, expiry, manual refresh, locale separation, field separation, and cache invalidation.

### AI-AUD-07 — Exclusion list incorrectly mixes unrelated scopes and old batches (P1)

Current source calls `getAllVocabulary()` without a scope, loads Communication and Domain content, pushes saved terms before recent-batch exclusions, and then `suggestTerms()` truncates the list to 80 items. Unrelated conversation sentences can crowd out previous field terms.

Required correction:

1. Use appropriately scoped vocabulary (`domain` for field suggestions) and preferably active-field/category terms where the schema supports it.
2. Put the most relevant exclusions first: recent batch terms and saved terms in the active field/scope. Deduplicate normalized terms.
3. Do not include long unrelated communication sentences in an IT exclusion list.
4. Bound prompt exclusion length and item count. Record counts only, not the actual excluded text.
5. Test with at least 50 Communication entries plus saved Domain entries and previous suggestions; verify recent/active field exclusions survive the cap and irrelevant sentences are not included.

### AI-AUD-08 — AI Chat Reasoning can spend up to two independent 25-second budgets (P2)

Required correction:

1. Wire the declared AI Chat profile(s) into the actual Flash and Reasoning callers.
2. Preserve the current Flash vs. two-pass Reasoning product behavior and quality intent.
3. Give each logical user message one shared turn deadline across sequential Reasoning passes, including key init, model discovery, generation, parsing, and persistence stages where applicable.
4. Define bounded phase budgets so Pass 1 cannot consume the entire turn budget and Pass 2 cannot continue after the turn deadline.
5. Add `AbortController` propagation. Abort when the user switches session, starts a new session, cancels an in-flight task, or leaves/unmounts the screen. Ensure the old response cannot appear in a new session.
6. If full two-pass reasoning cannot finish within the budget, return the best valid Pass 1 response with a truthful partial/refinement status rather than leaving the UI spinning or dropping all useful content. Do not claim Pass 2 succeeded if it did not.
7. Do not silently change Reasoning to Flash or reduce all reasoning to `minimal` solely to meet a timing target.
8. Add tests for Pass 1 success/Pass 2 success, Pass 2 timeout, Pass 1 timeout, abort on session switch, and stale-response protection.

### AI-AUD-09 — Word Context sequential calls have no cancellation / stale-word protection (P2)

Required correction:

1. Add an explicit lightweight task profile for `explainWordInContext()` and `classifyTopicForContent()`.
2. Share one bounded overall deadline across sequential explanation and topic classification where they form one user action.
3. Abort when the modal closes, word changes, another lookup starts, or component unmounts.
4. Use request IDs to prevent a previous word's result replacing the current word's result.
5. Use cache appropriately and avoid duplicate topic classification.
6. Keep valid explanation content if optional topic classification fails; do not turn a useful successful explanation into a total failure unless the product contract requires it.
7. Add tests for close/reopen, A-to-B word switching, one request only, cache hit, classifier failure, and timeout.

### AI-AUD-10 — Cold model capability discovery adds serial latency (P2)

Required correction:

1. Inspect `modelCapabilities.ts` and current cache behavior (10-minute TTL noted in audit).
2. Ensure concurrent calls for the same key do not perform duplicate model discovery. Reuse one in-flight discovery promise safely.
3. Keep discovery bounded by a strict deadline and cancellation.
4. Consider persisting the model-capability intersection only if needed and safely keyed by a SHA-256 key fingerprint (never raw API key). Do not persist sensitive provider response bodies.
5. Invalidate cache on key changes, model catalogue changes, relevant errors, and TTL expiry.
6. Prefer safe cache warming after the app is online only if it does not trigger an unwanted request before the user opens a feature or consume quota unexpectedly.
7. Test cold start, warm cache, concurrent first calls, key rotation, TTL expiry, invalidation, and discovery timeout.

### AI-AUD-11 — Home paste and Dialogue generation cannot cancel in-flight calls (P2)

Required correction:

1. Add a cancellable, bounded task lifecycle for Home paste analysis (`analyzeText`) with cancellation on navigation/unmount or a newer submission.
2. Add cancellation on Dialogue modal close/unmount and when a newer scenario generation replaces the previous operation.
3. Pass `signal` and a shared `deadlineAtMs` through all nested AI calls.
4. Prevent stale responses updating closed or replaced UI.
5. Ensure cancellation is silent/neutral in UI and does not show an ordinary network/AI error.
6. Add deterministic tests for cancel, unmount, repeated submit, and stale result protection.

---

## 3. Cross-Cutting AI Latency Policy

Create a concise, explicit policy table in code or a strongly typed configuration. Each AI feature should be assigned a suitable profile, not allowed to fall through accidentally to a generic profile.

At minimum, review and assign profiles for:

| Workflow | Required behavior |
|---|---|
| Home voice STT + analysis | Preserve existing tested audio profile and shared deadline; keep One-Call OFF by default |
| Home pasted text analysis | Short text-analysis profile; cancellable |
| Conversation STT + translation Pass 1 | Preserve existing low-thinking audio profile and shared foreground deadline |
| Conversation Pass 2 | Separate, bounded background profile; cancellation on session change |
| AI Chat Flash | Explicit fast profile and cancellation |
| AI Chat Reasoning | Explicit two-pass profile with shared overall deadline and partial-result policy |
| Fields term suggestions | Dedicated `FIELD_TERM_SUGGESTIONS` profile (or demonstrably equivalent explicit profile), low-latency model ordering, explicit supported thinking setting |
| Word Context explanation/classification | Lightweight profile(s), shared action deadline and cancellation |
| Analyze Chunks / classify topic | Short structured-output profile |
| Roleplay scenario and turn generation | Explicit bounded profile; modal cancellation |
| AI-generated Quest creation | Explicit profile only where Gemini is actually used; preserve offline review/quiz path |

### 3.1 Model selection rules

- Re-read the current authoritative model catalogue and available-model discovery rules. Do not hard-code a stale December 15 result as a permanent availability guarantee.
- Use empirical evidence from the audit as a reason to retest the candidate pool, not as an unconditional production promise.
- The audit observed `gemini-3.5-flash-lite` transient 503s; `gemini-flash-lite-latest` and `gemini-3.1-flash-lite` had faster successful results; several non-lite models timed out when thinking was omitted. Re-test sequentially and avoid parallel load that itself creates 429s.
- A fallback model must receive an explicit supported `thinkingLevel`, not inherit an accidental undefined setting.
- Avoid retrying a known unhealthy model repeatedly within its cooldown.
- Do not use a model just because it is fast if the current catalogue says it is retired, restricted, or incompatible with `generateContent`.
- Never switch models or turn off Reasoning in a way that changes the app's visible product promise without documenting it.

### 3.2 Latency budgets and user experience

Define separate per-attempt timeout and per-logical-task deadline. Keep them finite and realistic for mobile 4G. Use the following as engineering targets to validate and tune, not as guaranteed provider SLAs:

- Healthy Fields suggestions on a warm/healthy connection: target median around 3–7 seconds; do not let ordinary successful path wait 25 seconds.
- Fields failure/timeout path: leave loading state within a bounded task deadline (target no more than ~12–15 seconds for the lightweight suggestions action), display a helpful retry state, and never continue silently.
- Flash chat and simple word lookup: prefer a short response path; report measured p50/p95 rather than promise a fixed duration.
- Reasoning mode may legitimately take longer than Flash, but should show honest progress and have an explicit shared ceiling/cancellation path.
- Voice STT + translation may require more time due audio upload and two stages; keep the established task-specific audio budget and explain stage measurements.

Do not reduce response quality by simply shrinking every timeout or token budget. Tune model selection, thinking settings, fallback behavior, caching, and output budget together.

### 3.3 No unbounded loading

Every AI UI flow must enter a terminal state on:

- success;
- valid empty result;
- validation failure;
- authentication failure;
- quota/rate limit;
- transient provider failure;
- network disconnection;
- timeout/deadline exceeded;
- user cancellation;
- screen/modal unmount;
- newer request superseding an older request.

If a cache or previous result is available, define whether it remains visible during refresh. Do not leave a blank page with an endless spinner.

---

## 4. Required Fields UX Behavior After Fix

The Fields screen is the user's reported failure point. Give this screen special attention.

1. Do not fetch suggestions before the Fields tab is actually focused.
2. On the first visible load, show loading immediately after request ownership is established, not before the network preflight with no UI feedback.
3. Display a single clear loading indicator and optionally an elapsed/progress hint; do not imply a percentage if no real progress is available.
4. Preserve existing suggestions while a manual refresh runs, where appropriate, and label them as previous/cached until new results arrive.
5. Provide a retryable error state for network/timeout/provider errors. Do not show raw internal stack traces or provider bodies.
6. When the entire batch is invalid, record safe aggregate reason codes and show a localized, understandable message such as “Could not format valid suggestions. Please retry.” Do not expose internal `SUGGEST_TERMS_ALL_INVALID` code to users.
7. Distinguish “no new terms after exclusion” from “AI returned malformed data” and from “network failed”.
8. Prevent the user from adding the same term twice. Saved button state must remain correct when cache is refreshed.
9. Ensure field switching never displays terms for a different active field.
10. Ensure a failed request can be retried by Refresh or by leaving and re-entering Fields.
11. Use the selected UI language consistently for loading, empty, and error messages in both VI and EN.
12. Do not add unrelated UI polish or new settings as part of this fix.

---

## 5. Testing Requirements — Must Be Added and Run

Tests are required for behavior, not merely source-string assertions. Use the project's existing testing conventions. Add fixtures with synthetic data only.

### 5.1 Fields and suggestion tests

- Valid `terms` array with 14 structured bilingual entries.
- Pinyin includes parenthetical Hanzi and safe normalization behavior is deterministic.
- Missing/malformed `original_term`, `tw_traditional`, `pinyin`, `vi`.
- Partial valid batch: valid items are retained while invalid items are counted and omitted.
- Entire batch invalid: one bounded recovery, then a clean terminal error state.
- `MAX_TOKENS` / truncation detection; incomplete JSON is never counted as complete success.
- Output-token budget and schema description assertions.
- Field suggestions use explicit `FIELD_TERM_SUGGESTIONS` profile and explicit thinking configuration.
- Scope exclusion: Communication data does not pollute Domain field prompts.
- Exclusion prioritization: saved active-field terms and recent batches survive the prompt cap.
- Cache key separation by field and locale; TTL expiry; manual refresh bypass; cache invalidation after save.
- No AI request on hidden/unfocused Fields tab.

### 5.2 Fields race/cancellation tests

Test at least:

- Daily -> IT.
- Daily -> IT -> Daily (same field repeated while first request is in flight).
- Rapid repeated Refresh taps.
- Ensure-online pending while changing field.
- Switch tab while request is in flight.
- Unmount while request is in flight.
- Timeout while a newer request starts.
- Old request resolves after new request.
- Old request rejects after new request.
- Abort must not show error alert or turn off the new spinner.
- Loading exits after every terminal outcome.
- Failed load can retry; `lastLoadedFieldRef` must not incorrectly mark a failed fetch as successful.

### 5.3 Gemini fallback and model capability tests

- Primary model returns 503 then healthy fallback succeeds.
- Model-specific 429 then healthy fallback succeeds.
- Hard account billing disabled returns a truthful terminal error and does not rotate endlessly.
- Project-wide quota exhaustion is classified separately.
- Generic “check plan and billing details” text is not by itself sufficient to declare a hard billing block.
- Retry-After is bounded by remaining deadline.
- Timeout triggers cooldown only if not caused by caller abort.
- Cooldown expiry restores eligibility.
- No duplicate concurrent `/models` discovery for the same key.
- Warm capability cache avoids repeated discovery.
- Key rotation invalidates appropriate cache without storing raw key.
- Every fallback uses an explicit supported thinking configuration.
- Attempt count and total deadline are enforced.

### 5.4 Other AI workflows

- Home pasted text analysis cancel/new request/unmount.
- Word Context A -> B race, modal close, cancellation, explanation success + classifier failure.
- AI Chat Flash profile and response.
- AI Chat Reasoning shared deadline, Pass 1 success, Pass 2 success, Pass 2 timeout partial result, Pass 1 failure, session switch abort.
- Roleplay custom scenario generation cancel on close.
- Dialogue turn generation uses the correct bounded profile.
- AI Quest generation profile only on online-generation path; Offline Quests remain offline and do not call Gemini.
- Conversation/Home audio paths are not regressed and retain One-Call OFF.

### 5.5 Diagnostics privacy tests

Use unique fake sentinel values for:

- API key;
- prompt text;
- spoken transcript;
- translation output;
- raw provider error body;
- file URI.

Assert none appear in logs, copied diagnostics, evidence documents, test snapshots, or committed files. Diagnostics must remain bounded and allowlisted.

### 5.6 Full project gates

On the final code branch and final code commit, run and capture actual exit codes/output for:

1. `npm test`
2. `npm run test:sit` (report separately, but do not double-count cases already included in `npm test`)
3. `python tests/test_gpu_auth.py`
4. `python tests/test_gpu_server_concurrency.py`
5. `npx tsc --noEmit`
6. `npx expo-doctor`
7. `npx expo install --check`
8. `npx expo config --type public`
9. `git diff --check`
10. Secret scan / key sentinel scan.

Also run any new focused tests added for this remediation and list them separately. Be explicit about unique test totals versus repeated suite reruns.

Run CI on the exact final commit and verify `completed / success`. A green CI on the old commit does not validate the new commit.

---

## 6. Live API Probe and Cost / Privacy Guardrails

The previous audit already ran direct probes with the Product Owner's key held in memory. For this remediation:

1. Prefer the existing locally configured key if it is still available in the Agent environment. Do not ask the Product Owner to paste it into a report or Markdown file.
2. If no key is configured, complete automated mocked tests and clearly mark live probes `NOT RUN`; do not fabricate live data.
3. Keep live calls sequential, low volume, and strictly necessary to confirm the fix. Do not fire nine models in parallel or create avoidable 429s.
4. Use only short synthetic test phrases and synthetic field terms. Do not upload private recordings, third-party speech, or sensitive personal information.
5. Never print, save, commit, or include the raw API key in command logs, shell history, screenshots, reports, or CI artifacts.
6. Do not place the API key in GitHub Actions secrets or repository variables for this task unless explicitly required and separately approved. Prefer a local environment variable and memory-only handling.
7. Record model name, request parameters, HTTP status, finish reason, token usage, and stage latency only when safe. Never record raw prompt/body/response or user text.
8. Limit live retries to a small bounded set. Avoid quota burn.
9. Do not use live response latency measured on the workstation as a promise of iPhone 4G latency. Record network and platform for each measurement.

---

## 7. Baseline and Before/After Measurement Protocol

Capture a concise “before” baseline from the existing audit reports, without rerunning the failing code unnecessarily:

- `suggestTerms()` default configuration: generic model pool, `thinkingLevel` omitted, 14-second attempt cap, 25-second total budget, up to 6 attempts, 1,024 output-token cap after clamp.
- Audit workstation probe: `gemini-3.5-flash-lite` successful call ~4.676s but intermittent 503; `gemini-flash-lite-latest` ~2.855s; `gemini-3.1-flash-lite` ~2.282s; several non-lite models timed out around 14s without explicit thinking. `gemini-3.6-flash` with `minimal` returned a valid 14-term result in ~3.514s.
- Fields UI had no cancellation, no request-ID guard, no suggestion cache, and did not gate initial fetch on actual tab focus.
- AI Chat Reasoning could run two sequential calls with independent 25-second budgets (up to ~50 seconds by source inspection).

Then capture “after” using the same safe test prompt, same model pool/candidate, same platform/network where possible, and a controlled number of calls.

Record:

- cold vs warm capability discovery;
- operation and selected task profile;
- selected model;
- thinking setting;
- token cap;
- model discovery duration;
- request duration;
- parse/validation duration;
- total wall-clock duration;
- HTTP status and finish reason;
- number of attempts/retries/fallbacks;
- valid / invalid term counts;
- cancellation time and whether loading exits;
- network type (Wi-Fi / 4G / LTE) and device (workstation / iPhone / Android).

Report p50/p95 only when there are enough comparable runs; otherwise report each run and sample count. Never turn a single fast probe into a statistical claim.

Use clear labels:

- `MOCKED / AUTOMATED`;
- `LIVE API — WORKSTATION`;
- `LIVE API — PHYSICAL DEVICE`;
- `PHYSICAL DEVICE UI QA`;
- `NOT RUN`.

---

## 8. Code Change Boundaries

Allowed changes in this task:

- `src/services/api.ts`, `src/services/aiPrompts.ts`, `src/services/validators.ts`, `src/services/modelCapabilities.ts`, `src/services/geminiTransport.ts`, `src/services/diagnostics.ts` and related AI utility files as necessary.
- `src/screens/FieldScreen.tsx`, `src/screens/HomeScreen.tsx`, `src/screens/AiChatScreen.tsx`, `src/screens/ConversationScreen.tsx` only where needed for task cancellation/deadline/UI terminal states.
- `src/components/WordContextModal.tsx`, `src/components/DialogueModal.tsx` only for affected request lifecycle behavior.
- Tests and test helpers covering the changed behavior.
- Minimal i18n strings in both VI and EN for new error/loading states.
- Minimal build workflow adjustment only if required to make the existing IPA workflow runnable from the dedicated feature branch; do not alter default branch or trigger a public release.

Prohibited unless you prove it is essential and document why:

- Database schema migration or destructive data migration.
- Changing the product's navigation or adding tabs.
- Removing features or changing business logic to make tests pass.
- Weakening Taiwan Traditional Chinese, Pinyin, or validation quality controls.
- Disabling schema validation or silently accepting malformed outputs.
- Changing the model list to an unverified/retired/restricted model.
- Turning on One-Call by default.
- Adding a backend proxy, Cloudflare Worker dependency, new paid tool, analytics SDK, account system, or new credentials.
- Implementing deferred UX-P2/P3/P4, Cloud Sync, F0 DSP, store publishing, or unrelated feature roadmap work.
- Rewriting history, merging to default branches, or changing course proposal source files.

Keep changes minimal, typed, documented, and covered by tests.

---

## 9. Build the iOS IPA — Strictly After Code Gates Pass

The Product Owner specifically wants an IPA from the corrected, tested build to install and retest.

### 9.1 Inspect the existing workflow first

Existing workflow discovered in the repository:

`.github/workflows/build-ios.yml`

Workflow display name:

`Build iOS IPA (Free Sideload)`

Prior source inspection showed:

- `workflow_dispatch` is supported.
- GitHub-hosted runner: `macos-26`.
- Xcode/Swift version check (Swift >= 6.2).
- Expo Prebuild for iOS, CocoaPods install, Xcode Release build.
- Package `.app` into `daidai.ipa`.
- Upload artifact named `daidai-ipa` with 14-day retention.
- The build command currently sets `CODE_SIGNING_ALLOWED=NO`, `CODE_SIGNING_REQUIRED=NO`, and empty signing identity. This indicates an **unsigned IPA** unless the workflow has been updated and actual signing verified.

Do not assume this IPA can be installed directly on every iPhone. Verify the workflow as it exists at execution time.

### 9.2 Build gate sequence

Only after all of these are true:

- focused tests pass;
- `npm test` passes;
- Python tests pass;
- TypeScript passes;
- Expo Doctor/dependency/config checks pass;
- `git diff --check` passes;
- secret scan passes;
- code commit has been pushed;
- GitHub CI for that exact code SHA is `completed / success`;

then:

1. Verify `.github/workflows/build-ios.yml` exists on the default branch and can be manually dispatched.
2. Dispatch **Build iOS IPA (Free Sideload)** using the exact remediation code branch/ref and exact final SHA. Never select `master` accidentally.
3. If dispatch is unavailable, use the existing supported GitHub Actions workflow/CLI/API mechanism. Do not create a new credential or print a token. If permissions or platform constraints prevent dispatch, report the precise blocker and do not claim IPA built.
4. Confirm the workflow run checked out the intended ref and SHA. If run metadata does not expose SHA, verify the checkout log.
5. Wait for the workflow to finish in the current task execution. Do not say the build will be delivered later.
6. Require all build steps to succeed, including Prebuild, CocoaPods, Xcode build, IPA packaging, and artifact upload.
7. Verify artifact name `daidai-ipa`, download availability, file size, and SHA-256 checksum if accessible.
8. Record workflow run URL/ID, branch, commit SHA, build timestamp, artifact filename, size, SHA-256, artifact expiry, and signing status.
9. If unsigned, label it `UNSIGNED IPA — REQUIRES APPROVED SIDeload/SIGNING METHOD`. Do not claim “ready to install” without proof. Provide exact installation prerequisite and the safest supported next step.
10. Do not upload the IPA into the repository or commit binary artifacts. Keep it as a GitHub Actions artifact.

### 9.3 If build fails

- Identify the failing build step and exact error.
- Fix only issues within this authorized scope on the code branch.
- Rerun code gates and CI for the new SHA before rebuilding.
- Never patch the workflow to bypass Xcode failures or mark a failed build as success.
- If signing is the only obstacle, distinguish “unsigned build artifact created” from “signed installable IPA unavailable”.

### 9.4 Android

Android APK is not the primary requested artifact in this cycle. Do not spend time on Play Store/AAB publishing. If Android preview build is low-cost and already configured, you may report it as optional after the iOS build succeeds, but do not delay the required iOS IPA or course evidence.

---

## 10. Evidence and Course-Submission Preservation — Mandatory

Create an evidence folder, for example:

`docs/project-evidence/ai-latency-field-fixes/`

Create/update these English-language Markdown documents:

1. `AI_LATENCY_AND_FIELD_FIX_IMPLEMENTATION_REPORT.md` — summary, affected files, exact fix, design rationale, baseline and final SHA.
2. `FIELD_TERM_SUGGESTIONS_VALIDATION_FIX.md` — token/schema/truncation/validation details and regression evidence.
3. `FIELD_LOADING_CANCELLATION_CACHE_FIX.md` — request IDs, AbortController, focus gating, cache, stale response/race test results.
4. `GEMINI_MODEL_ROUTING_AND_FALLBACK_POLICY.md` — per-task model profiles, thinking configuration, timeout/deadline, cooldown, and 429 classification.
5. `AI_WORKFLOW_LATENCY_BEFORE_AFTER.md` — all measured results with environment, network, sample count and method; distinguish workstation, live API, mocked, and physical device.
6. `AI_CANCELLATION_AND_SESSION_LIFECYCLE_REVIEW.md` — Home paste, Fields, Word Context, AI Chat, Conversation, Roleplay, background Pass 2.
7. `AI_DIAGNOSTICS_PRIVACY_AND_FAILURE_CODES.md` — allowlist design and sentinel privacy-test evidence.
8. `AI_REMEDIATION_TEST_PLAN_AND_RESULTS.md` — new focused tests plus complete regression commands, counts, exit codes, and CI evidence.
9. `IOS_IPA_BUILD_AND_INSTALLATION_EVIDENCE.md` — exact build workflow, run URL, SHA, artifact details, signing caveat, installation notes.
10. `PRODUCT_OWNER_AI_RETEST_CHECKLIST.md` — updated post-fix manual test cases and blank PASS/FAIL fields for the Product Owner.
11. `AI_AUDIT_ISSUE_REGISTER.md` — update the original 11 items to `FIXED AND VERIFIED`, `FIXED — DEVICE QA PENDING`, `PARTIALLY FIXED`, or `OPEN`, each with code/test references. Do not mark fixed solely because code was changed.
12. `COURSE_EVIDENCE_UPDATE.md` — concise academic-project summary of what this remediation adds to the course work, including honest limitations.

Also update navigation/index files as appropriate:

- `docs/project-evidence/README.md`
- `docs/project-evidence/final-submission/Project_Evidence_Index.md`
- `docs/project-evidence/final-submission/ENGLISH_PRESENTATION_EVIDENCE_PLAN.md`
- `docs/project-evidence/course-project-scope-and-submission-status/COURSE_PROJECT_SCOPE_AND_SUBMISSION_STATUS.md`
- `docs/project-evidence/course-submission-functional-test-pass/COURSE_SUBMISSION_ACTION_PLAN.md`
- `docs/project-evidence/cloud-audio-benchmark-and-privacy-corrections/COURSE_EVIDENCE_CHANGELOG.md`
- Existing `AI_ASSISTANCE_AND_STUDENT_CONTRIBUTION.md` (append a truthful record, do not erase earlier history).

Do not create a fake screenshot, fabricated live benchmark, fake model output, fake CI run, fake build ID, or imaginary Colab link.

### 10.1 Required course-evidence facts

Record the following accurately:

- DaiDai remains an academic course prototype, not a publicly released product.
- The original baseline was `0bf3b16`; the fix branch creates a new code SHA.
- The 133 prior tests applied to baseline `0bf3b16`, not automatically to the new commit.
- The new commit's test count and CI status must be recorded separately.
- Any live API data must identify the environment and sample count.
- Any physical iPhone/Android QA must be explicitly signed off by the Product Owner; Agent cannot claim it was performed if it was not.
- The IPA must be tied to the same final code SHA that passed CI.
- Record whether the IPA is unsigned or signed and explain its actual installation constraints.
- Preserve Cloud Audio One-Call OFF by default and state that live audio corpus validation remains unperformed unless separately completed.
- Do not turn public-release Terms/legal questions into a blocker for the course prototype.
- Keep student contribution vs AI Agent contribution transparent. Product Owner decisions, review and device testing must not be falsely attributed to the AI Agent; Agent-generated code/tests/docs must not be falsely attributed solely to the student.

---

## 11. Post-Fix Product Owner Retest Checklist

Prepare a concise manual checklist for the actual iPhone build. Include at least:

### Fields

- `PO-AI-FIX-01`: cold load Daily suggestions over 4G; measure wall-clock until first valid card.
- `PO-AI-FIX-02`: IT field suggestions; verify valid bilingual terms and no validation alert.
- `PO-AI-FIX-03`: Daily -> IT -> Daily rapidly; verify no stale results and no premature spinner exit.
- `PO-AI-FIX-04`: force network interruption during request; verify bounded error and clean retry after network restored.
- `PO-AI-FIX-05`: refresh twice; verify no duplicate saved suggestions and cache bypass works.
- `PO-AI-FIX-06`: switch away from Fields mid-request and return; verify no unwanted background request and correct focus behavior.

### Other AI workflows

- `PO-AI-FIX-07`: Home pasted text analysis and Home voice workflow.
- `PO-AI-FIX-08`: Conversation Me/Partner turn and switching session while pending.
- `PO-AI-FIX-09`: AI Chat Flash and Reasoning; record elapsed time for both and verify session switch cancels old work.
- `PO-AI-FIX-10`: Word Context lookup A -> B and modal close while loading.
- `PO-AI-FIX-11`: Roleplay custom scenario generation and close/cancel behavior.
- `PO-AI-FIX-12`: Offline Quests still open and run in airplane mode without Gemini calls.
- `PO-AI-FIX-13`: Diagnostics copied to Notes contains no key, transcript, translation, raw provider error, or audio URI.

For each test, include device model/iOS version, network type, code SHA, elapsed time, result, notes, and screenshot/video evidence filename. The Agent should prepare the checklist, but leave actual physical-device PASS/FAIL blank until the Product Owner performs it.

---

## 12. Acceptance Gates and Stop Conditions

### Gate A — Root cause fixed

- All 11 audit issues have explicit disposition.
- AI-AUD-01 through AI-AUD-07 must be fixed and covered by tests.
- AI-AUD-08 through AI-AUD-11 must be fixed or, if an item cannot be safely changed within scope, it must be clearly marked unresolved with a technically justified reason and must not be falsely marked complete.
- Both reported Fields screenshots' failure modes have regression coverage.

### Gate B — Regression quality

- All new focused tests pass.
- All existing full project test commands pass.
- No test is weakened, skipped, or deleted merely to obtain green status.
- No unrelated behavior or product prompt regression is observed.
- `audio_one_call_enabled` remains OFF by default.

### Gate C — Runtime / latency evidence

- Measured before/after comparisons exist for the key affected flows when a live key is available.
- If live API is unavailable, mocked tests and source-level proof are clearly separated from live performance claims.
- No infinite spinner or uncontrolled retry path remains in tested flows.
- No stale response can overwrite a newer screen/session result.

### Gate D — Security and privacy

- Secret scan passes.
- API key is never committed or placed in evidence.
- Diagnostic sentinel privacy tests pass.
- No raw transcript/prompt/translation/provider body is logged or stored in the evidence package.

### Gate E — CI

- New code branch pushed.
- CI run for the exact final SHA is `completed / success`.
- Evidence branch pushed separately.
- No merge into default branch.

### Gate F — IPA

- iOS workflow run checked out the exact final code SHA.
- Xcode build and artifact upload succeeded.
- Artifact `daidai-ipa` is accessible and verified.
- Signing status is honestly stated.

**Do not start the IPA build until Gates A–E pass.** If a gate fails, stop at that gate, document the blocker, and continue only after correcting it.

---

## 13. Required Final Report to Product Owner (Vietnamese)

At completion, produce a concise but complete Vietnamese report with:

1. **What was wrong:** map the two user screenshots to exact source causes.
2. **What was fixed:** all 11 audit issue IDs and exact files/functions changed.
3. **AI performance:** before/after table for Fields, Flash, Reasoning, Word Context, Roleplay, and any other measured flow. Include sample count/network/device/method. Do not invent unmeasured numbers.
4. **Testing:** focused tests, full tests, unique total, static checks, CI run URL, final SHA. Avoid double-counting SIT reruns included in `npm test`.
5. **IPA:** workflow URL/run ID, exact SHA, artifact name/link, file size, SHA-256, retention expiry, signed/unsigned status and whether the Product Owner can install it directly.
6. **Remaining work:** physical-device QA still needing Product Owner action, any live API limitation, any unresolved issue.
7. **Course evidence:** list all report/index files updated and where this work contributes to the English Project Presentation PDF.
8. **Branch safety:** confirm code and evidence branches, no merge to `master`/`main`/`develop`, no user files lost, no secrets committed.

Use exact status labels:

- `FIXED AND VERIFIED`
- `FIXED — DEVICE QA PENDING`
- `PARTIALLY FIXED`
- `OPEN`
- `NOT RUN`
- `BLOCKED` (include exact reason)

Do not state “all good”, “production-ready”, “fully tested”, “installable IPA”, or “all bugs fixed” unless the evidence supports that exact claim.

---

## 14. Execution Order — Do Not Skip or Reorder Gates

1. Inspect current repository state, remote refs, code baseline, audit reports and workflows.
2. Create the dedicated code branch from exact baseline `0bf3b16`.
3. Implement AI-AUD-01 and AI-AUD-02 first; add focused tests immediately.
4. Implement AI-AUD-04, AI-AUD-05, AI-AUD-06, AI-AUD-07; add race, fallback, cache and error tests.
5. Implement AI-AUD-03 diagnostics with privacy-safe aggregate details and tests.
6. Implement AI-AUD-08 through AI-AUD-11 with shared deadlines, aborts, session/request guards and tests.
7. Review all model profiles and call sites for accidental generic-profile fallback.
8. Run focused tests repeatedly during development.
9. Run the full project test/static command suite.
10. Review diff, run secret/privacy scans, run `git diff --check`, inspect final changed files and ensure no prohibited scope expansion.
11. Commit and push the code branch. Record final code SHA.
12. Run/verify GitHub CI on the exact final SHA and wait for a completed result.
13. Only if Gates A–E pass, trigger `Build iOS IPA (Free Sideload)` with the exact code branch/ref, verify run SHA and artifact, and record signing status.
14. Create/update evidence branch and documents. Commit/push evidence separately.
15. Verify all relative Markdown links and GitHub URLs resolve, run `git diff --check`, secret scan, and ensure the evidence accurately describes the tested commit and build artifact.
16. Produce the final Vietnamese Product Owner report.

---

## 15. Final Instruction

The Product Owner is not asking for new features. The request is to make existing AI functionality respond reliably, fail clearly, cancel correctly, preserve the quality of Taiwanese Mandarin learning output, pass regression tests, and provide an iOS IPA built from the exact tested commit for hands-on retesting.

**Fix the causes, not the symptoms. Test the corrected behavior. Build only after the code and CI gates pass. Preserve every useful fact needed for the course submission.**
