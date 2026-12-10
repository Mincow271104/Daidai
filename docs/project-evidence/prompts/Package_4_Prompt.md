# DaiDai 2.0 — Package 4 Implementation Prompt
## Speech Processing Reliability + Context-Aware Conversation & Situational Roleplay

**Execution owner:** Gemini Hydrogen 4 in Antigravity  
**Project Owner:** DaiDai Product Owner  
**Working language:** Vietnamese for owner-facing communication; English for code comments where appropriate and all academic evidence documents.  
**Repository:** `https://github.com/Mincow271104/Daidai`

---

# 1. Your Mission

You are the primary implementation engineer for DaiDai 2.0. Implement **Package 4 as one integrated package**, combining exactly these two approved original work packages:

- **WP-04 — Speech Processing Reliability**
- **WP-07 — Context-Aware Conversation and Situational Roleplay**

Do not split this assignment into multiple prompts or create additional feature packages. Inspect the existing implementation, make the scoped changes, test them, update academic evidence, and push the two coordinated branches described below.

This is an upgrade to an existing application, not a rewrite. Preserve the current architecture, user data, six-tab navigation, Package 1–3 behavior, and backward compatibility. Implement only the approved Package 4 scope.

**Required working style:** perform one focused inspection, one implementation pass, and one in-scope verification pass. Do not create an endless review/correction cycle. Fix genuine functional, security, data-loss, or CI failures found during this work, but do not add unrelated polish or speculative improvements.

# 2. Verified Project Baseline and Owner Decisions

## 2.1 Current architecture

DaiDai currently uses:

- React Native `0.86.3`
- Expo SDK `~57.0.34`
- TypeScript `~6.0.3`
- React Navigation v7
- Zustand v5
- `expo-sqlite` and `ts-fsrs`
- Gemini BYOK through `x-goog-api-key` HTTP headers and SecureStore
- Optional local FastAPI + Faster-Whisper speech server (`server/gpu_server.py`)
- `expo-audio` for recording and `expo-speech` for speech playback

The app has six existing tabs: Conversation, AI Chat, Home, Vocabulary, Quests, and Field. Do not add a seventh tab.

Important current files include (inspect actual current code before editing):

- `src/hooks/useRecorder.ts`
- `src/screens/ConversationScreen.tsx`
- `src/components/NativeFeedbackModal.tsx`
- `src/components/DialogueModal.tsx`
- `src/components/ApiKeySettingsModal.tsx`
- `src/services/api.ts`
- `src/services/ai/conversationService.ts` if present; otherwise follow the actual current service organization
- `src/utils/speak.ts`
- `src/constants/scenarios.ts`
- `src/database/repository.ts`
- `server/gpu_server.py`
- `tests/`, `.github/workflows/test.yml`, `AGENTS.md`, `SETUP.md`

Do not assume every listed path exists or that the original line numbers still apply. Trace the actual call graph and module boundaries.

## 2.2 Accepted Package 3 baseline

Package 3 has been formally accepted by the Product Owner. Its accepted code revision is:

`feature/package-3-database-learning` @ `b6a2847f87672b26b836a83db0dd5ed9b6ed31eb`

The corresponding evidence revision is:

`docs/daidai-development-evidence` @ `bcd67f01f14d92cae7eed16430d8a384e2d308f9`

The latest verified Ubuntu CI was Run `48357471289` (success). Package 3 includes versioned SQLite migrations through schema v3, `phrase_role`, vocabulary identity and FSRS improvements, the offline-first quiz engine, AI validators/guardrails, local GPU authentication, and the Node/Python test baseline.

**Package 4 must build from the accepted Package 3 code revision.** Do not reopen Package 3 or change its completed behavior unless a real Package 4 integration defect makes a narrowly scoped change necessary. If such a dependency is unavoidable, document it precisely; do not use this as a reason to refactor Package 3.

## 2.3 Owner-approved native build and device-test policy — mandatory

The owner has explicitly deferred native builds and physical-device testing until **after Packages 1–5 are complete and one consolidated UX polish session is finished**. A previous GitHub hosted `macos-26` runner acquisition failure blocked an iOS build before Xcode started.

During Package 4:

- Do **not** trigger `.github/workflows/build-ios.yml`.
- Do **not** trigger EAS Android APK builds.
- Do **not** retry macOS runner provisioning.
- Do **not** switch `macos-26` to an Intel runner merely to bypass the previous failure.
- Do **not** modify or delete the existing native build workflows.
- Continue code-level tests, Python tests, TypeScript, Expo Doctor, Expo config, and Ubuntu CI.
- Physical iOS/Android measurements and walkthroughs must be marked `DEFERRED` or `NOT TESTED`, never `PASS`.

