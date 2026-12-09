# DaiDai 2.0 — Package 3: Database, Automated Testing & Offline-First Learning Engine

You are Gemini Hydrogen 4, acting as the implementation engineer for DaiDai 2.0.

The Product Owner has authorized Package 3 implementation under the existing five-package development plan. Complete the entire Package 3 scope below as one coordinated implementation. Do not split it into unrelated mini-projects or expand beyond the approved scope.

The Product Owner communicates in Vietnamese. Keep implementation reports and academic documentation in English.

---

## 1. Project Context, Branches & Change Control

### Repository

`https://github.com/Mincow271104/Daidai`

### Current code baseline

- Package 2 branch: `feature/package-2-ai-security`
- Package 2 latest code commit: `b9a9b331e27a8d05bb35de19ca3f6b2a550a9c69`
- Package 2 independent security corrections included:
  - SHA-256 API-key fingerprints for quota-ledger persistence.
  - Fingerprint-only persisted quota ledger.
  - Legacy quota ledger migration/scrubbing.
  - Fail-safe GPU Bearer token persistence.
  - Committed Node and Python security tests.

### Current evidence baseline

- Evidence branch: `docs/daidai-development-evidence`
- Latest known evidence commit: `c00e7b5721a0e0c16bc6fb13d497903694ff723c`

### Required new branches

Create:

- Code branch: `feature/package-3-database-learning`, based on the exact Package 2 code commit above.
- Evidence branch: continue updating `docs/daidai-development-evidence` separately.

Before making changes, verify that the remote branch heads match the expected SHAs. If they do not, inspect and reconcile the newer work safely. Never overwrite newer commits.

### Strict change-control rules

- Do not modify `master` or `main`.
- Do not merge any package branch into `master`.
- Never force-push or rewrite existing history.
- Do not overwrite unrelated changes or untracked files.
- Do not stage unrelated files.
- Preserve existing app architecture and public interfaces wherever practical.
- Do not redesign the entire application.
- Keep the existing six-tab navigation structure.
- Do not start Package 4 or Package 5.
- Stop after Package 3 and report for independent review.

---

## 2. Important Owner Decisions: Build & Device Testing Are Deferred

The owner has explicitly approved a revised build schedule.

### GitHub macOS runner incident

The Package 2 iOS build attempt:

- Run: `48338194124`
- URL: `https://github.com/Mincow271104/Daidai/actions/runs/48338194124`
- Target: `macos-26` (ARM64)
- Result: Hosted runner acquisition failure.

GitHub job annotations reported:

- `The job was not acquired by Runner of type hosted even after multiple attempts`
- `Internal server error`
- `Due to capacity constraints, jobs targeting macOS arm64 runners may experience longer queue times.`

The job did not reach the actual iOS compilation steps. This is an infrastructure failure, not evidence of an application build failure.

### Owner-approved build policy

Until Packages 1–5 are completed:

- Do not trigger `build-ios.yml`.
- Do not dispatch EAS Android APK builds.
- Do not repeatedly retry macOS runner provisioning.
- Do not change `macos-26` to Intel merely to work around a temporary capacity issue.
- Keep the existing iOS workflow available and preserve its configuration.
- Do not introduce unnecessary build changes.

Final IPA and APK builds will happen together after Packages 1–5 and one consolidated UX polish session.

Physical iPhone and Android regression testing will also happen in one final coordinated round.

### What must still be tested now

Continue all code-level verification:

- TypeScript compilation.
- Expo Doctor and Expo config.
- Unit tests.
- Database migration/integration tests.
- FSRS and learning-engine tests.
- AI validation and guardrail tests.
- Security regression tests relevant to modified code.
- Git diff and secret scans.

Do not mark physical-device testing as PASS without actual owner testing.

Record this build-policy decision in the architecture decision log, Package 2 evidence, Package 3 documentation, traceability matrix, and evidence index.

---

## 3. Package 3 Mission and Scope

Package 3 combines:

- WP-03: Database Migration, Automated Testing, and AI Validation.
- WP-05: Offline-First Quiz Engine and FSRS Improvement.

The implementation must preserve the existing DaiDai 2.0 product concept and existing user data.

Before coding, audit the Package 2 implementation and existing database/repository/screen logic. Identify which parts are already implemented and which remain incomplete. Extend existing working functionality instead of duplicating or replacing it.

### Phase A — Versioned SQLite Migration Architecture

