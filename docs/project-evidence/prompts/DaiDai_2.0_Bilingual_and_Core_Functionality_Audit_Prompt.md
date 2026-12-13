# DaiDai 2.0 — Consolidated Bilingual & Core Functionality Audit, Repair, Regression, and Submission Evidence

> **Execution mode:** One consolidated end-to-end task. Do not stop after producing an audit plan. Inspect, diagnose, implement narrowly scoped fixes for confirmed defects, add automated regression tests, run the available verification matrix, build updated native artifacts where credentials/tooling permit, and archive factual evidence in the documentation branch. If a step is blocked by missing hardware, credentials, or external services, finish all independent work and mark only that step `BLOCKED` / `PENDING` with evidence. Do not ask the Product Owner to split this into multiple prompts.
>
> **Communication:** Report to the Product Owner in Vietnamese. Keep code, test names, branch names, commit messages, and repository documentation in English unless a quoted user-facing Vietnamese string is required.

---

## 0. Mission and acceptance objective

You are acting as the senior React Native / Expo engineer, localization auditor, audio-pipeline investigator, QA lead, and evidence archivist for **DaiDai 2.0**.

The Product Owner has tested the app after downloading the current builds and reported two main observations:

1. **English-mode content still visibly contains Vietnamese.** Some of this may be intentional Vietnamese learning gloss data, but the Product Owner needs a reliable distinction between English UI / English explanations and deliberately bilingual learning content. Audit the complete runtime rendering path rather than blindly deleting every Vietnamese string.
2. **Pronunciation recording appears stuck at `Listening... (0s)` / `Done (0s)`.** After the Product Owner finishes speaking and taps Done, the app does not produce a valid pronunciation result. Investigate the entire recorder lifecycle and speech pipeline, identify the root cause with evidence, repair it, and add regression coverage.

The Product Owner also wants an end-to-end review for other defects that may not yet have been discovered. Do not limit the work to these two visible issues.

### Definition of done

Complete as much of the following as the environment permits, in this single execution:

- Audit all user-visible English/Vietnamese localization surfaces, dictionaries, static catalogs, fallback behavior, prompt construction, AI output contracts, persistence, cache, and native localized resources.
- Audit all recording and speech workflows that share the recorder hook, not only the screenshot component.
- Reproduce and root-cause the 0-second recording failure if it can be reproduced in the available environment. If physical microphone testing is unavailable, use deterministic adapter/component tests, instrumented diagnostics, and an explicit real-device checklist; never claim a hardware fix was physically verified.
- Find and classify additional functional risks across the six app tabs and their major workflows.
- Fix confirmed, in-scope defects without broad redesign or feature expansion.
- Add automated tests that fail before the fix and pass after the fix where feasible. Tests must exercise actual production logic, not merely assert source-code text patterns.
- Run the full existing regression and static verification matrix, and build new Android/iOS artifacts on the final code commit when permitted.
- Update the documentation-only evidence branch with truthful reports, test results, issue register, screenshots index, and submission evidence references.
- Push the code branch and documentation branch separately. Do not merge either branch.

A `PASS` is allowed only when supported by actual command output, artifact metadata, or observed device evidence. Use `FAIL`, `BLOCKED`, `PENDING DEVICE QA`, or `NOT RUN` honestly.

---

## 1. Immutable baseline, branch discipline, and safety

### 1.1 Accepted baseline

The last accepted application-code baseline is:

- Repository: `Mincow271104/Daidai`
- Code branch: `fix/bilingual-b3-final-hardening`
- Accepted code SHA: `d27d47ad9cecb9d8209dff7cab937058d4866849`
- Previous base SHA: `6259b61437356c16d62c4fc4da9789fe077d6bb8`
- Previous accepted Ubuntu CI run: `49082709519` — completed / success on the accepted SHA.

The existing documentation/evidence branch is:

- `docs/bilingual-readiness-audit`
- Latest known evidence commit from the prior handoff: `9a1ddb79a176aea5d538450ec77229a095487712` (verify current remote HEAD before writing; never assume it is still latest).

The existing B4 report records automated regression, native IPA/APK builds, and compiled `InfoPlist.strings` checks on `d27d47a`, while live Gemini execution and Product Owner physical-device QA remain pending. Re-read the latest evidence branch documents before changing them.

### 1.2 Branch and worktree rules

1. Fetch remote state first. Verify the exact SHA at `fix/bilingual-b3-final-hardening` and inspect all local worktrees / `git status` before editing.
2. Do not amend, reset, force-push, or modify the accepted baseline commit.
3. Create a new code branch from the exact accepted SHA, preferably:
   - `fix/bilingual-core-functionality-audit`
   - If that branch already exists, inspect it. Do not overwrite someone else's work or reuse an unrelated branch; choose a clearly named suffix such as `fix/bilingual-core-functionality-audit-20261213-2`.
4. Work from a clean worktree based on the pinned SHA. If the current workspace is dirty, preserve all unrelated user changes and create a separate worktree rather than cleaning/resetting it.
5. Keep the documentation branch separate. Update `docs/bilingual-readiness-audit` with **documentation/evidence files only**. Never add application source, tests, configs, lockfiles, generated bundles, or build artifacts to that evidence branch.
6. Do not merge to `main`, `master`, `develop`, or the accepted code branch. Do not create or merge a PR. Push branches only after checks pass and the diff is reviewed.
7. If remote access is unavailable, complete locally and report the exact push blocker. Do not fabricate remote commits or CI runs.

### 1.3 Preservation and privacy constraints

- Do not delete, overwrite, or mass-migrate legacy SQLite vocabulary, FSRS, conversation, pronunciation-history, or backup data.
- Do not alter the schema or migration history unless a demonstrated bug cannot be repaired safely otherwise. Prefer backward-compatible code fixes.
- Do not remove the `vi` content field or Vietnamese translation contract simply to make English UI appear English-only.
- Do not read `.env`, print secrets, paste API keys into logs, screenshots, tests, reports, commits, or chat. Do not ask the Product Owner to share a key in chat. Use an already-configured local secret only if safely available to the test process.
- Do not upload raw personal audio or identifiable user screenshots to a public repository. The Product Owner supplied five app screenshots; one screenshot includes a person's name in a recognized-speech example. Preserve originals privately. For repository/public evidence, make a minimally redacted copy that masks only that personally identifying name, retain an untouched private original, and document the redaction. Do not alter UI results or conceal defects.
- Never invent device testing, user interaction, screenshots, audio recordings, API responses, CI success, APK/IPA details, or submission evidence.
- No feature redesign, theme overhaul, new paid service, new provider, database rewrite, or unrelated refactor. Fix only confirmed defects and the smallest necessary adjacent risks.