This is an owner decision, not an implementation blocker. Do not ask the owner to reverse it.

# 3. Branch and Git Safety

Before changes:

1. Confirm repository root, current branch, and exact HEAD.
2. Run `git status --short --branch` and inspect staged, unstaged, and untracked changes.
3. Preserve all unrelated user changes. Do not reset, clean, stash, discard, or overwrite them.
4. Confirm that the accepted Package 3 revision is available locally and remotely.
5. Create the new code branch `feature/package-4-speech-conversation` from exactly `b6a2847f87672b26b836a83db0dd5ed9b6ed31eb` (or from an already-created branch demonstrably pointing to that exact base).
6. Keep evidence/documentation work on `docs/daidai-development-evidence`, starting from its current owner-approved evidence head. Do not mix evidence-only commits into the code branch.
7. Keep code commits on `feature/package-4-speech-conversation` and evidence commits on `docs/daidai-development-evidence`.

Never:

- Commit Package 4 work directly to `master` or `main`.
- Merge into `master` or `main` without explicit owner authorization.
- Force-push or rewrite Git history.
- Include local `.env`, API keys, Bearer tokens, audio recordings, user messages, or other secrets in commits or reports.
- Claim a branch or CI run is verified without checking its actual SHA/status.

Commit and push the finished Package 4 code and evidence to their respective branches. If the working tree contains unrelated modifications, do not include them in either commit.

# 4. Package 4 Scope Summary

## Workstream A — WP-04: Speech Processing Reliability

Implement and test these connected requirements:

1. Improve recording reliability and introduce a maximum recording-duration safety cap while preserving the existing VAD behavior.
2. Stop active recordings safely when the recorder-owning component unmounts; prevent orphaned recordings and timers.
3. Clean temporary recording files after transcription where they are no longer needed, while preserving recordings intentionally retained by the Native Feedback workflow.
4. Remove hardcoded private LAN IP addresses from local GPU discovery.
5. Reuse the existing configurable local GPU URL/token settings and UI; do not create duplicate settings.
6. Probe candidate local GPU servers in parallel, with an approximately 600 ms discovery budget and a 30-second negative cache.
7. Refactor FastAPI Whisper inference so long-running inference does not block the ASGI event loop; serialize access to the shared Whisper model safely.
8. Apply field-specific Whisper prompt hints safely for non-`zh` technical/domain speech without biasing the model to hallucinate a language or phrase.
9. Prepare a reproducible empirical benchmark protocol for audio presets. Actual iOS/Android device measurements remain deferred under the owner's build policy.

## Workstream B — WP-07: Context-Aware Conversation and Situational Roleplay

Implement and test these connected requirements:

1. Add context-aware handling for follow-up/ellipsis utterances in `ConversationScreen`, using at most the two most recent relevant turns and a strict five-minute time-to-live.
2. Apply context only when the new utterance is genuinely context-dependent (for example, a short follow-up such as `那大杯的呢？`), not to unrelated standalone utterances.
3. Add a visible Polite/Casual register control. The selected register must influence the generated Taiwanese Mandarin output in an understandable way without changing the speaker's intended meaning.
4. Ensure the AI cache key is context- and register-aware so responses from unrelated contexts or register modes cannot collide.
5. Improve `DialogueModal` role assignment, Taiwanese naturalness feedback for both correct and incorrect choices, useful vocabulary saving from dialogue turns/recap, and a post-dialogue learning summary card.
6. Preserve existing pre-baked and user-created scenarios, their stored turns, and their backward compatibility.
7. Expand situational roleplay only to the extent approved by the existing project blueprint / original upgrade plan. Do not invent a large new scenario catalog or unrelated gamification.

# 5. Implementation Details and Acceptance Requirements

## A. Recording lifecycle, duration cap, and audio cleanup

Primary starting point: `src/hooks/useRecorder.ts`.

### A1. Duration cap

- Inspect the installed `expo-audio` package version and its actual TypeScript declarations.
- Read the matching versioned Expo SDK 57 documentation before implementing Expo APIs. Do not rely on remembered APIs or current `latest` docs when SDK 57 docs are available.
- Use the supported `record({ forDuration: seconds })` / `RecordingStartOptions.forDuration` capability for Android and iOS when compatible with the installed SDK, while retaining an explicit application-level safety guard if needed.
- Keep the current silence VAD defaults (`-38 dB` threshold and `1500 ms` silence timeout) unless the actual code/API requires a narrowly justified adjustment.
- Define and document one sensible maximum duration appropriate for the existing short-conversation workflow. Keep it configurable through the hook options if this is the cleanest backward-compatible implementation.
- Ensure duration timeout and VAD timeout cannot race into duplicate stop callbacks. Manual stop, cancel, max-duration stop, and VAD auto-stop must converge on safe idempotent lifecycle logic.
- Do not silently truncate and transcribe an invalid/empty recording. Surface the existing appropriate UI feedback.