**Critical priority: database integrity and backward compatibility.**

Current relevant files:

- `src/database/schema.ts`
- `src/database/repository.ts`
- `src/types/`
- `src/constants/offlinePhrases.ts`

The current database contains 14 established tables:

1. `vocabulary`
2. `fsrs_state`
3. `quest_history`
4. `conversation_messages`
5. `conversation_sessions`
6. `app_settings`
7. `ai_cache`
8. `phrase_corrections`
9. `custom_scenarios`
10. `offline_phrases`
11. `user_topics`
12. `ai_chat_sessions`
13. `ai_chat_messages`
14. `ai_chat_feedback`

Preserve all existing rows and existing table relationships.

Implement a versioned migration system based on SQLite `PRAGMA user_version`.

Create a clean migration module, such as `src/database/migrations.ts`, while keeping existing import paths and database initialization interfaces compatible.

#### Migration v0 → v1: Legacy database baseline

Support existing and partially migrated databases whose `user_version` has not been initialized.

- Inspect existing tables and columns using `PRAGMA table_info`.
- Create any genuinely missing baseline tables.
- Add missing legacy columns safely.
- Account for databases that were partially upgraded by the old migration code.
- Preserve existing data and default values.
- Do not assume every user's database has exactly the same historical schema.
- Do not create indexes until the required columns exist.

At minimum, inspect and safely handle the existing legacy fields described in the approved blueprint, including:

- `vocabulary`: `vi`, `scope`, `kind`, `topic`, `chunks`, `natural_tw`, `natural_pinyin`, `natural_note`.
- `conversation_messages`: `terms`, `field`.
- `user_topics`: `scope`.
- `ai_chat_messages`: `tw`, `metadata`.

Also inspect any additional legacy columns required by the actual repository code.

#### Migration v1 → v2: DaiDai 2.0 schema additions

Implement these changes:

1. Add nullable `ai_chat_messages.phrase_role TEXT`, if absent.
2. Add `vocabulary.distractors_json TEXT`, if absent.
3. Add `vocabulary.normalized_key TEXT`, if absent.
4. Backfill `normalized_key` for existing vocabulary rows using the same deterministic normalization logic used by future writes.
5. Create non-unique composite index:

   `idx_vocab_identity ON vocabulary(scope, kind, normalized_key)`

6. Create non-unique scope/topic index:

   `idx_vocab_scope_topic ON vocabulary(scope, topic)`

7. Create `pronunciation_attempts` with the approved fields:

   - `id`
   - `vocab_id`
   - `target_tw`
   - `transcribed_tw`
   - `stt_source`
   - `score`
   - `radar_json`
   - `created_at`

8. Seed/update the approved Taiwanese `offline_phrases` data. Correct the legacy `銀行卡` entry (`s_11`) to the approved Taiwan usage `金融卡 / 提款卡`, following the existing data model and proposal. Do not put a slash-containing phrase into a field if the model expects separate entries; inspect and implement the correct representation.

#### Migration integrity requirements

- Migrations must be idempotent.
- Every version upgrade must run transactionally.
- Set `PRAGMA user_version` only after all operations for that migration have succeeded.
- A failed migration must roll back its operations.
- Do not swallow migration errors and continue with an inconsistent database.
- Never drop and recreate existing user-data tables as a shortcut.
- Do not add destructive cleanup or global deduplication of legacy user data.
- Preserve existing FSRS scheduling state.
- Avoid unnecessary schema changes outside the approved scope.
- Preserve SQLite foreign-key behavior.
- Ensure initialization cannot report success after a failed migration.

Test synthetic legacy fixtures, including partially migrated v0 databases and databases containing duplicate vocabulary rows.

### Phase B — Vocabulary Identity, Normalization & Persistence

Implement consistent vocabulary identity and deduplication.

Requirements:

- Define one deterministic normalization function for `original_term`.
- Use Unicode normalization, whitespace normalization, and the existing application's intended punctuation rules consistently.
- Use `normalized_key` for efficient lookup.
- Deduplication identity must account for:

  `(scope, kind, normalized_term, tw_traditional)`