---

## 2. User-provided evidence to inspect

The Product Owner uploaded a ZIP named:

`My Documents [13-12-2026 16_40].zip`

It contains five genuine portrait app screenshots (all 1290 × 2796):

- `131063e2ce554e0b17442.jpg`
- `52a99c4431f3b1ade8e24.jpg`
- `bb67cc956122e17cb8331.jpg`
- `cdbac81d65aae5f4bcbb5.jpg`
- `dc4b448de93a6964302b3.jpg`

If the ZIP or extracted images are present in the agent workspace, inspect all five. If they are not available, use the observations below as Product Owner-reported evidence; do not claim you inspected the actual image files.

### 2.1 Observed screenshot evidence

**A. Pronunciation / recorder failure — `bb67cc956122e17cb8331.jpg`**

- The screenshot is on the `Quests` tab, `Domain` section, in a pronunciation-practice card.
- The model target is Traditional Chinese with Pinyin tiles.
- The recording indicator visibly reads `Listening... (0s)`.
- The action button visibly reads `Done (0s)` while recording is shown as active.
- This is the primary user-reported defect and should be treated as P0 until the recording path is verified.

**B. Fields / saved learning terms — `cdbac81d65aae5f4bcbb5.jpg`**

- The screen chrome, actions, category and card controls are English (`Fields`, `New Field`, `Daily Life & Conversation`, `Suggested Terms`, `Refresh`, `Save Term`).
- Traditional Chinese headwords and Pinyin are visible.
- Vietnamese meanings are also visible beneath some headwords (for example, Vietnamese glosses for terms such as bubble tea, invoice, scooter, and trash truck).
- Audit whether these are deliberately displayed `vi` glosses or accidental UI text. Preserve the underlying data regardless.

**C. AI Tutor / Reasoning — `52a99c4431f3b1ade8e24.jpg` and `dc4b448de93a6964302b3.jpg`**

- AI Tutor UI and the main explanation are English.
- Traditional Chinese and Pinyin are correctly present as learning content.
- A Vietnamese translation line is shown beneath the primary Chinese recommendation / phrase.
- The contextual variations include Vietnamese translation lines, while key-vocabulary meaning text is English.
- Determine whether each Vietnamese line is an explicitly intended labelled gloss or an unexplained leak into English-mode prose. Do not treat all bilingual phrase data as a defect.

**D. Learn / Review Before Saving — `131063e2ce554e0b17442.jpg`**

- The screen appears in English and shows a recognized English utterance.
- The review-before-saving modal presents Traditional Chinese, Pinyin, an English translation, and a Vietnamese gloss.
- This looks like a bilingual vocabulary/learning record. Verify the labels and display contract. Do not expose the person's name in public evidence; redact the name only in a public-shareable copy.

### 2.2 Expected distinction for English mode

Use this as the starting Product Owner intent unless the existing product architecture demonstrates a necessary exception:

1. **UI chrome must be English:** navigation labels, screen titles, tabs, buttons, placeholders, tooltips, notices, validation messages, errors, alerts, empty states, accessibility labels, loading states, and settings.
2. **General AI explanation / reasoning / analysis prose must be English** when `appLanguage === 'en'`.
3. **Taiwan Traditional Chinese and Pinyin must remain intact** because they are the target learning material.
4. **Vietnamese glossary fields may remain stored and may be displayed only as deliberate learning translations**, with a clear label such as `Vietnamese gloss` / `Vietnamese translation` or another existing explicit product label. They must not be mistaken for English explanations or appear unlabelled in English prose.
5. **Vietnamese source data or legacy entries must not silently populate English-labelled fields.** Preserve the already-implemented B3/H1 safeguards.
6. If the current user experience displays Vietnamese in a place that is ambiguous (for example, an unlabelled translation under an English explanation), record the exact screen and propose the smallest consistent correction. Do not invent a new global show/hide preference unless the current UX already has one or a real requirement makes it necessary; document the product decision instead.

The task is not “remove every occurrence of Vietnamese”. The task is “make locale semantics and content semantics explicit and correct”.

---

## 3. Preliminary code findings — verify against the exact baseline

These findings came from an initial source inspection. They are **investigation leads, not proven root causes**. Re-open the exact files at the pinned baseline before deciding anything.

### 3.1 Recorder-related leads

Relevant files already identified:

- `src/hooks/useRecorder.ts`
- `src/utils/recorderLifecycle.ts`
- `src/components/SpeakPractice.tsx`
- `src/components/VoiceButton.tsx`
- `src/services/api.ts` (`transcribeSpeech`, local Whisper/GPU fallback, Gemini fallback, audio URI conversion)
- `src/services/aiPrompts.ts` (`buildTranscribeSpeechInstruction`, Chinese STT system instruction)
- `src/components/QuestCard.tsx` and the parent workflow that opens `SpeakPractice`
- Any other call sites of `useRecorder`, audio player, speech-to-text, and pronunciation history.

Preliminary observations:

- The current recorder hook uses a JavaScript timer that sets elapsed display seconds from `Date.now()` once per second.
- It uses `expo-audio` (`useAudioRecorder`, `RecordingPresets.HIGH_QUALITY`, metering, `record`, `stop`, recorder status callback) and an internal recorder lifecycle state intended to converge manual stop, VAD auto-stop, maximum-duration stop, errors, and unmount.
- `SpeakPractice` and `VoiceButton` both consume `useRecorder`; a shared-hook regression can affect more than one tab.
- In `SpeakPractice`, the manual Done path calls `stopRecording()` and calls `evaluateAudio()` only if `uri` exists and `durationMs >= 500`.
- In the previously inspected code, a missing URI / duration below 500 ms could silently skip the evaluation path without showing a user-facing error.
- The VAD branch uses metering and a configurable threshold (default around `-38 dB`) and a silence timeout. A false-negative VAD result may be distinct from an actual recording failure.
- The earlier Package 4 test covers lifecycle claim-at-most-once and transient-vs-persistent audio cleanup, but it does not by itself prove native microphone capture, elapsed UI timer behavior, file contents, or end-to-end STT on a real device.

Do not assume the JavaScript timer is the root cause just because the label remains 0s. Instrument and separate the following facts:

- Was start requested?
- Was microphone permission granted?
- Did audio mode configuration succeed?
- Did recorder prepare succeed?
- Did recorder enter recording state?
- Did elapsed wall-clock time advance?
- Did native recording status callbacks arrive?
- Did metering return meaningful values while speaking?
- Did manual stop claim / auto-stop / native finish / error race?
- Did stop complete?
- Was a non-empty URI returned?
- Does the file exist, have nonzero bytes, and contain a measurable duration?
- Did STT run? Which backend was selected? What result / error occurred?
- Did `SpeakPractice` handle every stop outcome visibly?