### A2. Unmount and interruption cleanup

- Current cleanup must do more than clear JavaScript timers. If a recording is active when the hook/component unmounts, stop it safely, release audio mode/resources, and prevent an orphan recording.
- Handle media-service reset/interruption states exposed by the installed SDK where practical.
- Avoid state updates after unmount. Avoid calling `stop()` twice from overlapping cleanup paths.
- Ensure a failed prepare/start path resets timers, flags, microphone mode, and UI state safely.
- Preserve current permission handling and front/back microphone user flows.

### A3. File lifetime and privacy

- Trace every caller of `useRecorder()` and `transcribeSpeech()` before changing the recording directory or cleanup semantics.
- For transient Conversation recordings: delete the generated cache `.m4a` after the STT operation has fully completed, whether STT succeeds, returns no text, throws, or falls back from local GPU to Gemini. Use `finally`-based cleanup and idempotent file deletion.
- Delete only app-owned temporary cache files. Do not delete arbitrary user-selected URIs or persistent document files.
- `NativeFeedbackModal` is different: its recording is intentionally replayed and its URI may be persisted as `phrase_corrections.audio_uri`. Keep this recording in the app document directory (or use an equivalent safe persistent-copy flow) and do not delete it immediately after transcription.
- Ensure cleanup does not delete an audio file before a pending upload/read has completed.
- Do not store recorded audio in Git, test fixtures, diagnostics, or academic evidence. Use synthetic/test audio for automated tests and obtain explicit permission before collecting real-person audio for research evidence.

### A4. Tests

Add deterministic tests for:

- Manual stop, cancel, VAD auto-stop, and max-duration stop.
- At-most-once completion callback under competing stop conditions.
- Unmount while recording and cleanup on failed start/stop.
- Temporary cache-file deletion on success, failure, empty transcription, and thrown error.
- Persistent Native Feedback recording is not deleted by the transient cleanup helper.

If native recorder behavior cannot be executed in Node CI, extract the smallest meaningful lifecycle/cleanup policy into pure testable helpers and mock the Expo boundary. Be explicit about what is mocked. Do not call a mocked lifecycle test a physical-device integration test.

## B. Local GPU discovery and speech server

Primary starting points: `src/services/api.ts`, `src/components/ApiKeySettingsModal.tsx`, `src/database/repository.ts`, and `server/gpu_server.py`.

### B1. Configurable URL; remove hardcoded LAN IPs

- Remove the existing hardcoded `172.17.14.x` candidates from `getLocalGpuCandidates()` and any other hardcoded private LAN IPs used for GPU discovery.
- Reuse the existing configurable local GPU URL flow in `ApiKeySettingsModal` and the existing `getLocalGpuUrlSetting()` / SecureStore token mechanisms.
- Keep an optional documented development environment variable only if it already serves a valid purpose; do not make the app depend on it.
- Do not add a second GPU URL field or a new database migration if the existing `local_gpu_url` setting is sufficient.
- Show a concise connection state in the existing settings UI where appropriate (for example: configured / reachable / unavailable / authentication required). Avoid a broad Settings redesign.
- Never display or log the Bearer token.

### B2. Parallel probe and negative cache

- Probe configured candidates concurrently rather than sequentially waiting up to 1.2 seconds for each candidate.
- Target an approximately 600 ms discovery budget for the local GPU availability decision. A timed-out probe must not hold up the cloud fallback path.
- Use a 30-second negative cache to avoid repeatedly probing a known-unavailable server during normal use.
- Invalidate or refresh the cache when the configured URL or relevant credentials change, without using or persisting raw secrets as cache keys.
- Preserve Bearer authentication on both `/health` and `/transcribe` requests when a token is configured.
- Select a reachable candidate deterministically (respect configured/last-known-good priority when more than one responds).
- Ensure aborted/timed-out requests release timers/controllers correctly.
- Ensure the Gemini multimodal fallback remains available and is not delayed by a chain of slow or unreachable private IPs.

### B3. Safe domain/field prompts

- Inspect the existing `FIELD_PROMPTS` and current `/transcribe` parameters.
- Apply concise, neutral domain hints for non-`zh` technical/domain speech where useful (for example, common IT terminology), but do not hardcode a guessed transcript, company name, sentence, or expected answer.
- Preserve multilingual auto-detection when the user has not selected a language.
- Preserve code-switching and English technical terms; do not force a Chinese-only language mode for multilingual audio.
- Keep Taiwan Traditional Chinese/OpenCC behavior when the detected language is Chinese.
- Add tests showing that the appropriate field hint is selected and that it does not overwrite an explicit language choice.