- Update all vocabulary insertion and update paths to maintain `normalized_key`.
- Inspect AI Chat saving, Conversation saving, and other vocabulary-writing paths.
- Preserve valid entries that share similar text but differ by scope, kind, or Traditional Chinese representation.
- Do not create a global unique SQL constraint.
- The composite index must remain non-unique to avoid breaking historical databases containing valid duplicates.
- Preserve existing vocabulary IDs and linked `fsrs_state` / `quest_history` records.
- Do not automatically delete existing duplicate records during migration.

Ensure that the new fields are correctly represented in TypeScript types and repository row mapping.

### Phase C — `phrase_role` Persistence

Audit the actual `AiChatScreen`, `AiChatMessage` type, metadata parsing, message creation, retrieval, and session reload paths.

Implement persistence of `phrase_role` using the new nullable database column.

Requirements:

- Preserve existing AI Chat messages and metadata.
- Do not invent a role for old messages.
- Use `NULL` or the existing legitimate semantic value when no role is available.
- Save and restore the role correctly across app restarts.
- Retain backward compatibility with messages whose metadata predates this field.
- Test create → save → reload → role preservation.

Do not make unrelated AI Chat UI changes.

---

## 4. Package 3 Learning Engine

### Phase D — One Shared FSRS Due Predicate

Current relevant files:

- `src/database/repository.ts`
- `src/screens/QuestScreen.tsx`
- `src/screens/VocabScreen.tsx`
- `src/services/fsrs.ts`

The approved due predicate is:

`fsrs_state.next_review <= now OR latest quest_history.is_correct = 0`

Use this exact logical rule consistently.

Implement:

- `getDueVocabularyCount(scope)`
- `getDueVocabulary(limit, scope)`

The count function must return the uncapped exact number of due vocabulary items.

The list function must use the same predicate, scope filter, and compatible ordering.

Create a shared query/helper so the count and list cannot silently diverge.

Update:

- QuestScreen due count.
- VocabScreen's "Cần ôn" filter/status.
- Existing `getTotalStats` or related statistics where appropriate.

Important current defects to correct:

- QuestScreen currently uses `getDueVocabulary(5)` for its displayed due count. This caps the count at five.
- VocabScreen's current status/filter logic relies heavily on the latest correctness result and does not fully represent the shared FSRS due predicate.

Keep the meanings of "mastered" and "due" logically distinct. Do not mark a vocabulary item permanently mastered just because it was once answered correctly.

Required tests:

- Count matches the full due list without a limit.
- Count matches the same query with multiple scopes.
- A wrong latest answer makes an item due.
- A future `next_review` with a latest correct answer is not due.
- A past `next_review` is due.
- QuestScreen and VocabScreen use the same underlying due logic.
- Empty and missing FSRS states are handled safely without data loss.

### Phase E — FSRS-5 Rating Improvement

Current `src/services/fsrs.ts` automatically selects `Easy` or `Good` from answer speed.

Replace this speed-based rating distortion with the approved rating flow.

Use official `ts-fsrs` semantics:

- `Again`
- `Hard`
- `Good`
- `Easy`

New behavior:

1. Wrong multiple-choice answer: automatically record `Again`.
2. Timeout: automatically record `Again`.
3. Correct answer: reveal the correct answer and show a one-tap rating bar containing `Hard`, `Good`, and `Easy`.
4. `Good` is the primary/default visual action because it replaces the existing `Continue` experience.
5. The user chooses the rating before proceeding to the next question.
6. The selected rating is passed to the FSRS service explicitly.
7. Do not infer rating from `timeTakenMs`.
8. `timeTakenMs` can still be retained for performance analytics in `quest_history`.

Update `QuestCard.tsx`, `QuestScreen.tsx`, and `fsrs.ts` as needed.

Ensure:

- Each question updates FSRS exactly once.
- Repeated taps cannot double-submit a rating.
- Wrong/timeout behavior does not wait for an extra manual rating.
- Existing quest history and streak logic still work.
- The FSRS card state remains valid for `ts-fsrs`.
- Existing saved cards retain their scheduling history.

Test that all four ratings are passed correctly to `ts-fsrs` and produce valid scheduling states. Do not assert arbitrary exact intervals if FSRS fuzzing makes them nondeterministic; test deterministic configuration or valid interval/state invariants instead.

---

## 5. Offline-First Quiz Engine

### Phase F — Cached Distractors and Offline Question Generation

Current relevant files:

- `src/screens/QuestScreen.tsx`
- `src/components/QuestCard.tsx`
- `src/services/api.ts`
- `src/services/ai/` if applicable
- `src/database/repository.ts`
- `src/constants/offlinePhrases.ts`
- `src/types/`