### 3.2 Localization and prompt-related leads

Relevant files include (confirm exact paths and imports on baseline):

- `src/i18n/index.ts`, `src/i18n/en.ts`, `src/i18n/vi.ts`, `src/i18n/locale.ts`, `src/i18n/runtime.ts`, `src/i18n/types.ts`
- `src/store/localeStore.ts`, `src/utils/appBootstrap.ts`, locale settings flow and language selector modal
- `src/services/aiPrompts.ts`, `src/services/api.ts`, `src/services/conversationContext.ts`, `src/services/offlineQuiz.ts`
- `src/constants/fields.ts`, `topics.ts`, `phrases.ts`, `offlinePhrases.ts`, `scenarios.ts`
- All screens, components, services, notifications, backup/restore, network/offline notices and native localization resources.

Preliminary observations:

- `src/i18n/index.ts` resolves translations from `vi` and `en` dictionaries and returns a `[missing:en:key]` marker when an English value is absent; confirm that the production UI does not accidentally expose a fallback.
- `src/i18n/locale.ts` intentionally resolves unsupported/missing persisted values to the Vietnamese default. Verify normal `en` persistence/hydration and error paths; do not change the default without evidence and Product Owner approval.
- `src/services/aiPrompts.ts` deliberately uses English instruction text for many English-mode tasks while still instructing AI to populate separate Vietnamese glossary fields (`vi`, `translation_vi`, `example_vi`, etc.). This is a contract design choice, not automatically a leak.
- `src/services/api.ts` snapshots `requestLang` and has locale-aware AI calls/cache keys. Verify every path and asynchronous second pass uses the intended language snapshot; check cache isolation and legacy fallback.
- The `en.ts` dictionary can contain Vietnamese lookup keys used to map legacy/source role names to English display values. A raw text scan must inspect the **rendered value**, not incorrectly flag a source key that is not user-visible.
- Existing B3/H1/H2 protections must remain intact: no untrusted Vietnamese/CJK/Pinyin silently filling English Word Context fields; no unaccented Vietnamese accepted as an English quiz prompt; preserve legacy `.vi`, `zh-TW`, Pinyin, and FSRS data.

---

## 4. Required execution sequence — complete in one run

Do not stop after Phase A. Perform every phase sequentially in this execution. Record actual progress and blockers as you go.

### Phase A — Baseline, repository, and evidence reconnaissance

1. Verify repository, code branch SHA, evidence branch SHA, CI history, and working tree.
2. Re-read the latest versions of:
   - `B4_BILINGUAL_REGRESSION_AND_NATIVE_VALIDATION_REPORT.md`
   - `B4_PRODUCT_OWNER_DEVICE_QA_CHECKLIST.md`
   - `Bilingual_Implementation_Roadmap.md`
   - `AUDIT_EXECUTION_LOG.md`
   - `ENGLISH_PRESENTATION_EVIDENCE_PLAN.md`
   - `Project_Evidence_Index.md`
   - Package 4 audio benchmark protocol and any UX-P1 / speech QA reports.
3. Reconfirm which artifacts were built against `d27d47a`. Do not represent these old artifacts as containing any new fixes.
4. Inspect the five user-provided screenshots if available and map each visible observation to its screen/component/workflow.
5. Establish a machine-readable audit scope listing source files and user-facing entry points inspected. Exclude `node_modules`, `.git`, generated native build folders, and unrelated generated output from source scans.
6. Record any inability to access screenshot ZIP, a device, a service, a workflow, or a branch. Continue with all available work.

**Deliverable from this phase:** pinned baseline record, source inventory, screenshot-to-component map, and explicit verification limits.

### Phase B — Full bilingual/localization audit

Perform a systematic audit of every user-visible surface for both `vi` and `en`.

#### B1. Locale foundation and persistence

Inspect:

- App startup and locale hydration order.
- Language selector interactions and persistence result handling.
- Cold start / force quit / reopen.
- Switch `vi → en → vi` and change locale while a modal, screen, or AI request is active.
- Concurrent hydration and setting writes.
- Import/restore of older backups that do not have `app_language`.
- Failed persistence / DB initialization / fallback behavior.
- Any component using non-reactive `t()` vs reactive `useTranslation()` in a way that prevents immediate rerender.

Add tests for:

- valid `vi` and `en` hydration,
- missing / malformed / unsupported persisted value,
- DB read failure,
- explicit language update racing with hydration,
- persisted update failure,
- cold restart behavior using production bootstrap/locale store code,
- restore of backups with and without `app_language`.

Do not casually change the current Vietnamese default or the storage key.

#### B2. Static UI and dynamic messages

Scan all user-facing strings in:

- `App.tsx` / navigation,
- all six tabs/screens,
- all modals and reusable components,
- buttons, input placeholders, labels, tooltips, helper text, status badges,
- `Alert.alert`, toast-like messages, empty states, loading states, validation errors,
- accessibility labels and OS permission descriptions,
- notifications and notification readback,
- offline/network/quota/API error messages,
- backup/restore confirmation and warnings,
- AI result cards and generated text labels.

For each finding, classify it as exactly one of:

- `UI_TRANSLATION_DEFECT` — a user-facing control/message has the wrong locale.
- `AI_EXPLANATION_LANGUAGE_DEFECT` — ordinary explanation prose is in the wrong language.
- `INTENTIONAL_VI_GLOSS` — a deliberate Vietnamese translation field, clearly identified as such.
- `LEARNING_TARGET_CONTENT` — Taiwan Traditional Chinese / Pinyin that must remain.
- `USER_DATA_OR_LEGACY_DATA` — persisted or user-authored text; do not rewrite without an explicit migration requirement.
- `DEV_COMMENT_OR_LOG` — not user-visible; do not change merely to satisfy a raw scan.
- `UNDECIDED_PRODUCT_SEMANTICS` — ambiguous display that needs a documented recommendation, not a guessed deletion.

Build an inventory with file, line/component/key, current rendered text, expected locale behavior, severity, and action. For English mode, a Vietnamese glossary line is acceptable only if the UI presents it explicitly as a Vietnamese translation/gloss. If it appears as an ordinary English explanation or is not identified, fix the label/layout or rendering logic consistently.

#### B3. Dictionary completeness and localization quality