### B4. Non-blocking FastAPI inference

- Refactor `/transcribe` so CPU/GPU-heavy `whisper_model.transcribe(...)` and segment materialization do not run on the FastAPI event loop.
- Use `asyncio.to_thread(...)` for synchronous model inference and an `asyncio.Lock` (or an equivalent single-inference guard) to protect the shared Whisper model from concurrent unsafe access.
- Keep request upload reading and temporary-file creation/cleanup correct. Always remove the temporary upload file in `finally`.
- Keep `/health` responsive while a deliberately slow transcription is in progress. Target the original requirement: `/health` responds in under 100 ms during a mocked long-running `/transcribe` operation in a deterministic local test. Do not claim this timing was measured on a real GPU if it was only measured with a mock.
- Preserve existing Bearer authentication, localhost development exception policy, language selection, VAD/hallucination filtering, OpenCC conversion, and CUDA-to-CPU fallback.
- Do not import or initialize Faster-Whisper/CUDA models in the lightweight CI test environment. Mock the inference function/model and test the actual FastAPI route/concurrency behavior.
- Keep the endpoint contract backward compatible (`audio`, `language`, `field`, `duration_ms`, response `text`/`language`/`error`).

### B5. Python test and CI requirements

- Extend the existing Python test suite with concurrency/event-loop responsiveness coverage.
- Run `python tests/test_gpu_auth.py` and the new speech-server tests in CI.
- The current pinned minimal Python dependencies are in `tests/requirements-gpu-auth.txt` and are installed by `.github/workflows/test.yml` with `pip install --no-deps -r ...`.
- If new lightweight test dependencies (for example, an HTTPX test client) are required, inspect the actual successful CI environment and pin the complete minimal dependency set reproducibly. Do not add CUDA, PyTorch, Faster-Whisper, PyAV, or other production inference packages to Ubuntu CI merely to test authentication/concurrency.
- Do not change production server requirements unless the implementation truly requires it. Clearly separate CI-only test dependencies from production/GPU requirements.

## C. Context-aware live Conversation and Polite/Casual register

Primary starting point: `src/screens/ConversationScreen.tsx`, `src/services/api.ts`, and the current translation service/cache implementation.

### C1. Context eligibility and window

- Pass no more than the **two most recent relevant turns** to `translateInstantFirstPass()`.
- A turn is eligible only if it is from the same active conversation session and is less than **five minutes old** at request time.
- Do not leak context between sessions, after a session reset, or after switching to another conversation history.
- Use context only when the new utterance is context-dependent (ellipsis, omitted referent, clear follow-up, or context-sensitive pronoun/reference). For a standalone utterance, use the existing context-free path.
- Do not send the entire conversation history, all database messages, or stale turns to Gemini.
- Keep the context payload bounded and structured (speaker, utterance, relevant translation if needed, timestamp or age). Avoid duplicate current utterances.
- Make the prompt explicitly instruct the model to use the previous turns only to resolve omitted information; do not continue the old topic when the current utterance clearly starts a new topic.

### C2. Cache isolation

- The cache key must include the normalized current utterance, direction/sender, field, register, and a stable bounded context fingerprint when context is actually used.
- Context-free requests must retain a distinct key from context-aware requests.
- Never allow a cached response from one session/context/register to be served to a different context or register.
- Do not include raw API keys, Bearer tokens, or unnecessary private message content in persistent cache identifiers or logs. A deterministic non-secret fingerprint of the bounded context is sufficient.
- Preserve the existing offline phrase/cache behavior; context should not break a safe context-free offline match.

### C3. Polite/Casual control

- Add a small, clearly visible Polite/Casual segmented control or equivalent selector in the existing Conversation UI. Use understandable Vietnamese labels (for example, `Lịch sự` and `Thân mật`) while internal enum values may be `polite` and `casual`.
- Pick and document a sensible default that preserves the current expected user experience; do not silently change the meaning of existing translations.
- Pass the selected register through the service boundary into the translation prompt.
- The register should alter pragmatic tone and politeness markers appropriate to Taiwan Mandarin, not facts, speaker intent, or the Vietnamese/English translation meaning.
- Reset or retain the selected register consistently when switching/starting sessions; do not let a stale render closure apply a previous setting.
- If no network/Gemini call is made (offline phrasebook/local cache), do not fabricate a register-specific result. Clearly retain the existing local result behavior.
- Avoid database schema changes for the register unless the approved architecture requires persistence; in-memory/session-level state is preferred for this package.

### C4. Backward compatibility and tests