Current behavior to inspect:

- `QuestScreen` calls `generateSentenceQuests()` for communication vocabulary.
- `QuestScreen` calls `generateQuests()` for domain vocabulary.
- Domain question generation currently has Gemini-dependent logic.
- `DEFAULT_FILLER_META` is largely an IT-oriented fallback dictionary.

The new requirement is that saved vocabulary review must work with no Internet connection and **zero Gemini API calls** during quiz session creation or review.

#### A. `distractors_json`

Use the new `vocabulary.distractors_json` field to store validated distractor data.

Define a versioned/documented JSON shape. It should support the metadata actually needed by `QuestCard`, such as:

- Traditional Chinese text.
- Pinyin when genuinely known.
- Vietnamese meaning when genuinely known.
- Optional category/source metadata when useful.

Validate stored JSON before use.

Do not fabricate Pinyin or meanings for unknown terms.

#### B. Offline-first generation order

For every saved vocabulary review item:

1. Read valid cached distractors from `distractors_json`.
2. If insufficient, use relevant vocabulary entries from the same category/scope.
3. Use a category-matched local fallback pool where appropriate.
4. Persist the valid locally assembled distractor cache for future review.
5. If fewer than two valid distractors are available, use Flashcard Self-Check mode instead of generating a bad multiple-choice question.

Do not use unrelated IT terms as distractors for medical, manufacturing, hospitality, business, or other categories.

Do not use the answer itself as a distractor.

Avoid duplicate distractors and misleading cross-category options.

Do not call Gemini merely because the local distractor pool is insufficient.

#### C. Flashcard Self-Check fallback

Implement a suitable `AIQuest`/question type and update `QuestCard` to support it.

When adequate distractors do not exist:

- Display the saved Traditional Chinese term/sentence and the relevant learning context.
- Reveal or conceal its Vietnamese meaning/Pinyin as appropriate.
- Let the learner self-assess using the approved FSRS rating choices.
- Map an unsuccessful self-assessment to `Again`.
- Map successful self-assessment to the selected `Hard`, `Good`, or `Easy` rating.
- Do not require a Gemini request.
- Do not create a fake multiple-choice question with repeated or irrelevant options.

The self-check flow must still update FSRS and quest history correctly.

#### D. Communication quizzes

Preserve existing useful offline communication question generation.

Inspect `generateSentenceQuests()` and related repository helpers.

Ensure:

- No live Gemini calls are needed for saved communication vocabulary review.
- Sentence chunks are handled safely.
- Missing or insufficient chunks fall back to a suitable self-check question.
- Existing Pinyin and Vietnamese metadata is retained.
- No invalid question is produced merely to fill a session.

#### E. Airplane-mode guarantee

Create automated tests that mock/spy on the AI transport.

Start and complete review sessions for both communication and domain vocabulary with network access unavailable.

Expected result:

- No AI transport call.
- No Gemini API request.
- No dependency on a live server.
- Valid cached/local questions work.
- Items without enough local distractors use Flashcard Self-Check.
- FSRS and quest history still update.

This is a critical Package 3 Definition of Done.

---

### Phase G — Two-Chunk Reorder Guarantee

Inspect the existing reorder generation logic in `generateSentenceQuests()` and `QuestCard.tsx`.

The current shuffle logic can produce the original order when there are exactly two chunks.

Fix the invariant:

- If there are exactly two distinct chunks, the shuffled order must not equal the answer order.
- Both chunks must remain present exactly once.
- If meaningful reordering is impossible (for example, identical repeated chunks), select a suitable alternative exercise or Flashcard Self-Check rather than pretending it is a valid reorder question.
- Preserve original answer chunk order.
- Prevent duplicate token loss or duplication during selection/removal/reset.
- Keep the existing reorder UI behavior unless a change is necessary for correctness.

Add deterministic tests for:

- Exactly two distinct chunks.
- Three or more chunks.
- Duplicate chunks.
- Repeated shuffle attempts.
- Reset/rebuild behavior.
- Correct and incorrect assembled answers.

---

## 6. AI Validation, Taiwan Guardrails & Diagnostics

Package 2 already added:

- `src/services/geminiTransport.ts`
- `src/services/guardrails.ts`
- API-key header transport.
- HTTP attempt instrumentation.
- A non-mutating local model array copy.