- Flatten the `vi` and `en` dictionaries recursively and compare key sets.
- Detect missing, blank, duplicate, malformed, unresolved interpolation, and wrong-locale values.
- Verify plural keys and interpolation parameters.
- Verify locale switching immediately updates all reactive screens, tab labels, nested modal content, and dynamic alert helpers.
- Validate all six tabs and nested components on a narrow-screen layout.
- Use the dictionary parity test as a deterministic guard, but do not use a brittle “reject every accented string” rule. The `en` dictionary may contain Vietnamese text only where it is a source key / explicit Vietnamese label / intended user-selectable language name; verify actual rendered semantics.
- Search for hardcoded Vietnamese UI literals outside dictionaries and constants that are displayed directly.
- Verify all constants/catalogs expose proper locale-aware labels, and that source text used for translation lookup is not mistaken for a display value.

#### B4. AI prompts, model outputs, schemas, and caches

Trace every production AI workflow from screen/event to API function to prompt, system instruction, schema, validator, returned object, persistence, and UI rendering.

At minimum include:

- Home text and voice analysis.
- Word Context local-first and Deep AI Analysis.
- AI Tutor Flash.
- AI Tutor Reasoning Pass 1 and Pass 2.
- Conversation speech transcription, instant translation Pass 1, background analysis Pass 2, context/register enrichment.
- Dialogue Roleplay and custom scenario generation.
- Quests and sentence quests.
- Field / vocabulary term suggestions.
- Any audio-processing / STT / local Whisper / Gemini fallback path.

For each flow verify:

1. Correct `requestLang` is captured at invocation.
2. The correct language-specific system prompt and user prompt are assembled.
3. General response prose follows the app language (`en` or `vi`).
4. `zh-TW` and Pinyin remain correct and are not translated away.
5. Separate Vietnamese glossary/translation fields remain valid when part of the product data contract.
6. A `vi` value cannot leak into an English explanation field, English quiz prompt, English role label, or English-only display section.
7. JSON schemas and validators enforce required fields and safe fallbacks.
8. Empty, partial, malformed, truncated, hallucinated, and wrong-language outputs are handled safely.
9. Async second-pass tasks use the correct language snapshot, not a newly changed global value mid-flight.
10. Cache keys isolate `vi` and `en`; no legacy unscoped cache can serve the wrong language.
11. Offline and local-first results preserve the same display contract as live results.

Create or extend deterministic tests that capture the actual constructed prompt and mocked API request bodies for both locales. Explicitly test `content`, `explanation`, `thought_summary`, `audit_notes`, phrase explanations, role labels, translations, `vi` gloss fields, Traditional Chinese, and Pinyin.

Do not weaken safety/validation guardrails or overfit tests to the exact prompt wording if semantic output contracts are more stable.

#### B5. Preserve existing B3/H1/H2 contracts

Add regression assertions for all accepted behavior:

- Legacy `頻寬` with `vi: Băng thông` must not fill English-labeled gloss/explanation fields without trusted English evidence.
- Traditional Chinese headword and Pinyin remain visible.
- English no-gloss explanatory message remains English.
- Deep AI Analysis remains explicitly user-triggered and uses the selected locale.
- Vietnamese mode retains the correct legacy Vietnamese local-first meaning.
- `Xin chao` / `Duong pho` must not become valid English quiz prompts when they are actually unaccented Vietnamese.
- Real English examples such as `bandwidth` and `Go` remain eligible.
- Preserve FSRS behavior, `zh-TW`, Pinyin, and existing SQLite records.

**Deliverable from Phase B:** a complete bilingual inventory, prompt/output flow map, list of confirmed leaks vs intentional glosses, tests, and a concise set of narrowly scoped fixes.

### Phase C — Recorder and speech-pipeline root-cause investigation and repair

Treat this as the highest priority defect.

#### C1. Enumerate all recorder consumers and execution paths

Search the complete repository for:

- `useRecorder(`
- `SpeakPractice`
- `VoiceButton`
- `AudioModule`
- `useAudioRecorder`
- `record(` / `prepareToRecordAsync` / `stop(` / `getStatus`
- metering / VAD / audio file URI / audio cleanup
- `transcribeSpeech`, audio transcription, `processAudio`, `analyzeChunks`
- `expo-audio` player use and audio permission paths.

Map every consumer and confirm whether it has manual stop, VAD auto-stop, native max duration, cancellation, and unmount paths.

#### C2. Verify the installed Expo Audio API contract

Do not rely on remembered API behavior or an outdated Expo documentation example. Inspect the exact installed `expo-audio` package version, its TypeScript declarations, source (if available), and SDK compatibility in this repository. Determine the authoritative contract for:

- `useAudioRecorder` callback and recorder object lifecycle,
- `prepareToRecordAsync`, `record`, `stop`, `uri`, `getStatus`,
- recording status callback cadence and `isRecording` / `isFinished` / errors,
- meter data semantics and permission behavior,
- maximum-duration options,
- file URI availability and duration/metadata APIs.

Compare implementation assumptions against the installed package. Do not introduce unsupported method/property names. If online documentation is needed, verify it matches the exact installed version.

#### C3. Instrument and separate the failure stages

Determine which stage is failing. Add temporary or production-safe development diagnostics as appropriate, with no secrets or raw audio content. Prefer structured diagnostic events with a recording-session ID and timestamps, and avoid logging full file paths if they expose private data.

Required checkpoints:

1. Record button press received.
2. Permission request started / granted / denied.
3. Audio mode set successfully or error.
4. Recorder preparation started / succeeded / failed.
5. `record()` invoked and recorder's actual status verified.
6. Timer start timestamp captured.
7. Elapsed timer ticks / duration displayed.
8. Native status callback received and relevant safe fields recorded.
9. Metering readings / `hasSpoken` transitions (without recording raw audio).
10. Stop path claimed: manual / VAD / native max-duration / OS event / unmount.
11. Recorder stop success or error.
12. Returned URI presence and file existence/size/duration where supported.
13. STT backend selected: local / Gemini / unavailable.
14. STT success, empty result, invalid result, or error.
15. Pronunciation scoring result / persistence result.

If the environment has no actual device microphone, use a deterministic injected recorder adapter and report that native capture remains unverified.

#### C4. Inspect and fix timer behavior

- Confirm `startTimeRef` is assigned only after the recorder successfully starts, or record a clearly distinct “start requested” vs “recording active” moment.
- Verify that the UI duration is driven by a stable, mounted timer and is not being reset by a status callback or stale closure.
- Ensure elapsed time is monotonic during a recording session and is not dependent on receiving audio meter samples.
- Ensure the UI shows an advancing value while recording; consider displaying tenths or `mm:ss` only if needed, but avoid unnecessary UI redesign.
- On stop, capture and preserve final elapsed duration before resetting UI state.
- Do not derive actual audio-file duration solely from the UI timer; use actual file/native metadata where supported and compare both.
- Detect and report significant disagreement between wall-clock, recorder duration, and file duration.
- Handle app background/foreground behavior safely.