- Prefer optional parameters or a typed options object so existing call sites of `translateInstantFirstPass()` remain valid.
- Add deterministic tests for:
  - Follow-up ellipsis resolving with two recent turns.
  - Context excluded after the five-minute TTL.
  - Only the last two eligible turns supplied.
  - Context not crossing session boundaries.
  - Standalone utterance not inheriting unrelated context.
  - Register prompt difference (polite vs casual) without changing user utterance.
  - Cache key separation by context and register.
  - Context-free offline phrase/cache behavior remains unchanged.
- Add a small set of approved Taiwanese Mandarin context cases to `eval/taiwan_cases.json` if that file exists; otherwise add the cases to the existing evaluation fixture location. Keep cases synthetic and version-controlled. Do not call live Gemini in deterministic CI tests.

## D. Situational Roleplay and post-dialogue learning summary

Primary starting point: `src/components/DialogueModal.tsx`, `src/constants/scenarios.ts`, `src/services/api.ts`, and the existing dialogue types.

### D1. Role clarity

- Make it obvious who the learner plays and who the Taiwanese counterpart plays before and during a scenario.
- Reuse `character_name` and `user_role_name` fields where already present. Extend types/schema only in a backward-compatible optional manner if genuinely necessary.
- Existing saved custom scenarios may omit role labels; render a safe fallback rather than breaking older saved JSON.

### D2. Taiwanese naturalness explanations

- After the learner chooses an option, show clear feedback for both correct and incorrect choices.
- Explain briefly in Vietnamese why the chosen expression is natural, overly literal, too direct, grammatically incorrect, or otherwise unsuitable in the specific Taiwan context. For a correct answer, explain why it fits; for an incorrect answer, explain the issue and show/identify the better response.
- Do not merely display `Correct` / `Incorrect` without an explanation.
- Prefer adding an optional explanation/rationale field to the dialogue option/response schema and populating it for generated scenarios. Validate AI-generated structure through the existing validation layer.
- For pre-baked scenarios, add carefully reviewed static explanations for their existing options. Do not leave the pre-baked scenarios without feedback just because they do not require a Gemini call.
- Do not invent cultural claims or assert a phrase is universally rude/natural. Keep explanations scenario-specific and appropriately qualified.
- Ensure explanation content is displayed before the learner advances to the next turn.

### D3. Save useful phrases and vocabulary

- Preserve the current explicit save action from recap/turns and ensure it covers useful learner and counterpart expressions where appropriate.
- Prevent duplicate saves using the existing repository vocabulary identity rules.
- Preserve valid Traditional Chinese, Pinyin, Vietnamese meaning, topic, source, and dialogue context.
- Do not automatically save every generated option or every AI response without user intent.
- Do not create a new database table or migration for Package 4 roleplay.

### D4. Post-dialogue learning summary

At the end of a completed dialogue, show a compact learning summary card containing useful, factual session information such as:

- Scenario title and learner/counterpart roles.
- Completed turns and correct/selected responses where those values are actually tracked.
- Key Taiwanese expressions from the dialogue, with Pinyin and Vietnamese meaning when available.
- Brief naturalness/usage reminders drawn from the explanations actually shown during the dialogue.
- Clear save actions for selected useful phrases.

Do not invent a score if no scoring rule is defined. Do not present an arbitrary percentage or claim language proficiency improvement based on one short roleplay. This is a per-session learning recap, not the Package 5 analytics dashboard.

### D5. Situational scenario expansion

- Inspect the approved blueprint and original upgrade plan before adding scenarios.
- Preserve current pre-baked and custom scenario behavior.
- Add only a small, coherent set of Taiwan-specific scenarios explicitly supported by the existing plan (examples referenced by the project include convenience-store interactions, rental/housing communication, and office/professional communication).
- Keep each scenario's role, situation, dialogue turns, natural options, and explanations internally consistent.
- Prefer reusable scenario data over hardcoding new screen flows.
- Do not add an unbounded scenario marketplace, multiplayer, voice roleplay, or unrelated gamification.

### D6. Tests

Add deterministic tests for:

- Legacy pre-baked and saved custom scenario objects with missing optional role/explanation fields.
- Role labels rendered/fallback behavior at the data/model level.
- Correct and incorrect option rationale mapping.
- Generated dialogue response validation, including missing/malformed explanations.
- Recap phrase saving, identity-based duplicate prevention, and preservation of `tw`, Pinyin, Vietnamese, topic, and source fields.
- Summary content built only from actual completed turns and known data; no fabricated score.

Use synthetic scenario fixtures; do not use user conversations or private recordings.

# 6. Audio Preset Benchmark — Protocol Now, Device Results Later