Do not duplicate or replace these systems without a clear technical reason.

Audit them first, then complete the remaining WP-03 requirements.

### A. Strict post-parse validation

Add a maintainable validation layer, such as `validators.ts`.

Validate actual response structures after JSON parsing, not merely whether JSON syntax is valid.

Cover the response types currently used by the application, especially:

- AI conversation/translation responses.
- Vocabulary-related response structures.
- Quest generation or quiz metadata where any AI-generated data is retained.
- Pinyin/Traditional Chinese fields where required.

Requirements:

- Reject malformed or missing required fields.
- Reject invalid field types and structurally incomplete results.
- Do not fabricate absent fields.
- Avoid crashing screens when a model returns malformed JSON.
- Preserve clear, safe error handling and existing fallback behavior.
- Add focused tests for valid, malformed, truncated, and incomplete responses.

### B. Taiwan Mandarin guardrails

Extend the current Package 2 implementation rather than creating competing guardrail systems.

Implement the approved behavior:

1. Preserve Traditional Chinese output.
2. Preserve legitimate English code-switching, including terms such as `LINE`, `LINE Pay`, `Slack`, `API`, and other product/technical names.
3. Implement safe CJK normalization without corrupting ASCII words or mixed-language content.
4. Apply only unambiguous Simplified-to-Traditional normalization automatically.
5. Treat ambiguous Mainland vocabulary as a warning, not an unconditional rewrite.
6. Add flag-only heuristic checks for Mainland lexical usage and Pinyin alignment.
7. Never fabricate Pinyin to make a response appear valid.
8. Use `Intl.Segmenter` where supported, with a deterministic fallback for chunk segmentation on runtimes where it is unavailable.

Guardrails should distinguish:

- Automatically safe normalization.
- Soft warnings requiring review.
- Invalid structured responses requiring rejection.

Avoid broad regex replacements that would damage valid Taiwanese text.

### C. Model availability and capabilities

Inspect the existing `/models` request in `testGeminiApiKey()` and the current `MODEL_POOL`.

Complete the approved model-availability capability check:

- Determine which configured models are actually available for the current API key and support the required generation method.
- Do not blindly assume every configured model is available.
- Cache capability information in memory with a reasonable expiration.
- Invalidate cache when relevant key/model configuration changes.
- Handle network errors without permanently disabling valid models.
- Avoid persisting API keys or using raw keys as persistent cache identifiers.
- Do not log credentials, request headers, prompts, or user content.

Keep the existing Gemini transport architecture and BYOK design intact.

### D. Non-sensitive in-memory diagnostics

Implement the approved 50-entry in-memory diagnostic ring buffer.

It may record:

- Logical call count.
- HTTP attempt count.
- Retry count.
- Model identifier.
- HTTP status.
- Latency.
- Cache hit/miss.
- STT source where relevant.
- Guardrail warning codes.
- Non-sensitive error categories.

It must never retain:

- Gemini API keys.
- GPU Bearer tokens.
- Authorization headers.
- Raw prompts.
- User message contents.
- Sensitive response payloads.

The buffer must remain in memory only. Do not persist it to SQLite or backups.

Provide a small, testable API to append, read, and clear diagnostic entries. UI display can remain minimal; do not perform broad Settings UI redesign in Package 3.

---

## 7. Automated Test Framework & CI

This package must establish the project's repeatable automated testing baseline.

Current `package.json` has no dedicated `test` script. Add a suitable framework and `npm test` command.

Choose a framework compatible with the current Expo SDK 57 / React Native / TypeScript setup. Explain the choice briefly in the implementation report.

Use real SQLite behavior for migration tests where practical, such as a reliable in-memory SQLite adapter. Do not label a mocked sequence of SQL method calls as a true SQLite integration test.

Add reusable synthetic fixtures. Do not use real user database contents or secrets.

### Required JavaScript/TypeScript test areas

**Database**
- Legacy v0 baseline migration.
- Partially migrated v0 fixture.
- v1 → v2 migration.
- Repeated migration idempotency.
- Failed migration rollback.
- `PRAGMA user_version` changes only after success.
- Preserve all existing rows in all relevant legacy tables.
- Preserve duplicate vocabulary rows.
- Correctly add nullable `phrase_role`.
- Correctly add `distractors_json` and `normalized_key`.
- Create non-unique composite indexes.
- Create `pronunciation_attempts` and enforce the intended foreign-key behavior.
- Backfill normalized values.
- Correct offline phrase seed.