#### C5. Inspect and fix recorder lifecycle and races

Test all competing paths:

- Manual Done.
- VAD after speech then silence.
- No speech / only background noise.
- Native max-duration event.
- JavaScript max-duration fallback.
- OS audio interruption / media services reset / recorder error.
- User presses Cancel.
- Component unmount while recording.
- Rapid double tap / multiple taps.
- Stop while auto-stop is already in progress.
- Permission denied or revoked.
- Audio mode setup failure.
- Prepare failure.
- `record()` failure or recorder never enters recording state.
- Stop failure.
- URI missing / URI stale / file missing / zero-byte file / corrupt file.

At most one terminal callback and one STT evaluation may occur per session. A failed path must not leave the app stuck recording or leave the audio mode in recording mode. A failed path must not be silently ignored.

Do not swallow preparation errors and continue as if recording started. If a recovery path is genuinely supported by the installed Expo Audio API, document and test it; otherwise present a clear error and reset state.

#### C6. VAD and speech detection

- Verify meter units, range, update cadence, and platform differences using the installed Expo Audio contract.
- Determine whether the default `-38 dB` threshold is reasonable for actual returned values. Do not pick a new threshold blindly.
- Ensure absent meter values do not automatically classify speech as silence or cause a premature stop.
- Ensure the app can still manually stop and submit a recording even when VAD cannot determine `hasSpoken`.
- Distinguish “no speech detected by VAD” from “no audio file recorded”. If a valid recording exists but VAD is uncertain, allow safe transcription / report uncertainty rather than discarding valid audio.
- Verify that silence auto-stop does not trigger before the user has had a fair chance to start speaking. Consider a minimum grace interval before VAD can stop.
- Retain a sensible maximum recording duration and stop-on-silence behavior.

#### C7. File lifecycle and STT integration

- After stop, confirm the recorder has finalized the file before trying to read/upload it.
- Validate file existence, nonzero size, and supported MIME type / extension.
- Validate cleanup runs after success, no-speech, STT error, and exceptions, but never deletes persistent user recordings or files outside the app cache.
- Verify `audioUriToBase64` and local Whisper/GPU fallback use the finalized URI correctly.
- Verify that missing Gemini API key / offline mode / local server unavailable yields a localized and actionable message, not a silent 0% or spinner.
- For pronunciation practice, `targetLang='zh'` must continue to transcribe Taiwanese Mandarin into Traditional Chinese with Pinyin; English UI mode must not cause the speech target to switch language.
- Make the UI distinguish:
  - recording could not start,
  - user cancelled,
  - too-short recording,
  - no audio file produced,
  - no speech / noise only,
  - STT backend unavailable,
  - STT returned empty text,
  - STT succeeded but pronunciation score is low.
- Ensure any URI/duration/threshold guard has an explicit visible outcome. Never silently discard a failed attempt.

#### C8. Test architecture

Add deterministic tests around the actual production recorder logic. Prefer a small injected adapter/interface or a pure state machine that the production hook uses, rather than testing copied logic that can drift.

At minimum add coverage for:

- Timer advances from 0 after a simulated active recording interval.
- Duration stops/reset behavior and final duration returned.
- Recorder-start failure does not start a fake timer.
- Successful prepare/start/stop returns a valid URI and elapsed duration.
- Failed prepare or record produces an explicit failure state.
- Permission denied path.
- Missing URI / file / zero-byte file.
- Manual stop, VAD, max duration, native finish and cancel converge exactly once.
- Race between manual stop and auto-stop.
- Metering missing / low / speech / silence cases.
- No VAD sample must not create a false recording failure.
- STT is invoked only with a valid finalized recording.
- STT empty / unavailable / error yields visible localized UI state.
- Both `SpeakPractice` and `VoiceButton` correctly handle stop success and stop failure.
- Audio mode is restored on all terminal paths.
- Transient cache cleanup is safe and idempotent.

Avoid tests that only inspect source strings or mock away the entire behavior. If a React Native component cannot be exercised in the existing Node test harness, extract and test the controller/pipeline logic, then provide a real-device checklist for the UI path.

#### C9. Real-device test checklist

Add or update a device checklist with exact steps for Android and iOS:

1. Fresh app launch, microphone permission granted.
2. Open pronunciation practice and begin a 3–5 second spoken sentence.
3. Observe timer at 0, 1, 2, 3+ seconds while speaking.
4. Tap Done; verify final duration is not zero and no silent discard occurs.
5. Verify file URI exists, file size is nonzero, and playable duration is plausible.
6. Verify STT result is plausible Traditional Chinese / Taiwan Mandarin, with Pinyin if available.
7. Repeat with a short single-word clip.
8. Repeat with no speech; confirm understandable no-speech state.
9. Repeat with quiet speech and normal speech; validate VAD behavior.
10. Allow silence auto-stop and verify exactly one result.
11. Cancel; confirm no STT submission or false pronunciation-history row.
12. Deny microphone permission; confirm localized actionable error and clean state.
13. Repeat in English UI and Vietnamese UI; verify labels change but target speech remains Taiwan Mandarin.
14. Repeat with network offline / API key unavailable to validate fallback messaging.
15. Exercise the Conversation `VoiceButton` independently.

The physical-device QA result must include device model, OS version, app commit/build ID, date/time (Asia/Taipei), steps, measured duration, file metadata, observed transcription, screenshot/log references, and PASS/FAIL. If no device is attached, mark `PENDING DEVICE QA`; never invent values.

**Deliverables from Phase C:** root-cause report, focused code fix(es), recorder tests, diagnostic notes, and updated Android/iOS device checklist.

### Phase D — Additional core functional audit

Inspect the app end-to-end beyond localization and recording. Scope all six tabs and shared services without turning this into a redesign.

For each critical workflow, inspect entry, loading, success, empty, error, retry, cancel, persistence, navigation, and locale behavior.

#### D1. Conversation / Chat

- Voice record, stop, cancel, transcribe, translate, save, and audio playback.
- Partner vs user speaker separation.
- Pass 1 / Pass 2 lifecycle and context attachment.
- Session isolation, context TTL, code-switching, register choice.
- Network loss, API errors, retry, and duplicate submissions.
- Saving terms / sentences and duplicate prevention.

#### D2. AI Tutor