The original WP-04 requests empirical comparison of:

1. `16 kHz`, mono, approximately `32 kbps` AAC.
2. `44.1 kHz`, mono, approximately `48–64 kbps` AAC.
3. The installed SDK's `RecordingPresets.HIGH_QUALITY` configuration.

For each candidate, the eventual device benchmark should record:

- Actual encoded sample rate, channel count, codec/container, and bitrate where measurable.
- Playback quality and file size.
- Decode compatibility through the project's PyAV/Faster-Whisper path.
- STT latency and WER/CER against a fixed, consented, controlled utterance set.
- Device model, OS version, app build/commit, test environment, and number of repetitions.

During Package 4, create a reproducible **benchmark protocol** and a results table template in the evidence branch. Include how to generate/use the same fixed utterances and how to record file size, latency, and transcription accuracy. Make an engineering recommendation only to the extent supported by SDK specifications or existing reproducible tests.

**Do not record fabricated benchmark values.** Mark all physical iOS/Android measurements as `DEFERRED — NOT TESTED` until final device testing after Package 5. Do not select a device-validated primary/fallback preset without real device evidence. The app may use a safe SDK-supported preset in the meantime; clearly distinguish this provisional engineering choice from an empirically validated result.

# 7. Documentation and Academic Evidence — Mandatory

The final project is an English-language academic submission. Keep evidence documents in **English**, factual, concise, reproducible, and consistent with actual code/tests. Keep the owner-facing summary in Vietnamese.

Update the existing evidence structure on `docs/daidai-development-evidence`; do not create a second parallel evidence tree.

## 7.1 Preserve this exact prompt

Save this prompt verbatim to:

`docs/project-evidence/prompts/Package_4_Prompt.md`

Do not replace it with a short summary. If additional implementation decisions are made, record them in the implementation report / architecture decisions, not by silently rewriting the original prompt.

## 7.2 Implementation and test reports

Update/create:

- `docs/project-evidence/implementation/Package_4_Report.md`
- `docs/project-evidence/testing/Package_4_Test_Report.md`
- `docs/project-evidence/screenshots/Package_4/README.md`

The implementation report must include:

1. Scope summary mapping to WP-04 and WP-07.
2. Problem → approach → files changed → outcome → trade-offs for each workstream.
3. Actual service/data flow diagrams where useful (Mermaid is acceptable).
4. Recording lifecycle and cleanup behavior.
5. GPU discovery, authentication, timeout, negative cache, and concurrency behavior.
6. Context eligibility rules, TTL, two-turn cap, register behavior, and cache-key isolation.
7. Roleplay feedback, role assignment, vocabulary saving, and summary behavior.
8. SDK/API version details verified against Expo SDK 57 documentation.
9. Known limitations and deferred physical-device benchmark status.
10. Code branch, base SHA, implementation commit(s), and CI run URL/SHA.

The test report must provide a verification matrix with:

- Test ID.
- Objective.
- Test environment.
- Exact command or test case.
- Expected result.
- Actual observed result.
- Status (`PASS`, `FAIL`, `BLOCKED`, `NOT TESTED`, or `DEFERRED`).

Clearly distinguish pure unit tests, mocked native/API boundary tests, Python ASGI tests, Ubuntu CI, and physical-device testing. Never describe mocks as real hardware verification.

## 7.3 Benchmark protocol and evidence capture plan

Add a focused document, for example:

`docs/project-evidence/testing/Package_4_Audio_Benchmark_Protocol.md`

Include the benchmark candidates, test utterance protocol, WER/CER method, file-size/latency measurements, device metadata to capture, repeated-run method, and an empty results table with all physical-device rows marked `DEFERRED — NOT TESTED`.

In `docs/project-evidence/screenshots/Package_4/README.md`, specify the exact screenshots/clips to capture later, such as:

- Recording settings and selected preset (clearly labeled provisional until tested).
- Local GPU URL/connection state without exposing the Bearer token.
- Context-aware follow-up example with the two-turn window visible in a sanitized debug/evidence view.
- Polite vs Casual output comparison using the same synthetic input.
- Role assignment and correct/incorrect naturalness explanation.
- Post-dialogue summary and phrase-saving flow.
- CI evidence and Python concurrency test output.

Do not manufacture screenshots or claim that a screenshot exists if it was not captured. Include a clear `NOT CAPTURED` checklist for evidence that must be gathered during final device testing.

## 7.4 Architecture decisions and traceability

Update:

- `docs/project-evidence/decisions/Architecture_Decisions.md` — append only decisions genuinely made in Package 4, including alternatives considered and rationale.
- `docs/project-evidence/final-submission/Proposal_Traceability.md` — map WP-04 and WP-07 requirements to implementation files, tests, commits, and evidence status.
- `docs/project-evidence/final-submission/Project_Evidence_Index.md` — update Package 3 to `ACCEPTED BY PRODUCT OWNER`, and update Package 4 prompt/report/test/screenshot links, code branch, final commit SHA, CI run, review status, and outstanding work.
- `docs/project-evidence/architecture/WP_to_Package_Mapping.md` only if the current mapping/status requires a factual status update; do not rewrite the approved grouping.

Also update the Package 3 acceptance status in its report/traceability/index where appropriate:

`PACKAGE 3 ACCEPTED BY PRODUCT OWNER — CODE/CI VERIFIED; PHYSICAL DEVICE TEST DEFERRED`

Do not modify Package 1/2/3 technical results. Preserve Package 3 known limitations exactly (including its five moderate npm audit advisories, `npm audit` exit code 1, and physical-device test status).

## 7.5 Academic honesty and evidence hygiene

- All implementation/test documentation must be in English.
- Never invent CI URLs, commit SHAs, device models, iOS/Android versions, benchmark values, WER/CER scores, latency, screenshots, or test outcomes.
- If a test cannot be run, report why and set `NOT TESTED`, `BLOCKED`, or `DEFERRED` accurately.
- Do not include API keys, Bearer tokens, authorization headers, real user audio, private conversation messages, or raw user content in evidence.
- Prefer synthetic examples and sanitized logs.
- Preserve prompts, configuration changes, actual test logs, and small reproducible examples that demonstrate what the project contributes academically.

# 8. Automated Verification and CI

Use the existing project test baseline. Do not introduce Jest/Vitest or a second test framework merely for convenience; the current test runner is Node's built-in `node:test` via `npm test`.

Before commit, run the full relevant verification suite from the app/repository root:

```bash
npm ci
npm test
python tests/test_gpu_auth.py
python tests/test_gpu_server_concurrency.py
npx tsc --noEmit
npx expo-doctor
npx expo config --type public
```

If the new Python test file has a different justified name, update the command and evidence matrix accordingly. Do not silently omit the concurrency test from CI.

Ensure `.github/workflows/test.yml` runs:

- Node 22 setup and `npm ci`.
- Python 3.12 setup.
- The pinned minimal Python test dependencies.
- `npm test`.
- Existing GPU authentication tests.
- New GPU server concurrency/event-loop responsiveness tests.
- TypeScript typecheck.
- Expo Doctor.
- Expo public config.

Use `ubuntu-latest` and keep the workflow triggered by `feature/**` and the existing supported branches. Do not modify native build workflows.

Run tests at least once locally before pushing, then verify the actual GitHub Actions run on the final code commit. A green local test is not evidence of a green CI run. Record the run ID, URL, conclusion, job steps, and exact test counts from the logs.

Do not run `npm audit fix --force`. Do not downgrade Expo or force-upgrade dependencies to make audit output disappear. Re-run audit only if dependency changes make it materially necessary; accurately preserve/report residual advisories and their exit code.

# 9. Strict Exclusions — Do Not Expand Scope

Package 4 does **not** include:

- Package 5 analytics dashboard, learning recommendations, JSON backup/restore, pronunciation-attempt history, or final AI evaluation runner.
- A new seventh navigation tab.
- New SQLite schema migrations or destructive database changes.
- Refactoring the whole AI service architecture or replacing the Gemini transport/BYOK design.
- Replacing existing Taiwan Guardrails, validators, diagnostics, SecureStore, quota ledger, or GPU authentication.
- Cloudflare Worker activation or a new public backend/proxy architecture.
- Always-on/background microphone recording.
- Live acoustic pitch/tone scoring claims; existing ASR/Pinyin comparison limitations remain.
- Multiplayer, social features, subscriptions, monetization, or unrelated gamification.
- Broad visual redesign or global UX polish (deferred until after Packages 1–5).
- IPA/APK builds or physical-device acceptance tests during this package.

Use existing APIs, screens, settings, stores, and database capabilities wherever practical. Add no production dependency unless necessary and SDK-compatible. Avoid unrelated formatting or large-scale file restructuring.

# 10. Definition of Done

Package 4 is ready for Product Owner review only when all applicable conditions below are true:

## Code and functionality