**Vocabulary identity**
- Same scope/kind/normalized term/Traditional Chinese identity is deduplicated by application logic.
- Different scopes remain valid.
- Different kinds remain valid.
- Different Traditional Chinese forms remain valid.
- Legacy duplicate records remain preserved.

**FSRS**
- Again/Hard/Good/Easy rating mapping.
- Correct scheduling state invariants.
- Wrong and timeout automatically use Again.
- Time taken does not influence the selected FSRS rating.
- No double submission.

**Due queries**
- Exact uncapped count.
- List/count predicate parity.
- Scope parity.
- Latest incorrect answer behavior.
- Future and overdue scheduling behavior.
- Vocab/Quest shared logic.

**Offline quiz**
- Cached distractor parsing/validation.
- Category-specific fallback.
- Invalid distractor rejection.
- Self-check fallback when fewer than two distractors are available.
- Airplane-mode quiz session with zero AI transport calls.
- No duplicate or answer-equal distractors.
- Two-chunk reorder invariant.

**AI and Taiwan validation**
- Schema validator valid/invalid cases.
- Truncated/malformed JSON.
- Safe CJK normalization.
- `LINE Pay`, `Slack`, and `API` preservation.
- Simplified-character detection and safe conversion.
- Mainland lexical warnings.
- Pinyin alignment warning without fabrication.
- `Intl.Segmenter` fallback.
- Model capability cache behavior.
- 50-entry ring-buffer capacity and sensitive-data exclusion.

### GitHub Actions CI

Create a dedicated lightweight automated test workflow, for example:

`.github/workflows/test.yml`

Requirements:

- Use `ubuntu-latest`, not macOS.
- Run on pushes to relevant feature branches and pull requests.
- Use the project's lockfile (`npm ci`).
- Run `npm test`.
- Run `npx tsc --noEmit`.
- Run `npx expo-doctor`.
- Run `npx expo config --type public`.
- Keep CI independent from the expensive iOS/Android native build workflows.
- Do not dispatch `build-ios.yml`.
- Do not dispatch EAS Android builds.

The workflow should provide a reproducible code-quality and automated-test gate without relying on GitHub macOS capacity.

---

## 8. Evidence, Academic Submission & Documentation

Academic evidence is a required deliverable, not optional cleanup.

Update the evidence branch separately after the code implementation and tests are complete.

Keep all documentation in English, with precise technical wording and reproducible evidence.

### Package 1 evidence

Preserve the existing owner-confirmed result:

- `T-P1-07`: PASS (owner-reported).
- Physical iPhone Sideloadly testing of all 11 functional scenarios.
- Minor UX polish remains DEFERRED until after Packages 1–5.
- Do not invent device model, iOS version, test duration, or screenshots.

Do not turn owner-reported evidence into an independently verified automated result.

### Package 2 evidence correction

Update the Package 2 report/test report and traceability to include:

- Code correction commit: `b9a9b331e27a8d05bb35de19ca3f6b2a550a9c69`.
- Evidence correction commit currently known: `c00e7b5721a0e0c16bc6fb13d497903694ff723c` (verify current branch head before updating).
- SHA-256 fingerprint-only quota ledger correction.
- Legacy quota ledger scrub behavior.
- Fail-safe GPU token persistence.
- Committed tests:
  - `node tests/package2_security_test.mjs` (8/8 reported assertions).
  - `python tests/test_gpu_auth.py` (7/7 reported assertions).
- TypeScript and Expo validation results.

Record the iOS runner incident accurately:

- Run `48338194124`.
- Hosted macOS ARM64 runner acquisition failure.
- Internal server error and capacity-constraint annotation.
- No actual Xcode build steps were executed.
- Do not report this as an application compilation failure.
- Do not claim an IPA artifact was produced.

Record the owner-approved policy that iOS IPA and Android APK builds are deferred until Packages 1–5 are complete and the consolidated final polish session is done.

### Package 3 evidence deliverables

Update/create:

1. `docs/project-evidence/prompts/Package_3_Prompt.md`
   - Save this exact prompt in full, not merely a scope summary.

2. `docs/project-evidence/implementation/Package_3_Report.md`
   - Problem, approach, architecture, changed files, rationale, implementation outcomes, risks, and limitations.