- Flash and Reasoning modes.
- Switching modes during / after a response.
- Pass 1 / Pass 2 error and cancellation behavior.
- Contextual variations, Recommended / Analysis / Quote labels.
- Key vocabulary, Pinyin, TW/VI/EN fields.
- History create/open/delete/restore paths.
- Empty query and malformed model result handling.

#### D3. Learn / Home

- Text and voice analysis.
- Local GPU / Whisper / Gemini fallback routing.
- Chunk analysis and word context.
- Review Before Saving: save/skip/close and sentence vs term persistence.
- English vs Vietnamese result rendering.
- Repeated tap / stale response / component unmount.

#### D4. Vocab

- Add, edit, delete, search, filtering, scope and category.
- Existing and legacy records.
- Traditional Chinese / Pinyin alignment.
- English and Vietnamese gloss display semantics.
- Duplicate handling and FSRS state preservation.
- Pronunciation history and audio transient cleanup.

#### D5. Quests

- Communication and Domain tabs.
- Due / old / empty / completed session.
- `listen_to_tw`, `listen_to_vi` (only when semantically valid), self-check, multiple choice, reorder.
- English prompt eligibility and B3/H2 safety.
- Correct/incorrect scoring and progression.
- FSRS rating updates, history, streak and daily completion.
- Pronunciation `SpeakPractice` including recorder fault paths.
- Dialogue modal entry / close / state reset.

#### D6. Fields

- Suggested term generation, refresh, save term, custom fields, selection and labels.
- API unavailable / invalid output / duplicates / empty result.
- English display of labels and explicit Vietnamese gloss lines.
- Persisted field selection and navigation.

#### D7. Settings, backup, notifications, network and app lifecycle

- App language selector and immediate UI refresh.
- Gemini API Key save/delete/validation and secure storage behavior.
- Backup export / restore, old backup without locale, failed import, malformed import, rollback.
- Notifications permission, scheduled messages, localized display and readback.
- Network listener, offline state, local GPU endpoint settings, quota / rate limit notices.
- Cold start, force quit/reopen, background/resume, safe area and modal stacking.

#### D8. Additional audit protocol

For every discovered defect:

- Give it a stable ID (`AUD-LOC-*`, `AUD-AI-*`, `AUD-AUD-*`, `AUD-FUNC-*`, etc.).
- Record severity (`P0`, `P1`, `P2`, `P3`), exact component/path, reproduction steps, expected vs actual behavior, root-cause confidence, fix, test, and remaining risk.
- Distinguish a reproduced defect from a code smell / theoretical risk.
- Fix confirmed P0/P1 defects in scope; fix P2/P3 only when the fix is small, safe, and has regression coverage. Otherwise record and prioritize rather than expanding scope.
- Do not claim comprehensive functional success if physical-device workflows remain untested.

### Phase E — Automated regression, static analysis, and builds

1. Inspect `package.json`, test runner, existing CI workflows, and exact scripts. Do not assume a script exists merely because an older report mentions it.
2. Add new tests into the repository's real test runner (`tests/run_all_tests.mjs` or the current equivalent) and ensure they actually execute in CI.
3. Run focused test suites first, then the full existing suite.
4. Run TypeScript (`npx tsc --noEmit` or repository-defined equivalent).
5. Run all existing Python tests relevant to GPU auth/concurrency if Python services are in scope.
6. Run Expo Doctor and Expo config/dependency validation as available.
7. Run `git diff --check`, relevant secret scans, and dependency/security checks already used by the repository. Do not add new services or scanners requiring payment.
8. Run static audits for:
   - missing `en` translation keys,
   - unexpected user-visible hardcoded Vietnamese strings,
   - raw literal UI copy outside translation dictionaries,
   - prompt language contract / output field mapping,
   - recorder call-site and stop-path coverage,
   - duplicated terminal callbacks / missing cleanup paths,
   - stale/unscoped cache keys.
9. Run tests from a clean install (`npm ci`) where the current lockfile and environment permit.
10. After final code changes, dispatch/build an updated Android internal preview APK and unsigned iOS IPA using the repository's existing workflows/profiles where permitted. Verify each artifact's source commit SHA, build status, identifier, version, size, checksum, and expiry. If a build requires a credential or signing identity not available, state the exact blocker and do not reuse the old `d27d47a` artifacts as proof of the fix.
11. Confirm iOS generated resources still contain correct English and Vietnamese `InfoPlist.strings`, with `CFBundleAllowMixedLocalizations` as expected.
12. Do not run live Gemini tests unless an authorized API key is already configured in the local secret environment. If unavailable, run deterministic mocked prompt/response tests and mark live AI/device execution `BLOCKED` / `PENDING`.

### Phase F — Documentation and course-submission evidence

Update the evidence branch only after code changes/tests have stable results. Keep it documentation-only.

Create or update these Markdown records under `docs/project-evidence/bilingual-audit/` (use existing naming conventions if equivalent files already exist; do not create duplicates unnecessarily):

1. `BILINGUAL_FULL_AUDIT_REPORT.md`
   - Summary, scope, baseline, branch/commit, files inspected, complete locale findings, classification, confirmed defects and residual risks.
2. `AI_PROMPT_LANGUAGE_AUDIT.md`
   - Flow-by-flow prompt inventory, system/user prompt language, output schema, locale snapshot, `vi` field semantics, cache, validator, tested result.
3. `AUDIO_RECORDING_ROOT_CAUSE_REPORT.md`
   - Reproduction, diagnostics, root cause confidence, stage-by-stage measurements, code fix, device verification status, remaining limitations.
4. `FUNCTIONAL_REGRESSION_MATRIX.md`
   - All six tabs and shared workflows; exact test IDs, expected/actual, status, device/automation distinction.
5. `AUTOMATED_TEST_RESULTS.md`
   - Exact commands, timestamp (Asia/Taipei), environment/toolchain, exit codes, test counts, failures, skips, blocked checks.
6. `ISSUE_REGISTER.md`
   - Stable issue IDs, severity, status, root cause, changes, test evidence, unresolved owner action.
7. `PRODUCT_OWNER_DEVICE_QA.md`
   - Update the existing B4 checklist or create a new linked checklist. Include English/VI screens, recorder, STT, and key workflows. Leave unperformed checks pending.
8. `SCREENSHOT_EVIDENCE_INDEX.md`
   - Index the five user screenshots by filename, screen, observed evidence, linked test/issue, privacy/redaction status, and whether public-safe copy exists.