- [ ] Duration cap is enforced safely and does not race VAD/manual stop.
- [ ] Active recording is stopped/released on unmount and interruption/error paths are safe.
- [ ] Temporary Conversation audio is deleted after STT; intentionally retained Native Feedback audio remains accessible.
- [ ] Hardcoded private LAN IPs are removed from GPU discovery.
- [ ] Existing GPU URL/token settings are reused; no duplicate settings are introduced.
- [ ] Parallel GPU probing and 30-second negative caching are implemented and bounded by the intended discovery budget.
- [ ] Local GPU unavailable/unauthorized/slow paths fall back to Gemini without excessive delay.
- [ ] FastAPI inference runs off the event loop and shared Whisper access is safely serialized.
- [ ] `/health` remains responsive during mocked slow inference; the test is in Ubuntu CI.
- [ ] Field hints are applied safely without forcing language or inventing transcript content.
- [ ] Conversation uses at most two relevant turns and a strict five-minute context TTL.
- [ ] Standalone utterances and new sessions do not inherit stale/unrelated context.
- [ ] Polite/Casual toggle is visible and materially changes register without changing meaning.
- [ ] Cache keys are isolated by context and register.
- [ ] Dialogue roles are clear with backward-compatible fallbacks.
- [ ] Correct and incorrect roleplay options both show a concise Taiwanese naturalness explanation.
- [ ] Useful phrases can be saved without duplicates.
- [ ] End-of-dialogue recap is grounded in actual session data and does not invent scores.
- [ ] Approved scenario expansion, if any, stays within the source plan.

## Tests and static checks

- [ ] New deterministic Node tests pass.
- [ ] Existing Package 2 and Package 3 tests remain passing.
- [ ] Python GPU auth tests pass.
- [ ] Python concurrency/event-loop responsiveness tests pass.
- [ ] `npx tsc --noEmit` exits 0.
- [ ] `npx expo-doctor` passes or any existing/residual issue is explicitly documented without misrepresentation.
- [ ] `npx expo config --type public` exits 0.
- [ ] Ubuntu CI succeeds on the final code commit and includes the new Python test.

## Documentation and Git

- [ ] Exact Package 4 prompt is saved in the evidence branch.
- [ ] Package 4 implementation report and test report are complete.
- [ ] Package 4 audio benchmark protocol is saved; physical-device results remain honestly deferred.
- [ ] Screenshot README and evidence checklist are complete; uncaptured items are not falsely marked complete.
- [ ] Architecture decisions, Proposal Traceability, and Project Evidence Index are updated.
- [ ] Package 3 is recorded as accepted by the Product Owner.
- [ ] Code branch and evidence branch are both committed, pushed, and their exact SHAs verified.
- [ ] No changes have been merged into `master`/`main`.
- [ ] No native build was triggered.

# 11. Final Response to the Product Owner

At completion, report in Vietnamese with a concise, factual summary:

1. Package 4 status: `IMPLEMENTED — AWAITING PRODUCT OWNER ACCEPTANCE` or the exact blocker status.
2. Code branch, base SHA, final code commit SHA, and link.
3. Evidence branch final commit SHA and link.
4. CI run URL, run ID, conclusion, and exact passed test counts.
5. Major files/modules changed and the actual behaviors implemented.
6. Tests that passed and exact commands.
7. Limitations: physical iOS/Android benchmark `DEFERRED / NOT TESTED`; IPA/APK `DEFERRED`; anything blocked must be labeled precisely.
8. Evidence files created/updated and the evidence index location.
9. Any remaining genuine blocker, with the smallest clear explanation.

Do not ask for additional corrections for wording, minor documentation formatting, or optional test expansion. Do not start Package 5 until the Product Owner has reviewed and accepted Package 4.

**Target final status string:**

`PACKAGE 4 IMPLEMENTED — AUTOMATED CI VERIFIED — PHYSICAL DEVICE BENCHMARK DEFERRED — AWAITING PRODUCT OWNER ACCEPTANCE`

---

# 12. Authoritative References

Inspect these repository documents before implementation and keep them as the authoritative project framing:

- `docs/project-evidence/architecture/DaiDai_2.0_Final_Blueprint.md`
- `docs/project-evidence/architecture/WP_to_Package_Mapping.md`
- `docs/project-evidence/decisions/Architecture_Decisions.md`
- `docs/project-evidence/final-submission/FINAL_PROJECT_PROPOSAL_PUBLIC.md`
- `docs/project-evidence/final-submission/Proposal_Traceability.md`
- `docs/project-evidence/final-submission/Project_Evidence_Index.md`
- Existing Package 1–3 prompts/reports/test reports.
- The original `UpgradePLan.txt` sections referenced by WP-04 and WP-07, if present in the repository/workspace.

For Expo API changes, use the versioned SDK 57 documentation and the installed package's type declarations:

- `https://docs.expo.dev/versions/v57.0.0/sdk/audio/`
- `https://docs.expo.dev/llms.txt` (follow relevant links when SDK documentation is ambiguous)

The implementation must follow the actual installed Expo SDK 57 API, not an API inferred from a different SDK version.