3. `docs/project-evidence/testing/Package_3_Test_Report.md`
   - Test ID, objective, fixture/environment, exact command, expected result, actual result, exit code, assertion count, and PASS/FAIL/BLOCKED/NOT TESTED.

4. `docs/project-evidence/architecture/`
   - Update relevant architecture documentation if needed.

5. `docs/project-evidence/decisions/Architecture_Decisions.md`
   - Record migration, database integrity, FSRS, offline quiz, testing, and final build scheduling decisions.

6. `docs/project-evidence/final-submission/Proposal_Traceability.md`
   - Update proposal sections → WP → Package 3 implementation → code SHA → tests → evidence/artifact.

7. `docs/project-evidence/final-submission/Project_Evidence_Index.md`
   - Update Package 1, Package 2, and Package 3 records and current branch/commit references.
   - Do not mark Packages 4 or 5 as implemented.

### Evidence integrity

- Keep raw logs where practical, sanitized of secrets and personal information.
- Record exact commit SHAs.
- Include actual test command outputs or log artifacts.
- Preserve test fixture reproducibility.
- Do not invent screenshots, device tests, AI accuracy, performance gains, or build artifacts.
- Use PASS only when actual evidence supports PASS.
- Use NOT TESTED when a test was not executed.
- Use BLOCKED only when a genuine external dependency prevents execution.
- Distinguish static checks, automated tests, owner-reported tests, and physical-device tests.

---

## 9. Package 3 Definition of Done

Package 3 is ready for independent review only when all applicable conditions are met:

### Database
- Versioned `PRAGMA user_version` migrations work.
- Existing 14 tables and user data are preserved.
- v0 → v1 → v2 migration succeeds.
- Partial migration fixtures upgrade safely.
- Migration failures roll back.
- Migrations are idempotent.
- New schema fields and indexes are correct.

### Learning engine
- Vocabulary identity/deduplication works without destructive cleanup.
- `phrase_role` persistence works.
- Due counts and lists use one shared predicate.
- VocabScreen and QuestScreen due logic agree.
- FSRS exposes the approved rating flow.
- Answer speed no longer determines the rating.
- Wrong/timeout maps to Again.
- Reorder questions with two distinct chunks are guaranteed to differ from the original order.

### Offline learning
- Saved communication/domain vocabulary can be reviewed without Internet.
- No live Gemini API calls occur during quiz session creation or review.
- Cached distractors and category-matched fallback work.
- Insufficient distractors trigger Flashcard Self-Check.

### AI validation
- Strict response validators work.
- Taiwan guardrails protect mixed-language output.
- Model capability handling is safe and testable.
- Diagnostics ring buffer is capped at 50 and contains no credentials or user content.

### Automated testing
- `npm test` passes.
- `npx tsc --noEmit` passes.
- `npx expo-doctor` passes.
- `npx expo config --type public` passes.
- GitHub Ubuntu CI passes for the Package 3 code commit.
- Relevant Package 2 security tests remain passing.

### Evidence
- Package 1/2/3 documentation is updated.
- Traceability and evidence index are consistent.
- Exact prompt is archived.
- All test outcomes are accurately recorded.
- No iOS/Android build is triggered.

---

## 10. Final Execution & Reporting Instructions

Execute the work in this order:

1. Verify current code/evidence branch heads and audit existing Package 2/3 baseline.
2. Implement database migration architecture.
3. Implement vocabulary identity and persistence updates.
4. Implement shared due queries and FSRS rating flow.
5. Implement offline-first quiz generation, fallback, and reorder correctness.
6. Complete AI validators, Taiwan guardrails, model availability, and diagnostics.
7. Add committed tests and Ubuntu CI.
8. Run all required tests and security/regression scans.
9. Update all academic evidence documents on the evidence branch.
10. Push the code and evidence branches and verify their final SHAs.

At completion, report:

- Exact changed files and implementation summary.
- Important architecture decisions.
- Test matrix with commands, exit codes, and assertion counts.
- GitHub Ubuntu CI URL and actual conclusion.
- Code branch and exact code commit SHA.
- Evidence branch and exact evidence commit SHA.
- Known risks, limitations, and anything NOT TESTED.
- Confirmation that final IPA/APK builds were not triggered.
- Confirmation that Package 4 and Package 5 have not started.

**Stop after Package 3. Do not automatically proceed to Package 4. Wait for Product Owner and independent reviewer acceptance.**