9. Archive the exact consolidated prompt in `docs/project-evidence/prompts/`.
10. Update the existing `Bilingual_Implementation_Roadmap.md`, `AUDIT_EXECUTION_LOG.md`, `Project_Evidence_Index.md`, and `ENGLISH_PRESENTATION_EVIDENCE_PLAN.md` to point to verified results and new pending work.

### Required submission-recording principles

- The university's deliverable remains **one English Project Presentation PDF**, deadline **December 21, 2026 before 23:59 Asia/Taipei (UTC+08:00)**.
- The first page must eventually contain a YouTube project-introduction/demo link of 3 minutes or less.
- The implementation link must be accessible to the evaluator. The project is React Native / Expo, not Colab; do not invent a Colab link.
- The eventual presentation needs genuine screenshots of process, prompts/guidance, and results, with AI assistance disclosed and the student's own decisions/understanding distinguished.
- Rubric: completeness 35%, creativity/practicality 35%, reflection/demo 30%.
- **Do not create slides, a slide outline, presentation text, or PDF in this task.** This execution only updates the factual evidence repository so those materials can be assembled later when the Product Owner explicitly asks.
- Record actual screenshots and genuine tool output. Do not generate fake demo screenshots or retroactively claim unperformed user actions.

#### Screenshot handling

If the original screenshot ZIP is available to the agent:

- Inspect all five images.
- Keep an untouched private source copy outside the public repository.
- Make a public-safe copy only after masking the personally identifying name in the Learn/Review Before Saving image. Keep the redaction minimal and obvious in the evidence log.
- Do not remove the `0s` recorder failure, Vietnamese content, error messages, or any other relevant UI state from the screenshot.
- Record SHA-256 hashes of original and redacted copies if possible.
- If you cannot safely generate redacted copies, do not commit the raw identifiable screenshot. Add an exact `PENDING` note and preserve the filenames/index instead.

### Phase G — Final review, push, and handoff

Before pushing:

1. Review the complete source diff against the pinned baseline.
2. Confirm no changes to unrelated product areas, secrets, database data, or user files.
3. Review each test's quality and ensure new test files are wired into the test runner.
4. Confirm the source-code branch contains code/tests/config changes only, plus any strictly necessary code documentation.
5. Confirm the evidence branch contains Markdown reports and approved redacted screenshots only; no application code, tests, generated bundles, or binaries.
6. Confirm exact commits and parent relationships.
7. Push the two branches separately.
8. Obtain and inspect CI run(s) for the exact final code SHA. A green historical run on `d27d47a` is not a green run for the new commit.
9. Do not merge.

Final handoff to Product Owner in Vietnamese, concise but complete:

- New code branch + commit SHA + exact base SHA.
- New docs branch + commit SHA.
- A table of confirmed defects found, root causes, severity, fixes, and tests.
- Localization summary: UI defects vs intentional Vietnamese glossary fields.
- Recorder root cause and exact status: automated pass / physical device pending or passed.
- Test commands with pass/fail counts and any skips/blocks.
- Android/iOS build links and metadata if freshly built from the final commit.
- Top remaining Product Owner steps, especially real microphone QA and live Gemini tests.
- Links/paths to evidence reports.
- Explicit statement: **no branch was merged**.

---

## 5. Required code-quality constraints

Apply these constraints to all implementation work:

1. **Backward compatibility first.** Preserve existing DB schema and stored vocabulary contracts unless a specific unavoidable migration is approved and tested. Prefer additive types or safe defaults.
2. **One source of truth.** Do not add duplicate locale state or parallel recorder state machines. Reuse current architecture or extract a small shared module that production code and tests both call.
3. **No fake testability.** Do not add test-only behavior to production. Test adapters must be injectable and must preserve the production path.
4. **Visible failure over silent no-op.** Any invalid/missing URI, zero-duration recording, unavailable STT backend, permission denial, or failed recorder operation must result in a clear localized user-facing state and safe lifecycle cleanup.
5. **Exactly-once terminal behavior.** One recording session must yield at most one terminal result / callback / STT invocation. Prevent duplicate history saves.
6. **Locale is explicit.** Use invocation-time language snapshots for asynchronous AI operations; do not accidentally re-read a newly changed global locale halfway through a multi-pass request.
7. **Glossary and prose are separate.** Never map `.vi` into an English explanation field. Do not remove legitimate Vietnamese glossary fields just to make a raw English-mode scan green.
8. **No hidden fallback.** Missing English UI strings must be found and translated; do not silently display Vietnamese fallback under English labels.
9. **No regressions to Taiwan learning content.** Traditional Chinese, Pinyin, Taiwanese usage, and English code-switching behavior remain intact.
10. **Do not weaken validators / prompt guardrails.** If the output contract needs revision, test both `vi` and `en`, malformed and empty payloads, and legacy persisted data.
11. **No unrelated model / dependency upgrades.** Only change Expo/audio dependencies if the installed version demonstrably causes the failure and the version change is compatible with the locked Expo SDK. Explain why and test native builds.
12. **Diagnostics are privacy-safe.** No API key, raw audio, recognized personal speech, or personal name in log output or public evidence.
13. **No fabricated pass.** A unit test, mocked STT, successful build, live API test, and physical device recording are separate evidence categories.

---

## 6. Minimum expected automated test inventory

Create or extend tests with stable IDs. The exact file layout can follow repository conventions, but the tests must be part of the real test command.

### Localization / English-mode tests

- `LOC-01`: recursive English/Vietnamese dictionary key parity.
- `LOC-02`: all English UI keys resolve to non-empty English text or an explicitly approved language-name / Vietnamese-gloss label.
- `LOC-03`: missing English key does not silently render Vietnamese fallback.
- `LOC-04`: interpolation and plural buckets resolve correctly in both locales.
- `LOC-05`: locale switch immediately updates reactive UI / tab labels and nested screen state.
- `LOC-06`: locale hydration and persistence / concurrent set / DB-failure behavior.
- `LOC-07`: static UI literal scan findings are classified; approved source keys/data are not false positives.
- `LOC-08`: English mode keeps Traditional Chinese and Pinyin while clearly labelling VI gloss fields.
- `LOC-09`: Legacy Vietnamese data is never rendered into English explanation fields.
- `LOC-10`: backup restore preserves or safely defaults `app_language` without altering vocabulary/FSRS data.

### AI prompt / output tests

