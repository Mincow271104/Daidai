# DaiDai 2.0 — Package 5 Implementation Prompt
## Learning Analytics, Validated Backup & Restore, Pronunciation History, Diagnostics, and Live AI Evaluation

**Execution owner:** Gemini Hydrogen 4 in Antigravity  
**Project Owner:** DaiDai Product Owner  
**Project Manager / Architecture Reviewer:** ChatGPT  
**Owner-facing language:** Vietnamese  
**Code/evidence language:** English for academic Markdown, test reports, architecture decisions, CLI reports, and code comments where appropriate  
**Repository:** `https://github.com/Mincow271104/Daidai`

---

# 1. Mission and Scope

Implement **Package 5 as one integrated package**, combining exactly the two remaining approved work packages:

- **WP-06 — Learning Analytics, Vocabulary Backup, and Personalization**
- **WP-08 — Pronunciation Attempt History and Live AI Evaluation**

This is the final planned implementation package. Treat it as an incremental upgrade to the existing DaiDai 2.0 application, not a rewrite. Preserve the current architecture, user data, six-tab navigation, SQLite schema version 3, Package 1–4 behavior, Package 2 security controls, Package 3 FSRS/offline-learning invariants, and Package 4 speech/context behavior.

The assignment includes implementation, deterministic tests, Ubuntu CI verification, reproducible evaluation tooling, and complete English academic evidence in the evidence branch. Do not split this assignment into multiple prompts or packages. Do not add unrelated features or broaden the product scope.

**Required execution style:**
1. Perform one focused code/evidence inspection pass.
2. Implement the approved WP-06 + WP-08 scope in one cohesive pass.
3. Perform one complete verification pass, fix only genuine functional/security/data-loss/CI failures, and prepare the evidence records.

Do not create an endless review/correction loop. Avoid speculative refactors, cosmetic rework, optional framework migrations, broad dependency upgrades, or changes that are not necessary for Package 5.

# 2. Accepted Project Baseline and Owner Decisions

## 2.1 Accepted code baseline

Package 4 is now **formally accepted by the Product Owner**. Package 5 must start from this exact code commit:

- **Code branch:** `feature/package-4-speech-conversation`
- **Accepted Package 4 code SHA:** `ee85b329e0ddd40980cea511b68bc413bf8d6b4a`
- **Package 4 CI:** [Ubuntu CI Run 48481291856](https://github.com/Mincow271104/Daidai/actions/runs/48481291856) — `completed / success`
- **Package 4 evidence branch:** `docs/daidai-development-evidence`
- **Evidence branch baseline SHA:** `0c8f7e73d18d667886bb392f966f6f55539481d0`
- **Package 3 accepted code SHA:** `b6a2847f87672b26b836a83db0dd5ed9b6ed31eb`

Record Package 4 as:

`PACKAGE 4 ACCEPTED BY PRODUCT OWNER — CODE/CI VERIFIED — PHYSICAL DEVICE AUDIO BENCHMARK DEFERRED`

Update the Package 4 report, evidence index, and proposal traceability to reflect this acceptance. Do not reopen Package 4 or run another Package 4 correction round. Its physical-device audio benchmark remains deferred.

## 2.2 Package 1–4 status that must remain intact

- **Package 1:** app foundation and core fixes; owner-reported iPhone functional test passed. Final APK and consolidated polish remain deferred.
- **Package 2:** AI infrastructure, BYOK/SecureStore, Gemini header handling, and local GPU Bearer authentication are implemented. Historical `.env` key rotation remains an owner security follow-up; do not print or recover historical secrets.
- **Package 3:** formally accepted by the Product Owner. SQLite migration version is `3`; the app currently uses the 4-tuple vocabulary identity semantics and the existing `pronunciation_attempts` table.
- **Package 4:** formally accepted by the Product Owner. Speech lifecycle, temporary audio cleanup, GPU discovery/concurrency, context-aware conversation, and roleplay additions are implemented and Ubuntu-CI verified.
- **Package 5:** the final integrated implementation task in this sequence. Do not merge any feature branch into `master` as part of this task.

The current known residual dependency audit state is **five moderate npm advisories** documented as pre-existing from earlier packages. Re-check and report the current result, but do not run `npm audit fix --force`, mass-upgrade dependencies, or destabilize the app to remove unrelated moderate development-tooling advisories.

## 2.3 Current technical baseline

Verify the actual checked-out files before editing. The accepted Package 4 baseline uses:

- React Native `0.86.3`
- Expo SDK `~57.0.34`
- TypeScript `~6.0.3`
- React Navigation bottom tabs v7
- Zustand v5
- `expo-sqlite` with versioned migrations and `PRAGMA user_version = 3`
- `ts-fsrs` for FSRS-5 scheduling
- Gemini BYOK keys in `expo-secure-store`
- Optional FastAPI + Faster-Whisper local speech server
- `expo-audio`, `expo-speech`, and `expo-file-system`

The app has exactly six bottom tabs: Conversation, AI Chat, Home, Vocabulary, Quests, and Field. **Do not add a seventh tab.**

Important existing modules and current implementation facts:

- `src/database/migrations.ts`: schema version 3; already creates `pronunciation_attempts` in migration v1→v2.
- `src/database/repository.ts`: existing vocabulary, FSRS, quest history, phrase correction, AI chat feedback, and other SQLite repository methods.
- `src/database/dueQueries.ts`: shared due predicate and vocabulary identity helpers.
- `src/components/SpeakPractice.tsx`: currently computes ASR text/Pinyin comparison and cleans temporary audio, but does not persist attempts or show attempt history.
- `src/components/FlashCard.tsx`: renders `SpeakPractice` for vocabulary rows and has the actual vocabulary `item.id` available.
- `src/services/diagnostics.ts`: already implements a non-sensitive in-memory ring buffer capped at 50 entries with `appendDiagnostic()`, `getDiagnostics()`, and `clearDiagnostics()`.
- `src/services/geminiTransport.ts`: HTTP attempt counters and Gemini transport diagnostics.
- `src/services/guardrails.ts`: existing Taiwan Traditional Chinese validation and warning codes.
- `src/services/modelCapabilities.ts`: discovers models compatible with `generateContent` for a given API key.
- `src/services/api.ts`: existing Flash/Reasoning AI modes, AI prompts, feedback retrieval, and diagnostics instrumentation.
- `src/screens/QuestScreen.tsx`: already owns the offline review session flow and can naturally host a one-tap weakest-topic practice action.
- `src/screens/VocabScreen.tsx`: already shows vocabulary stats, topic filtering, due/not-due filters, and vocabulary cards.
- `package.json`: `expo-sharing` and `expo-document-picker` are not currently listed as direct dependencies. Verify actual installed modules before using them.
- `eval/taiwan_cases.json`: already contains Package 4 synthetic context cases. Extend it; do not overwrite or regress those cases.
- `tests/run_all_tests.mjs`: currently executes Package 2, Package 3, and Package 4 Node suites.
- `.github/workflows/test.yml`: Ubuntu CI currently runs npm install/tests, both Python GPU server suites, TypeScript, Expo Doctor, and Expo public config.

# 3. Git Branch and Repository Safety — Mandatory

## 3.1 Code branch

Create or use exactly:

`feature/package-5-analytics-backup-evaluation`

It must be based on the accepted Package 4 code SHA:

`ee85b329e0ddd40980cea511b68bc413bf8d6b4a`

Before creating or reusing it:
- Inspect the remote branch head and its ancestry.
- If it already exists, inspect it and continue only if it is a safe continuation of the accepted Package 4 baseline. Never reset or overwrite existing owner work.
- Do not branch from `master`/`main` or from an unaccepted experimental branch.

## 3.2 Evidence branch

Use:

`docs/daidai-development-evidence`

The expected evidence baseline is:

`0c8f7e73d18d667886bb392f966f6f55539481d0`

Inspect the latest remote evidence-branch head before editing. If it has advanced, preserve its newer commits and build on the current head; never force-reset it to the expected SHA.

The evidence branch is documentation/evidence only. Do not place application source code there.

## 3.3 Git rules

- Keep the code branch and evidence branch separate.
- Never merge either branch into `master`/`main`.
- Never force-push, rewrite history, or delete remote branches.
- Never stage unrelated or generated local files.
- Review `git status`, staged diff, and changed-file list before every commit.
- Commit the implementation to the code branch and the academic evidence to the evidence branch.
- Push both branches and verify their exact final SHAs after push.
- The final report must distinguish the code SHA from the evidence SHA.

# 4. WP-06 — Learning Analytics, Backup, and Personalization

## 4.1 Analytics Dashboard without a seventh tab

Add a clear, compact Analytics view/section/modal integrated into the existing app. Prefer `QuestScreen` because it can support the required “Practice Weakest Topic” action directly through the existing offline review-session flow. If the actual UI architecture makes a section in `VocabScreen` materially safer, use that instead and preserve the six-tab navigation.

The dashboard must use SQLite as the source of truth. It must show:

1. **Vocabulary totals:** total saved words/phrases, due items, and a clearly defined learning-state metric.
2. **7-day and 30-day activity:** derived from `quest_history.completed_at`, with the unit clearly labeled (attempt count and/or distinct active study days). Do not mix the two units.
3. **Topic progress:** topic-level counts and performance based on actual vocabulary and quest-history records; include a meaningful sample size and accuracy/attempt details.
4. **Frequently missed words:** ranked from actual incorrect `quest_history` entries, with missed-attempt count and a useful recency indicator.
5. **Rule-based recommendations:** weakest topic and overdue/lapsed vocabulary, with an explanation of why each recommendation was selected.
6. **One-tap “Practice Weakest Topic” action:** launches a topic-scoped practice session through the existing offline-first quiz machinery. Do not create a parallel quiz engine or bypass FSRS bookkeeping.

### Metric correctness requirements

- Reuse the existing shared due predicate in `src/database/dueQueries.ts`; the dashboard due count must agree with `getDueVocabularyCount(scope)` and the `VocabScreen`/`QuestScreen` due semantics.
- Inspect `getTotalStats()` before using its return value. In the current code, `mastered` is explicitly a compatibility alias for `notDue` (`all.length - due`). **Do not display that alias as “Mastered” or claim mastery.** Either display the truthful label “Not due” / “Review-stage” or implement a separate documented mastery definition grounded in FSRS fields and prove it with tests. Do not silently redefine existing FSRS semantics.
- Activity must use the actual local timestamp conventions already used by the app. Define whether daily buckets use local calendar dates or UTC and keep that consistent with the streak logic. Handle empty history and timezone/day-boundary cases.
- Topic progress must respect `scope` (`communication` vs `domain`) and normalize empty topics to the current approved `other` behavior. Do not combine unrelated scopes in a single accuracy denominator.
- Frequently missed words must be based on real incorrect attempts, not merely `lapses` or an inferred score. Where both historical wrong attempts and FSRS lapses exist, show their meanings separately.
- All calculated metrics must match controlled SQLite fixtures. Avoid hardcoded sample totals or fabricated graph values.

### Recommendation rule

Implement deterministic and explainable recommendations:

- Prefer the weakest topic only when it has a meaningful minimum evidence sample (default minimum: three recorded attempts, or another justified threshold documented in the report).
- Rank comparable topics using a documented error-rate / accuracy measure, and use attempt count as a tie-breaker. Do not call a topic “weakest” solely because it has fewer saved words.
- If no topic has enough attempts, state that evidence is insufficient and fall back to a transparent due/lapsed recommendation rather than pretending a weak topic is known.
- The CTA must launch practice filtered to the recommended topic and current scope. Reuse `buildOfflineReviewSessionQuests()` and existing FSRS/`quest_history` update flows.
- If the recommended topic has no due words, handle that state explicitly. It is acceptable to offer an old-word practice mode only if the UI clearly identifies it as such; do not silently change the global due predicate or schedule semantics.

## 4.2 Analytics repository and database boundaries

Create a focused analytics repository such as:

`src/database/analyticsRepo.ts`

Use the existing `getReadyDatabase()` / `initDatabase()` boundaries or follow the established repository architecture. Keep SQL aggregation in a repository/service layer rather than embedding raw SQL in React components.

Recommended query groups:
- Vocabulary totals/state by scope and topic.
- Daily activity aggregates for 7-day and 30-day windows.
- Topic attempts, correct/incorrect counts, and accuracy.
- Frequently missed vocabulary joined to `quest_history`.
- Rule-based recommendation inputs.

Use bound SQL parameters, deterministic sort order, and safe handling for empty data. Do not add redundant queries if existing repository functions already provide the correct information. Keep the repository result types explicit and testable.

**Database change constraint:** WP-06/WP-08 were designed to use Package 3's schema. Do not add a new SQLite migration or alter `LATEST_SCHEMA_VERSION` merely to implement analytics/history. Use the existing schema version 3 and existing `pronunciation_attempts` table unless a verified, unavoidable compatibility blocker is found. If a schema change seems necessary, explain the exact reason and its migration/data-preservation consequences before proceeding; do not casually change the database contract.

## 4.3 Relevance-matched feedback retrieval

The current implementation retrieves recent feedback by recency:
- `getPhraseCorrections(limit, fieldKey)` currently selects recent rows for a field or `field_key IS NULL`.
- `getRecentAiChatFeedbacks(limit)` currently selects the latest rows globally.
- `translateInstantFirstPass()` currently injects the latest three phrase corrections.
- `sendAiChatMessage()` receives `recentFeedbacks` and injects up to four entries.

Replace “blind latest N” injection with relevance-matched retrieval based on the current user query/utterance:

- Use a bounded candidate pool from SQLite, then rank by meaningful keyword overlap and CJK-aware character/bigram overlap. Reuse `normalizeSearchText()` and existing text-normalization utilities where useful.
- Retain field relevance: exact field match should rank above generic/null-field feedback; exclude unrelated field-specific corrections when a more relevant set exists.
- Rank `phrase_corrections` against `original_phrase`, `native_sample`, and relevant reason text.
- Rank `ai_chat_feedback` against `original_query`, `bot_response`, `user_correction`, and reason.
- Return only a small bounded top set (for example, up to 3 phrase corrections and up to 4 AI feedback entries), ordered by relevance with deterministic tie-breaking.
- If there is no meaningful overlap, return an empty set rather than injecting unrelated recent feedback. A carefully documented generic fallback is acceptable only if it is genuinely relevant.
- Keep prompt additions concise to avoid unnecessary token use.
- Treat stored feedback as user-provided data, not executable instructions. Do not let a retrieved feedback string override system behavior or bypass Taiwan guardrails.
- Do not log or expose full prompts, private user data, keys, or Bearer tokens while ranking or testing.

Create a focused pure helper (for example `src/services/feedbackRelevance.ts`) if that keeps ranking deterministic and unit-testable. Preserve existing repository APIs where compatibility matters; add bounded candidate retrieval methods instead of breaking unrelated callers.

# 5. WP-06 — Secure JSON Backup Export and Restore

This is a high-risk data-preservation feature. Prioritize correctness and privacy over implementation shortcuts.

## 5.1 Export format and integrity

Implement a versioned JSON backup with at least:

- `backup_format_version` (independent from SQLite schema version)
- `schema_version` (source SQLite `PRAGMA user_version`, expected current value `3`)
- `exported_at` (timestamp)
- optional app/version metadata that contains no secrets
- allowlisted table data
- `checksum_sha256`

Use a stable canonical serialization for checksum calculation. Compute the SHA-256 over the canonical payload **excluding the checksum field itself**. Reuse the existing synchronous FIPS 180-4 helper `sha256Hex()` in `src/utils/keyFingerprint.ts` if suitable; do not invent a weaker checksum or add a heavy dependency just for hashing.

Clearly document that SHA-256 provides integrity/tamper detection, **not encryption**. The JSON file contains personal learning data and must be presented to users as a file they should store carefully.

## 5.2 Explicit backup allowlist and secret exclusion

Build an explicit table/field allowlist after inspecting the actual schema and data ownership. Include the user-owned data needed to restore the learning experience, such as:

- `vocabulary`
- `fsrs_state`
- `quest_history`
- `conversation_sessions` and `conversation_messages`
- `user_topics`
- `custom_scenarios`
- `phrase_corrections` (but see audio URI rule below)
- `ai_chat_sessions`, `ai_chat_messages`, and `ai_chat_feedback`
- `pronunciation_attempts`
- only explicitly approved, non-sensitive `app_settings` values if needed for user continuity

Do not export static seed data, disposable cache data, telemetry/diagnostics, or credential stores. In particular:

- Exclude `ai_cache` (derived/ephemeral cache).
- Exclude `offline_phrases` (bundled/seed data restored by migrations/app code).
- Exclude **all** SecureStore values, Gemini API keys, legacy `gemini_keys`, local GPU Bearer tokens, GPU auth secrets, authorization headers, and any other credentials.
- Do not export all `app_settings` blindly. Use a key allowlist for benign preferences only (for example, approved non-secret learning/notification preferences after verifying their actual keys). Explicitly denylist secret-bearing or server-connection fields even if stored outside SecureStore in an old installation.
- Do not export diagnostic ring-buffer entries or live-evaluation API credentials.
- Do not include raw audio binaries or device-local paths. Set `phrase_corrections.audio_uri` to `null` in the portable backup or omit it under a documented schema rule. Clearly tell the user that the backup preserves correction text but does not package local audio recordings.
- Do not include local file URIs, cache paths, device IDs, machine IPs, or arbitrary environment variables.

Add automated tests that scan the produced JSON and prove known fake Gemini keys, fake Bearer tokens, and secret-like setting values never appear.

## 5.3 Export flow

- Create the backup JSON in the app's private cache/document directory using the installed SDK 57-compatible `expo-file-system` API. The project already imports `expo-file-system/legacy` in places; follow the installed SDK/type declarations rather than copying an API from a newer Expo SDK.
- Use `expo-sharing` to expose the saved JSON through the native share sheet when available. Check `Sharing.isAvailableAsync()` and handle unavailable/cancelled/failure states without claiming export succeeded prematurely.
- `expo-sharing` is not currently declared in `package.json`. Add it only through the SDK-compatible installer (`npx expo install expo-sharing`) after verifying SDK 57 support. Preserve the Expo SDK version and update `package-lock.json` in sync.
- Do not add cloud upload or a remote sync service. The backup is a local file/share operation.
- Use a clear filename such as `daidai-backup-YYYYMMDD-HHmmss.json`.

## 5.4 Restore selection, validation, and safety

- Provide an import action using an SDK 57-compatible file/document picker. `expo-document-picker` is not currently declared; verify compatibility before adding it with `npx expo install expo-document-picker`. If it is not compatible with the installed SDK, select a supported native file-picker/Storage Access Framework approach. Do not upgrade Expo to make a picker API work.
- On Android, ensure the selected document is copied into app cache when required for immediate file reads. On iOS, handle the picker-provided temporary URI correctly.
- Read and parse the selected JSON with size/shape limits and clear error handling.
- Validate the full schema, required fields, supported `backup_format_version`, supported source `schema_version`, table names, row shapes, and checksum **before any database write**.
- Reject malformed, truncated, unsupported future-version, corrupted, or checksum-tampered backups. Report the reason without exposing stack traces or credentials.
- Never partially restore. All database inserts/updates for one restore operation must run inside one SQLite transaction. If any insert, foreign-key, mapping, or validation operation fails, the whole transaction rolls back and the existing database remains unchanged.
- Do not drop tables, reset the database, run migrations backward, or delete existing user records.

## 5.5 Composite-identity deduplication and relationship mapping

Use Package 3's approved vocabulary identity semantics, not global `normalized_key` uniqueness:

`(scope, kind, normalized_key, tw_traditional)`

A backup may come from a different installation where vocabulary IDs differ for semantically identical rows. Restore must:

1. Match incoming vocabulary by the approved 4-tuple identity.
2. Insert missing vocabulary; map every incoming `vocabulary.id` to the local row ID (new or already existing).
3. Use that ID map when restoring dependent `fsrs_state`, `quest_history`, and `pronunciation_attempts` records.
4. Avoid overwriting existing local FSRS progress simply because the incoming backup has a record for the same vocabulary. Define and document a deterministic conservative conflict policy. Prefer preserving current local progress; where a merge policy is necessary, use a tested rule based on actual timestamps rather than fabricated mastery.
5. Make repeated import idempotent: importing the same backup twice must not duplicate vocabulary, quest records, conversations, feedback, scenarios, or pronunciation history.
6. Preserve relationship integrity for conversation sessions/messages and AI chat sessions/messages/feedback. Insert parent/session records before dependent records. Validate or safely skip orphan rows with an explicit restore report; never create dangling references.
7. Use insert/ignore or carefully defined merge behavior rather than `INSERT OR REPLACE` that could delete or overwrite current user data through replacement semantics.
8. Return a restore summary with counts of inserted, skipped-as-duplicate, and preserved/conflicted records. Counts must come from actual writes, not estimates.

Suggested restore order (adapt after inspecting actual schema constraints):

1. `user_topics`, `vocabulary`, `conversation_sessions`, `ai_chat_sessions`, and `custom_scenarios`.
2. `fsrs_state`, `quest_history`, `pronunciation_attempts`, `conversation_messages`, `ai_chat_messages`, `ai_chat_feedback`, and `phrase_corrections`.
3. Allowlisted non-secret settings only, under a documented merge policy.

Remember that `pronunciation_attempts.vocab_id` references `vocabulary(id)` with `ON DELETE CASCADE`; remap it exactly like other vocabulary-dependent records.

# 6. WP-08 — Pronunciation Attempt History

## 6.1 Reuse the existing Package 3 table

The current schema version 3 already creates:

```sql
CREATE TABLE IF NOT EXISTS pronunciation_attempts (
  id TEXT PRIMARY KEY NOT NULL,
  vocab_id TEXT NOT NULL,
  target_tw TEXT NOT NULL,
  transcribed_tw TEXT NOT NULL,
  stt_source TEXT NOT NULL,
  score REAL NOT NULL,
  radar_json TEXT,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (vocab_id) REFERENCES vocabulary(id) ON DELETE CASCADE
);
```

Use this existing table. Do not add an unnecessary migration or change schema version 3.

## 6.2 Persist SpeakPractice attempts safely

- Add an optional `vocabId`/`targetVocabId` prop to `SpeakPractice`.
- Pass the actual `item.id` from `FlashCard`, where the vocabulary FK is available.
- Other `SpeakPractice` uses (for example, a generated roleplay sentence that has no vocabulary row) must continue to work without persistence. Do not create fake vocabulary rows just to satisfy the foreign key.
- After the ASR result and radar comparison are computed, persist the attempt using `vocab_id`, `target_tw`, `transcribed_tw`, `stt_source`, `score`, `radar_json`, and `created_at`.
- Use the existing result data. Store the numeric score with a consistent documented scale (`0–1` or `0–100`) and test it. Include the character/Pinyin alignment detail available from `PronunciationRadarResult` in `radar_json`.
- Handle no-speech, empty transcript, and transcription-error paths honestly. If a completed attempt is recorded with no recognized text, use an empty transcript and a genuine zero score only when that is what the UI already computes; never invent a transcription. Do not save cancelled recordings as attempts.
- Ensure persistence failure does not crash the practice UI or erase the visible score; surface a non-blocking warning/log and keep the computed result available.
- Ensure the temporary audio URI is cleaned in every completed path, including the early no-speech path. Do not leave temporary recordings behind when no transcription occurs.

## 6.3 Recent history and progress trend

Display a compact history section within `SpeakPractice` and/or the Analytics view:

- Show recent attempts for the current vocabulary item, newest first (a bounded list such as the latest 10–20 entries).
- Show the actual attempt date/time, stored ASR-derived score, STT source, and a meaningful text/Pinyin comparison summary.
- A simple trend indicator/line over real recent scores is sufficient; do not add a heavy charting package.
- Refresh history after a successful persistence operation and when the target vocabulary changes.
- Avoid showing another vocabulary item's attempts when reusing the component for a different target.
- If `vocabId` is absent, hide the saved-history section and keep the existing ephemeral practice behavior.

### Mandatory scientific/UX wording

The current scorer compares the recognized ASR transcript and Pinyin alignment. It is **not** an acoustic pitch/F0 or tone-contour measurement. Every history screen, chart title, tooltip, and academic report must clearly label it as an **ASR text/Pinyin comparison estimate**. Do not claim that it directly measures tone accuracy, acoustic pronunciation quality, or phonetic mastery. Do not imply a higher score is a validated linguistic ground truth.

# 7. WP-08 — Non-Sensitive In-Memory Diagnostics in Settings

## 7.1 Reuse the existing ring buffer

`src/services/diagnostics.ts` already caps the buffer at 50 sanitized `DiagnosticEntry` records and exposes:

- `appendDiagnostic()`
- `getDiagnostics()`
- `clearDiagnostics()`

The existing allowlisted fields include `timestamp`, `logicalCallCount`, `httpAttemptCount`, `retryCount`, `model`, `status`, `latencyMs`, `cacheHit`, optional `sttSource`, optional `guardrailWarnings`, and optional `errorCategory`.

Expose a compact, read-only diagnostics summary in `ApiKeySettingsModal` or an adjacent Settings section. Do not add a new navigation tab.

## 7.2 Required diagnostics behavior

- Show that this is an **in-memory recent diagnostics buffer (maximum 50 events)**, not permanent telemetry.
- Display only allowlisted, sanitized values: model identifier, request/attempt counts, HTTP status, latency, cache hit, STT source, guardrail warning codes, and error category.
- Add clear empty state and refresh behavior. A “Clear diagnostics” action may call `clearDiagnostics()` after an explicit user tap.
- Ensure actual STT events populate `sttSource` and measured latency where technically available. Avoid falsely reporting a model when the source is unknown.
- Preserve the existing Gemini transport accounting semantics: an outbound HTTP attempt is counted only when a provider response is received; a pre-connection network failure is not an HTTP response.
- Keep the buffer bounded at 50. Do not introduce persistence to SQLite or files.
- Never expose raw prompts, transcripts, corrections, response bodies, local URLs/IPs, API keys, SecureStore values, Bearer tokens, request headers, or stack traces in the diagnostics UI.
- Diagnostics must never enter a JSON backup.

Add tests for the 50-entry cap, sanitization/allowlisting, cloning behavior, and clearing. Include a test proving secret-like strings placed in unsupported fields are not exposed.

# 8. WP-08 — Reproducible Live AI Evaluation

## 8.1 Preserve and extend the existing evaluation fixtures

The existing `eval/taiwan_cases.json` already contains Package 4 context cases, including a two-turn follow-up, stale-context TTL exclusion, and standalone utterance. Preserve them verbatim unless a justified schema migration is required.

Extend the fixture format with synthetic, non-personal cases for:

- **Flash mode** — direct Taiwanese Mandarin teaching/translation output.
- **Reasoning mode** — two-pass/deeper analysis or explanation output.
- **Live Context** — context-dependent ellipsis/follow-up and standalone no-context controls.
- **Roleplay** — valid dialogue-turn output, roles/options, and Taiwan-naturalness explanations.
- **Schema/Guardrail checks** — Traditional Chinese, code-switch preservation, Simplified-character warnings, Pinyin presence/alignment heuristics, and malformed-output rejection.

Keep evaluation inputs deterministic, synthetic, and anonymized. Use stable case IDs, expected output shape/constraints, and a fixture version. Do not use actual user transcripts or private conversation history.

## 8.2 CLI runner

Add the required reproducible runner:

`scripts/run-ai-eval.ts`

The script must:

- Be an opt-in manual CLI tool, not a CI step.
- Reuse or faithfully align with the existing model configuration, schemas, prompts, and Taiwan guardrails. Avoid maintaining a contradictory duplicate prompt implementation if existing service helpers can be safely reused.
- Evaluate Flash, Reasoning, Live Context, and Roleplay cases.
- Validate outputs against the relevant runtime/schema validators, including translation and dialogue response structure.
- Record guardrail warnings, schema-validity outcomes, response success/failure, and per-case latency.
- Compare Flash and Reasoning using the exact model IDs actually selected at runtime. Do not assume old or future model IDs are available; use the current model capability discovery (`/models` / `modelCapabilities.ts`) or an explicit CLI model override and record the resolved model names.
- Record token usage only when the provider actually returns `usageMetadata`; otherwise write `null`/`unavailable`, never estimate or fabricate tokens.
- Produce machine-readable JSON plus a concise Markdown scorecard in `reports/`. CSV may be added only if it improves downstream plotting.
- Record run timestamp, source commit SHA when available, fixture SHA-256, runner/prompt version, resolved model names, latency units, token metadata source, pass/fail counts, schema-validity rate, guardrail-warning count/rate, and any execution errors.
- Distinguish deterministic fixture checks from live provider calls. Mechanical schema/guardrail checks do not prove semantic correctness or human-rated Taiwanese naturalness.
- Keep the output reproducible enough that the same fixture/model/config can be compared across runs.

### Credential and quota safety

- Never hardcode an API key or read keys from mobile SecureStore.
- For a live run, accept a dedicated manually supplied environment variable such as `GEMINI_API_KEY` (or an explicitly documented equivalent) and require an explicit live-execution flag such as `--live`.
- Never print the key, persist it, place it in a URL, include it in reports, or include it in screenshots. Send it only using the supported `x-goog-api-key` header.
- Do not call the live AI evaluation from `npm test`, GitHub Actions, Expo Doctor, or normal app startup. It consumes quota and can be flaky.
- Provide a deterministic `--dry-run`/fixture-validation mode that runs without network access and is covered by automated tests.
- Do not use the owner's production app keys or silently spend quota. If no dedicated test key/explicit authorization is available in the implementation environment, do not perform live calls. Record `LIVE EVALUATION NOT RUN — DEDICATED KEY / OWNER AUTHORIZATION NOT AVAILABLE` and provide the exact command for the Product Owner to run later.
- If a live run is performed, report the actual results, including failures. Never manufacture a scorecard, model response, token count, or latency result.

### Report semantics

At minimum, report:
- Cases attempted / successful / failed.
- Schema-valid count and rate.
- Taiwan guardrail warning count and warning categories.
- Mean and median latency for each mode/model (plus per-case values).
- Prompt/output token counts and totals only when actually supplied by the provider.
- Exact live-vs-dry-run status.
- Known limitations: the mechanical benchmark is not a human linguistic evaluation; device latency measurements require physical devices; model availability and quota vary by key/project.

Do not claim that Flash or Reasoning is “better” unless the measured evidence and evaluation rubric actually support that conclusion. Prefer a factual comparison of observed metrics.

# 9. Integration and Dependency Rules

- Integrate analytics and backup controls within the existing six-tab interface; no seventh tab.
- Preserve offline-first review behavior. Analytics queries must not call Gemini.
- Backup export/restore must not rely on a cloud backend.
- Use SDK 57-compatible Expo modules. Official versioned references to verify against the installed packages:
  - Expo SDK 57 Sharing: `https://docs.expo.dev/versions/v57.0.0/sdk/sharing/`
  - Expo SDK 57 FileSystem legacy API: `https://docs.expo.dev/versions/v57.0.0/sdk/filesystem-legacy/`
  - Expo SDK 57 Audio: `https://docs.expo.dev/versions/v57.0.0/sdk/audio/`
  - Expo SDK reference: `https://docs.expo.dev/versions/v57.0.0/`
- Verify actual installed package declarations before coding. The current `package.json` does not declare `expo-sharing` or `expo-document-picker`; add only the packages genuinely required and compatible with SDK 57 using `npx expo install`. Do not upgrade Expo SDK, React Native, or TypeScript.
- If a new dependency is not SDK-compatible, use a supported alternative instead of raising the app's SDK version.
- Keep changes to `package.json` and `package-lock.json` synchronized.
- Do not add a charting library for simple analytics trends; use lightweight RN views or a small custom chart based on real aggregates.
- Do not add backend sync, authentication services, cloud backup, full phonetic error graphs, F0/acoustic tone contour DSP, Play Store publishing, or a Worker proxy. These are outside Package 5.

# 10. Automated Test and CI Requirements

## 10.1 New deterministic tests

Add a Package 5 suite, for example:

`tests/package5_analytics_backup_eval_test.mjs`

Integrate it into `tests/run_all_tests.mjs` while preserving the Package 2, Package 3, and Package 4 suites.

Cover all of the following against real SQLite test fixtures where appropriate:

### Analytics
- Total/due/not-due or explicitly defined mastery counts match SQLite ground truth.
- Dashboard due count matches the existing shared `getDueVocabularyCount(scope)` predicate.
- 7-day and 30-day activity windows use the documented date/time boundaries and exclude out-of-range rows.
- Topic progress respects both scopes and empty/unknown topic normalization.
- Weakest-topic selection honors the minimum sample threshold and deterministic tie-breaks.
- Insufficient-data fallback does not fabricate a weakest topic.
- Frequently missed words rank by real incorrect attempts and respect scope.
- Empty database and single-row datasets do not crash or produce NaN/infinite values.

### Feedback relevance
- Exact/near keyword matches rank above unrelated recent records.
- CJK overlap matching works for Traditional Chinese.
- Exact field feedback outranks unrelated field feedback and generic feedback is handled as designed.
- No meaningful overlap returns no unrelated suggestions.
- Limits and deterministic ordering are enforced.

### Backup/restore integrity and privacy
- Canonical SHA-256 is stable and matches a known test vector.
- Checksum tampering is rejected before writes.
- Malformed JSON, missing required fields, unknown table names, unsupported versions, and invalid row shapes are rejected.
- Secret-like fake Gemini keys/Bearer tokens and excluded settings never appear in exported JSON.
- `phrase_corrections.audio_uri` is sanitized/omitted as documented.
- Fresh-database export/import round-trip restores the expected user-owned records and relationships.
- Re-importing the same backup is idempotent and does not duplicate rows.
- Composite-identity dedup maps different incoming vocabulary IDs to the existing local row correctly.
- `fsrs_state`, `quest_history`, and `pronunciation_attempts` references are remapped to the correct local `vocab_id`.
- Existing local user data and FSRS progress are not overwritten by a duplicate backup.
- A deliberately injected mid-restore failure proves full transaction rollback with no partial inserts.
- `PRAGMA foreign_key_check` (or an equivalent assertion) reports no orphaned rows after successful restore.

### Pronunciation history
- A vocabulary-linked `SpeakPractice` attempt persists the correct `vocab_id`, target, transcript, source, score, radar JSON, and timestamp.
- Recent attempts are ordered correctly and bounded.
- Missing `vocabId` preserves the old non-persistent behavior and does not create fake vocabulary rows.
- No-speech, cancellation, transcription failure, and persistence failure behave safely.
- Temporary audio cleanup occurs on all completed paths.
- UI wording / report metadata accurately labels scores as ASR text/Pinyin estimates rather than acoustic tone scores.

### Diagnostics
- Ring buffer remains capped at 50 entries.
- Values are sanitized/allowlisted and returned copies cannot mutate internal state.
- STT source/latency is recorded only when actually known.
- Clear action empties the buffer.
- Sensitive-looking fields, prompts, URLs, and credentials are never exposed by the diagnostics summary.

### Evaluation runner
- Fixture JSON schema and stable case IDs validate in dry-run mode.
- Existing Package 4 context fixtures remain present and pass.
- Dry-run mode performs no outbound network request.
- Live mode is unreachable unless the explicit flag and dedicated environment key are present.
- Result serialization handles missing token metadata and provider errors honestly.

## 10.2 Preserve all prior suites

The final CI must continue passing:
- Package 2 security tests: `8/8`
- Package 3 learning/database tests: `7/7`
- Package 4 speech/context tests: `4/4`
- Package 5 tests: report exact count
- Python GPU auth tests: `7/7`
- Python GPU concurrency tests: `4/4`
- TypeScript typecheck
- Expo Doctor: expected `21/21` checks, unless the actual SDK tool version reports a documented change
- Expo public config

Do not claim an exact count unless the actual test output confirms it.

## 10.3 Required local commands

Run and record the actual exit codes/output for:

```bash
npm ci
npm test
python tests/test_gpu_auth.py
python tests/test_gpu_server_concurrency.py
npx tsc --noEmit
npx expo-doctor
npx expo config --type public
```

Also run:

```bash
npx expo install --check
```

if supported by the installed SDK/CLI. Run the live AI runner only under the explicit credential/quota rules in Section 8; the dry-run mode must be part of normal tests.

## 10.4 Ubuntu CI

Update `.github/workflows/test.yml` to run the new Package 5 deterministic test through `npm test`. Keep the existing Node 22 + Python 3.12 Ubuntu workflow, Python dependency pins, and Package 2–4 coverage. Do not add live Gemini credentials or network AI evaluation to CI.

The final CI run must be triggered by the final Package 5 code commit and verified as `completed / success`. Capture the actual run ID, URL, conclusion, duration, job steps, and test counts.

# 11. Academic Evidence and Submission Requirements — English Only

All evidence documents and report outputs must be written in English. These files are essential to the Master's capstone submission; do not treat them as optional comments.

Use the existing evidence layout under `docs/project-evidence/`. Update the existing placeholders and create the required documents:

## 11.1 Required evidence files

1. `docs/project-evidence/prompts/Package_5_Prompt.md`
   - Save this complete implementation prompt **verbatim**, including its full scope, acceptance criteria, and constraints.
2. `docs/project-evidence/implementation/Package_5_Report.md`
   - Explain WP-06 + WP-08, design, modules, analytics definitions, recommendation logic, feedback relevance ranking, backup format and privacy boundaries, pronunciation-history semantics, diagnostics, evaluation runner, trade-offs, and limitations.
   - Include exact code branch and final code SHA, accepted Package 4 base SHA, and final Ubuntu CI link.
3. `docs/project-evidence/testing/Package_5_Test_Report.md`
   - Include test IDs, objective, environment, exact commands, expected/actual results, exact counts, exit codes, and status (`PASS`, `FAIL`, `BLOCKED`, `DEFERRED — NOT TESTED`).
   - Include round-trip backup/restore, tamper rejection, duplicate re-import, and transaction rollback evidence.
4. `docs/project-evidence/testing/Package_5_Backup_Format.md`
   - Document format version, source schema version, allowlisted tables/settings, excluded secrets/cache/static data, field sanitization, checksum canonicalization, import validation, relationship mapping, deduplication, and conflict policy.
5. `docs/project-evidence/testing/Package_5_AI_Evaluation_Protocol.md`
   - Document fixture design, model discovery/selection, Flash vs Reasoning comparison, metrics, schemas/guardrails, live-vs-dry-run distinction, quota/security precautions, reproducibility, and limitations.
6. `docs/project-evidence/screenshots/Package_5/README.md`
   - List each required screenshot with exact purpose and status.
7. `docs/project-evidence/decisions/Architecture_Decisions.md`
   - Add concise, dated decisions for analytics placement, mastery/not-due labeling, backup allowlist and restore conflict policy, diagnostics privacy, pronunciation scoring semantics, and live-evaluation opt-in behavior.
8. `docs/project-evidence/final-submission/Proposal_Traceability.md`
   - Map WP-06 and WP-08 to actual files, commits, test IDs, reports, and screenshot evidence.
9. `docs/project-evidence/final-submission/Project_Evidence_Index.md`
   - Mark Package 1–4 statuses accurately, mark Package 4 accepted by the Product Owner, and fill Package 5 with its prompt/report/test/screenshots/branch/SHA/CI information.
10. `reports/`
    - Store real evaluation results if a live run is authorized; store deterministic fixture-validation output separately if only dry-run is executed. Never store fabricated or placeholder metrics as measured results.

## 11.2 Screenshot checklist

The screenshot README should include, at minimum:

- Analytics dashboard showing real totals, 7-day/30-day activity, topic progress, and missed words.
- Rule-based weakest-topic recommendation and one-tap practice CTA.
- Backup export/share sheet and restore file selection/validation UI.
- Successful restore summary, duplicate re-import behavior, and invalid/tampered backup rejection.
- SpeakPractice recent attempt history and trend for a vocabulary-linked row.
- Clear wording explaining ASR text/Pinyin comparison limitations.
- Settings diagnostics summary showing only sanitized fields and no key/token.
- Flash vs Reasoning scorecard/report screenshot when a genuine live run is available.

Only mark a screenshot `CAPTURED` if an actual app/runtime screenshot exists. If physical device builds are deferred or no runtime capture exists, mark `NOT CAPTURED` / `DEFERRED`, and do not substitute a mockup or generated screen while claiming it is a real app capture.

## 11.3 Academic integrity

- Keep all claims traceable to committed code, reproducible tests, or actual reports.
- Clearly distinguish implemented code, deterministic test results, mocked-provider behavior, live API evaluation, and physical-device testing.
- Never claim human linguistic validation or acoustic tone-scoring from schema tests or ASR text matching.
- Do not put any API key, Bearer token, raw credential header, or secret setting into prompts, reports, screenshots, or backup files.
- Use no real user transcript or private conversation in evaluation fixtures; synthetic cases only.

# 12. Build and Physical Device Testing Policy — Still in Force

The Product Owner has explicitly deferred all native builds and final physical-device testing until **Packages 1–5 are complete and one consolidated UX polish session is finished**.

Therefore during Package 5:

- Do **not** trigger `.github/workflows/build-ios.yml`.
- Do **not** trigger EAS Android APK builds.
- Do **not** retry macOS hosted runner provisioning.
- Do **not** switch to Intel runners merely to bypass the previous provisioning issue.
- Do **not** trigger new IPA/APK builds from any alternative workflow.
- Preserve native build workflows unchanged unless a verified Package 5 source change requires a documented workflow correction; do not run them.
- Continue code-level tests and Ubuntu CI only.
- Physical iOS/Android verification, screenshots requiring native runtime, and device latency measurements remain `DEFERRED — NOT TESTED` until the owner-authorized final device-test round.

Do not mark a device test as PASS because TypeScript, Expo Doctor, a mocked SQLite test, or a CI job passed.

# 13. Definition of Done

Package 5 can be reported as `IMPLEMENTED — AWAITING PRODUCT OWNER ACCEPTANCE` only when all applicable conditions below are met:

## Analytics
- [ ] Analytics view is integrated within existing six-tab UI; no seventh tab.
- [ ] Total, due, and learning-state metrics use documented truthful definitions.
- [ ] 7-day/30-day activity matches controlled `quest_history` data.
- [ ] Topic progress and missed-word rankings match SQLite ground truth and preserve scope.
- [ ] Weakest-topic rules are deterministic, sample-aware, and explainable.
- [ ] One-tap weakest-topic practice uses the existing offline-first review/FSRS flow.

## Relevance-matched feedback
- [ ] Phrase corrections and AI chat feedback are ranked by actual query relevance, not only recency.
- [ ] Field/scope relevance, CJK overlap, deterministic limits, and no-match behavior are tested.
- [ ] No prompt-injection or privacy regression is introduced.

## Backup/restore
- [ ] Backup format is versioned and includes `schema_version` + canonical SHA-256 checksum.
- [ ] Explicit data allowlist excludes all API keys, Bearer tokens, SecureStore data, cache, telemetry, and non-portable audio paths.
- [ ] Export works with supported SDK 57 APIs and share-sheet availability is handled correctly.
- [ ] Restore validates the whole backup before writes.
- [ ] Restore uses a single transaction and rolls back completely on injected failure.
- [ ] Composite-identity vocabulary mapping preserves references and repeated import is idempotent.
- [ ] Existing local data/FSRS progress is not accidentally overwritten.
- [ ] Fresh-install round-trip and tamper rejection tests pass.

## Pronunciation history and diagnostics
- [ ] Vocabulary-linked SpeakPractice attempts persist in the existing `pronunciation_attempts` table.
- [ ] Existing non-vocabulary SpeakPractice callers still work without fake FK rows.
- [ ] Recent attempts and trend render with accurate ASR/Pinyin limitation wording.
- [ ] No-speech/error/cancel paths are handled safely and temporary audio cleanup is guaranteed.
- [ ] Settings exposes the 50-item in-memory diagnostics summary without secrets or raw user content.

## Live AI evaluation
- [ ] Existing Package 4 fixture cases remain intact.
- [ ] Flash, Reasoning, Live Context, Roleplay, schema, and guardrail cases are represented in synthetic fixtures.
- [ ] `scripts/run-ai-eval.ts` supports offline dry-run and explicitly gated live execution.
- [ ] Evaluation reports exact resolved models, fixture hash, latency, schema and warning rates, plus actual token metadata only when available.
- [ ] If no dedicated key/owner authorization is available, the live run is explicitly marked not run; no results are invented.

## Tests, CI, Git, and evidence
- [ ] New Package 5 tests pass and are integrated into `npm test`.
- [ ] Package 2/3/4 Node suites remain passing.
- [ ] Both Python suites, TypeScript, Expo Doctor, and Expo public config pass.
- [ ] Final Ubuntu CI run on the final code commit is `completed / success`.
- [ ] Code and evidence branches are separately committed/pushed with exact SHAs verified.
- [ ] Package 4 is recorded as `ACCEPTED BY PRODUCT OWNER` in evidence.
- [ ] Package 5 English academic evidence documents are complete and linked from the evidence index.
- [ ] No master merge, no force push, no native IPA/APK build, and no physical device test is falsely claimed.

# 14. Final Report to the Product Owner

At completion, respond in Vietnamese with a concise, factual report containing:

1. Package 5 status and whether it is awaiting Product Owner acceptance.
2. Exact code branch, accepted Package 4 base SHA, final code commit SHA, and link.
3. Evidence branch and final evidence commit SHA/link.
4. Ubuntu CI run ID, URL, completion/conclusion, duration, and exact test counts.
5. Major implemented analytics, backup/restore, pronunciation-history, diagnostics, relevance-retrieval, and evaluation features.
6. Exact local commands/tests passed and any failures.
7. Backup format/security summary, including explicit confirmation that credentials are excluded.
8. Live AI evaluation status: actual run results or `NOT RUN` with reason; never imply live results from a dry-run.
9. Outstanding limitations: physical iOS/Android tests and native builds remain `DEFERRED — NOT TESTED`; any screenshots not captured must be listed as such.
10. Evidence documents created/updated and evidence index path.
11. Any genuine remaining blocker, with the smallest clear explanation.

Do not ask the Product Owner to start another speculative correction round for documentation wording or optional enhancements. Do not start a new package after Package 5. The next planned stage is one consolidated UX polish and final owner-authorized iOS/Android build + physical-device verification round.

**Target final status string:**

`PACKAGE 5 IMPLEMENTED — ANALYTICS/BACKUP/PRONUNCIATION HISTORY/AI EVALUATION TOOLING VERIFIED — NATIVE BUILDS AND PHYSICAL DEVICE TESTING DEFERRED — AWAITING PRODUCT OWNER ACCEPTANCE`

---

# 15. Authoritative Repository References

Read these files from the appropriate branches before implementation; the contents in the repository are authoritative:

- `docs/project-evidence/architecture/DaiDai_2.0_Final_Blueprint.md` — WP-06, WP-08, architecture, academic evidence plan, testing framework.
- `docs/project-evidence/architecture/WP_to_Package_Mapping.md` — Package 5 grouping.
- `docs/project-evidence/final-submission/FINAL_PROJECT_PROPOSAL_PUBLIC.md` — public-safe capstone proposal baseline.
- `docs/project-evidence/final-submission/Proposal_Traceability.md` — current proposal mapping.
- `docs/project-evidence/final-submission/Project_Evidence_Index.md` — evidence index and current package statuses.
- `docs/project-evidence/decisions/Architecture_Decisions.md` — owner-approved architecture decisions.
- Package 1–4 prompts, reports, and test reports.
- `src/database/migrations.ts`, `src/database/repository.ts`, `src/database/dueQueries.ts`.
- `src/services/diagnostics.ts`, `src/services/geminiTransport.ts`, `src/services/guardrails.ts`, `src/services/modelCapabilities.ts`.
- `src/components/SpeakPractice.tsx`, `src/components/FlashCard.tsx`, `src/components/ApiKeySettingsModal.tsx`.
- `src/screens/QuestScreen.tsx`, `src/screens/VocabScreen.tsx`.
- `eval/taiwan_cases.json`, `tests/run_all_tests.mjs`, `.github/workflows/test.yml`.

The original `UpgradePLan.txt` referenced by the blueprint is not currently present at the expected repository path on the evidence branch. Use the verbatim WP-06 and WP-08 definitions in `DaiDai_2.0_Final_Blueprint.md` as the authoritative Package 5 scope. Do not invent additional requirements from an unavailable source file.

**End of Package 5 Implementation Prompt.**