- `AI-LOC-01`: capture all major AI request prompt bodies in `vi` and `en`.
- `AI-LOC-02`: English general explanation fields are English; `.vi` glossary fields remain Vietnamese when required.
- `AI-LOC-03`: Reasoning Pass 1/Pass 2 use one invocation-time language snapshot.
- `AI-LOC-04`: Conversation Pass 1/Pass 2 preserve the selected language and Traditional Chinese/Pinyin.
- `AI-LOC-05`: local-first and live/mocked results obey the same rendering contract.
- `AI-LOC-06`: locale-specific cache isolation and stale-cache rejection.
- `AI-LOC-07`: empty, malformed, partial, wrong-locale and invalid JSON results are handled safely.
- `AI-LOC-08`: STT prompt language and target-language semantics are independent: English UI + `targetLang='zh'` still transcribes Taiwanese Mandarin.

### Recording / speech tests

- `REC-01`: timer advances while recording is active.
- `REC-02`: timer start is tied to a successful recorder start; failed start does not show fake recording time.
- `REC-03`: manual Done returns a nonzero elapsed duration for a simulated recording.
- `REC-04`: final elapsed duration is captured before UI reset.
- `REC-05`: recorder status callback and manual timer do not reset/stop the wrong session.
- `REC-06`: missing metering does not prematurely discard a valid recording.
- `REC-07`: VAD threshold / silence / no-speech / grace period behavior.
- `REC-08`: manual stop vs VAD vs max-duration vs native finish race converges exactly once.
- `REC-09`: permission denied and permission revoked.
- `REC-10`: prepare / record / stop failure paths restore audio mode and surface an error.
- `REC-11`: URI missing / file missing / zero bytes / unreadable file are visible failures.
- `REC-12`: only finalized valid audio is passed to STT.
- `REC-13`: STT backend unavailable / no key / offline / empty / invalid output handling.
- `REC-14`: successful STT produces Traditional Chinese and optional Pinyin for pronunciation practice.
- `REC-15`: `SpeakPractice` and `VoiceButton` share correct behavior.
- `REC-16`: Cancel and unmount clean up once and do not submit audio.
- `REC-17`: transient audio cleanup leaves persistent documents untouched.
- `REC-18`: no duplicate pronunciation-history record for one recording session.

### Functional regression tests

Add targeted tests for any confirmed defects found during Phase D. Keep existing Package 2–5, SIT, UX-P1, Gemini fallback, B1, B2, B2 hardening, B3, and B3 H1/H2 suites active. Do not delete or weaken an existing test merely to obtain a green build.

---

## 7. Reporting format and evidence integrity

In every report use these status labels consistently:

- `PASS — AUTOMATED`: exact command/test output passed.
- `PASS — DEVICE`: actual test performed on a named physical device with recorded build SHA.
- `FAIL`: reproducible defect remains.
- `BLOCKED`: environment/credential/hardware/service prevents the check.
- `PENDING DEVICE QA`: test requires Product Owner physical-device action.
- `NOT RUN`: not attempted; include reason.
- `PARTIAL`: some cases passed, others did not / remain blocked.

For every defect include:

- ID and severity.
- User-visible symptom.
- Exact reproduction path.
- Code path and line references at the audited commit.
- Root-cause statement and confidence (`confirmed`, `strongly supported`, `hypothesis`).
- Fix summary and source commit.
- Test added and exact output.
- Residual risk and any manual verification still required.

For every test command include:

- Exact command.
- Commit SHA.
- Date/time with Asia/Taipei timezone.
- Runtime / OS / tool versions as relevant.
- Exit code.
- Passed / failed / skipped counts.
- Whether the test is unit, integration, mocked service, live API, build, or physical-device test.

Do not collapse all checks into one overall `PASS` if one important category is still pending. The overall status should remain `PARTIAL` whenever device/live gates remain.

---

## 8. Final execution checklist

Do not mark the task complete until you have attempted all relevant items below.

### Source / audit

- [ ] Re-verified immutable code baseline `d27d47a`.
- [ ] Verified latest docs branch and existing B4 evidence.
- [ ] Inspected all five user-provided screenshots if available.
- [ ] Enumerated user-visible surfaces and recorder consumers.
- [ ] Completed English/Vietnamese string and dictionary audit.
- [ ] Completed AI prompt/schema/output/cache audit.
- [ ] Completed recorder lifecycle, timer, VAD, file, STT audit.
- [ ] Completed six-tab functional audit and issue classification.

### Fix / tests

- [ ] Reproduced and root-caused the 0-second recording issue where possible.
- [ ] Fixed all confirmed P0/P1 defects in scope.
- [ ] Added tests for every implemented fix.
- [ ] Preserved B3/H1/H2 tests and data semantics.
- [ ] Verified English UI and deliberately labelled Vietnamese gloss behavior.
- [ ] Verified actual recorder pipeline logic with injectable deterministic tests.
- [ ] Added manual device checks for native behavior not testable on the host.

### Verification / build

- [ ] Focused suites pass.
- [ ] Full test runner passes or all failures are recorded.
- [ ] TypeScript passes.
- [ ] Python tests pass or blockers recorded.
- [ ] Expo Doctor / Expo config / dependency checks completed.
- [ ] Diff whitespace and secret scans pass.
- [ ] Updated Android build attempted from final SHA.
- [ ] Updated iOS build attempted from final SHA.
- [ ] Build SHA / artifacts / checksums / expiry recorded.
- [ ] Exact-SHA CI checked.

### Evidence / handoff

- [ ] Evidence branch updated with Markdown only.
- [ ] User screenshots indexed with privacy-safe handling.
- [ ] Audit, prompt, recorder, functional, test and issue reports created/updated.
- [ ] Roadmap, project index, audit log and submission evidence record updated.
- [ ] No slides, slide outline, presentation draft, or PDF created.
- [ ] Code branch and docs branch pushed separately.
- [ ] No branch merged.
- [ ] Final Product Owner handoff written in Vietnamese with remaining device steps.

---

## 9. Final instruction

Execute this as one consolidated assignment. Do not return only a plan, do not wait for another prompt, and do not ask the Product Owner to choose between phases. Use engineering judgment to complete every safe, in-scope task in the current environment. When a task depends on a missing phone, microphone, API key, signing identity, network service, or artifact permission, leave it clearly pending and continue with all other work.

The priority order is:

1. **P0: Diagnose and repair the 0-second microphone recording failure and all silent failure paths.**
2. **P1: Correct English UI / AI language leakage without deleting intentional Vietnamese glossary data or breaking B3/H1/H2.**
3. **P1/P2: Find and fix other confirmed high-impact functional regressions.**
4. **P2: Run complete automated regression and build fresh native artifacts from the final code SHA.**
5. **P2: Archive rigorous, factual evidence for the December 21, 2026 course submission.**

Do not merge. Preserve the accepted baseline. Be explicit about what is proven and what still requires the Product Owner's physical-device verification.
