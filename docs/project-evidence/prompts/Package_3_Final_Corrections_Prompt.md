# DaiDai 2.0 — Package 3 Final Correction Pass & Acceptance Readiness

You are Gemini Hydrogen 4, the implementation engineer for DaiDai 2.0.

The Product Owner and independent reviewer have completed another source-level review of the Package 3 correction commit.

Most previous findings have been addressed. However, a small number of implementation and verification gaps remain.

Your mission is to complete ONE final, focused correction pass so Package 3 can be submitted for final independent acceptance.

Do not rewrite Package 3.
Do not expand the product scope.
Do not start Package 4 or Package 5.

All code changes must preserve the established architecture, user data, Package 2 security baseline, and backward compatibility.

Write implementation reports and academic evidence in English. Communicate your final summary in Vietnamese.

---

# 1. Repository & Change Control

Repository:

`https://github.com/Mincow271104/Daidai`

Current code branch:

`feature/package-3-database-learning`

Latest known code commit:

`ff55094d9a0b8ba3d2b9ed440069e77e2cb0d125`

Previous Package 3 implementation commit:

`4981cfcfa2fb65ddaf486e2f07e8852b504bfda6`

Current evidence branch:

`docs/daidai-development-evidence`

Latest known evidence commit:

`94819d29a3c72d65d0526a1004432f03e053978a`

Before editing:

1. Fetch and verify both remote branch heads.
2. Confirm whether the code branch still points to `ff55094d9a0b8ba3d2b9ed440069e77e2cb0d125`.
3. Confirm whether the evidence branch still points to `94819d29a3c72d65d0526a1004432f03e053978a`.
4. If a branch has advanced, inspect and reconcile the new commits. Never overwrite newer work.

Rules:

- Continue on the existing Package 3 code branch.
- Commit corrections as normal follow-up commits.
- Update the evidence branch separately.
- Never force-push or rewrite history.
- Never merge into `master` or `main`.
- Do not stage unrelated changes.
- Do not overwrite unrelated local files or untracked files.
- Preserve the six-tab application structure.
- Preserve Package 2 SecureStore, BYOK, SHA-256 quota fingerprint, Gemini transport, and GPU Bearer authentication behavior.
- Do not introduce unrelated refactoring.
- Stop after this correction pass and wait for independent review.

---

# 2. Owner-Approved Build Policy — Do Not Change

The Product Owner has approved deferring all native builds and physical-device regression tests until Packages 1–5 are completed.

The Package 2 iOS workflow incident:

- Run ID: `48338194124`
- URL: `https://github.com/Mincow271104/Daidai/actions/runs/48338194124`
- Runner: `macos-26` ARM64
- GitHub annotations:
  - `The job was not acquired by Runner of type hosted even after multiple attempts`
  - `Internal server error`
  - `Due to capacity constraints, jobs targeting macOS arm64 runners may experience longer queue times.`

No actual Xcode build steps ran. No IPA artifact was produced.

Owner-approved policy:

- Do not dispatch `build-ios.yml`.
- Do not trigger EAS Android APK builds.
- Do not retry macOS runner provisioning.
- Do not change `macos-26` to Intel as a temporary workaround.
- Preserve existing native build workflow files.
- Continue code-level tests and Ubuntu CI.
- Build final IPA and Android APK together after Packages 1–5 and the consolidated UX polish session.
- Perform physical iPhone/Android regression testing in the final testing round.

Keep this policy and its evidence unchanged.

---

# 3. Correction Group A — Strict Vocabulary Identity & Database Migration v3

Relevant files:

- `src/database/dueQueries.ts`
- `src/database/repository.ts`
- `src/database/migrations.ts`
- `src/database/schema.ts`
- `src/utils/vocabNormalize.ts`
- All vocabulary insertion call sites.

## A1. Remove the remaining `tw_term` identity fallback

Independent review found this remaining logic in `findVocabularyByIdentityWithDb()`:

`rTw === normTw || rTwTerm === normTw`

The approved identity tuple is strictly:

`(scope, kind, normalized_key, tw_traditional)`

The dedicated identity field is `tw_traditional`.

Correct the implementation:

1. Match `tw_traditional` only.
2. Do not use `tw_term` as an alternative match for the identity tuple.
3. Keep `tw_term` for its existing display/compatibility role.
4. Do not match records using only one or two identity fields.
5. Do not use OR matching.
6. Do not silently substitute `tw_term` when `tw_traditional` is missing.
7. When the required Traditional Chinese identity is missing, return a safe incomplete-identity result or require the caller to supply it. Do not guess.
8. Inspect all `termExists()` callers and ensure supported save flows provide the full identity tuple.
9. Keep legacy data readable, but do not let a legacy missing field silently create a false identity match.

`findVocabularyByIdentityWithDb()` and `termExistsWithDb()` must have a clear, documented contract.

The actual insertion identity must also use `item.tw_traditional` rather than silently substituting `item.tw_term`.

Ensure duplicate insertion continues to preserve:

- Existing vocabulary ID.
- Existing FSRS state.
- Existing quest history.
- Existing captured metadata.

Retain transactional duplicate-safe insertion.

Add tests proving:

- Same full tuple → duplicate.
- Same original term but different `tw_traditional` → distinct.
- Same `tw_traditional` but different normalized original term → distinct.
- Same identity in a different scope → distinct.
- Same identity in a different kind → distinct.
- Same `tw_term` but different `tw_traditional` → distinct.
- Missing `tw_traditional` does not produce a false-positive match.
- Duplicate insertion does not create another FSRS state.

Do not delete or deduplicate legacy rows during migration.

## A2. Add a proper SQLite migration v2 → v3

Independent review found that `idx_vocab_identity_tw` was added to the existing v1 → v2 migration while `LATEST_SCHEMA_VERSION` remained `2`.

This creates a compatibility gap:

A database that has already reached `user_version = 2` will not rerun the old v1 → v2 migration to create the new index.

Correct this with a proper migration.

Required migration structure:

- Keep v0 → v1.
- Keep v1 → v2.
- Add v2 → v3.
- Update `LATEST_SCHEMA_VERSION` to `3`.

Move the creation of `idx_vocab_identity_tw` into the new v2 → v3 migration.

The new migration must:

- Be transactional.
- Be idempotent.
- Use a non-unique index:
  `idx_vocab_identity_tw ON vocabulary(scope, kind, normalized_key, tw_traditional)`
- Preserve all existing rows.
- Preserve duplicate vocabulary records.
- Set `PRAGMA user_version = 3` only after successful completion.
- Roll back on failure.
- Leave `user_version = 2` if v2 → v3 fails.

Test all of the following:

1. Fresh v0 database → v1 → v2 → v3.
2. Existing v2 database → v3.
3. Database already at v3 → no-op/idempotent.
4. Failed v2 → v3 transaction → rollback and version remains 2.
5. Existing duplicate vocabulary rows remain intact.
6. Existing FSRS state and quest-history references remain intact.
7. New index exists and is non-unique.

Do not rewrite or destroy existing version history.

## A3. Verify full identity compatibility across all save flows

Audit:

- `DialogueModal.tsx`
- `ConversationScreen.tsx`
- `HomeScreen.tsx`
- `AiChatScreen.tsx`
- Other `insertVocabulary()` callers.

Ensure every applicable flow uses the same four-field identity contract.

Avoid duplicated or inconsistent lookup logic across screens.

Do not change the product's intended vocabulary behavior beyond correcting identity errors.

---

# 4. Correction Group B — Conservative Category Matching & Offline Cache Validation

Relevant file:

`src/services/offlineQuiz.ts`

## B1. Remove unsafe category equivalence

Current `CATEGORY_EQUIVALENCE_GROUPS` includes broad cross-category matches:

- `daily`
- `general`
- `communication`
- `other`

In particular, `other` represents insufficiently classified data and must not automatically be treated as a valid equivalent category.

Implement a conservative category policy.

Default rule:

- Exact normalized category match only.

Category equivalence is allowed only when:

- The categories are genuinely semantically compatible.
- The equivalence is explicitly documented.
- The mapping is narrowly scoped.
- Tests prove the intended use case.
- Unknown/custom categories do not inherit equivalence accidentally.

Remove `other` from broad equivalence groups.

Do not use `scope === 'domain'` as evidence of category compatibility.

Examples to prevent:

- Medical answer receiving unrelated IT distractors.
- Manufacturing answer receiving business distractors.
- Unknown custom category receiving general filler.
- Communication answer receiving unrelated `other` vocabulary.

If no safe distractor pool exists, use Flashcard Self-Check.

## B2. Reject category-unknown cached distractors

Independent review found that `validateDistractorCache()` currently accepts cached entries with missing `category`, even when `expectedCategory` is known.

Correct this.

When the expected category is supplied:

- Reject cache entries with missing category.
- Reject cache entries with invalid category.
- Reject incompatible categories.
- Reject answer-equal entries.
- Reject duplicate entries.
- Reject malformed records.
- Keep only validated compatible entries.

Cached distractor metadata must not be trusted merely because it exists in SQLite.

Only persist validated cache entries with sufficient category information.

Do not fabricate category, Pinyin, or meaning metadata.

Keep the JSON payload versioned and backward-compatible. Old cache records lacking enough metadata should safely fall back to local category matching or Self-Check.

## B3. Preserve offline-first guarantees

Keep the established review path:

- `buildOfflineCommunicationQuests()`
- `buildOfflineDomainQuests()`

No Gemini request is permitted during saved-vocabulary review session creation or answer processing.

Preserve:

- Local saved vocabulary review.
- Valid cached distractors.
- Category-specific local fallback.
- Self-Check fallback.
- FSRS scheduling.
- Quest-history writes.
- Existing two-chunk reorder invariant.

Tests must prove the production orchestration path used by `QuestScreen` invokes only offline review services.

If testability requires extracting a small session-building orchestration helper, do so and make `QuestScreen` call that same helper. Do not test an unrelated duplicate implementation.

Test:

- Same category.
- Different category but same scope.
- Unknown/custom category.
- Missing cache category.
- Invalid cache JSON.
- Duplicate distractors.
- Answer-equal distractors.
- Insufficient valid distractors.
- Communication review.
- Domain review.
- Zero Gemini requests.
- Correct FSRS/quest-history update path.

---

# 5. Correction Group C — AI Validators & Taiwanese Mixed-Language Preservation

Relevant files:

- `src/services/api.ts`
- `src/services/validators.ts`
- `src/services/guardrails.ts`
- `src/services/modelCapabilities.ts`
- `src/utils/aiChatUi.ts`
- `src/screens/AiChatScreen.tsx`

## C1. Integrate `validateVocabTerm()` into `suggestTerms()`

Independent review found:

`validateVocabTerm()` is defined but not used in the actual `suggestTerms()` response boundary.

Current `suggestTerms()` returns:

`r.terms ?? []`

This is insufficient validation.

Integrate strict per-item validation before returning any AI-generated vocabulary terms.

Requirements:

1. Validate the root response object.
2. Require `terms` to be an array.
3. Validate every term's required fields and types.
4. Reject malformed term objects.
5. Reject invalid Traditional Chinese/Pinyin/meaning structures where the schema requires them.
6. Do not fabricate missing fields.
7. Use a safe, typed error/fallback policy.
8. Do not silently return malformed objects to screens or repositories.

If one term is invalid, follow a clearly documented policy:

- Either reject the entire response, or
- Filter invalid records while returning a diagnostic warning and an accurate valid-item count.

Choose the safer behavior consistent with the existing UI. Do not silently pretend all requested terms were returned.

Add tests for valid, empty, malformed, missing fields, wrong types, and partially invalid arrays.

## C2. Validate Flash AI Chat as well as Reasoning AI Chat

Independent review found that the Reasoning response path validates `validateAiChatResponse()`, but the Flash response path does not apply equivalent validation before returning.

Add strict validation to both modes.

Requirements:

- Validate Flash response before returning.
- Validate Reasoning response after its final refinement response.
- Validate the actual fields required by the existing `AiChatReply` contract.
- Preserve the intentional zero-bloat behavior where an explanation-only cultural response may contain empty `tw`, `pinyin`, and `vi`.
- Preserve valid phrase-role handling.
- Reject malformed required fields.
- Do not crash the screen.
- Keep current Flash/Reasoning behavior and prompts otherwise unchanged.

Add mocked-transport tests that call the actual `sendAiChatMessage()` function in both Flash and Reasoning modes.

Test:

- Valid Flash response.
- Invalid Flash response.
- Valid Reasoning final response.
- Invalid Reasoning final response.
- Empty primary phrase for valid explanation-only content.
- Valid phrase roles.
- Invalid/missing phrase roles.
- Malformed/truncated JSON.

## C3. Preserve legitimate English code-switching

Independent review found that `cleanChineseSentence()` contains:

`cleaned = cleaned.replace(/\b[a-zA-Z]+\b/g, '');`

This removes all standalone English words, including valid Taiwan conversational and technical code-switching.

Examples that must remain intact:

- `LINE`
- `LINE Pay`
- `Slack`
- `API`
- Other legitimate English product/service/technical names.

Do not merely add a few special-case replacements if a safer general approach is possible.

Refactor the cleanup path so that:

- Safe Traditional Chinese normalization is applied only to intended Chinese text.
- Valid English tokens and code-switch phrases are preserved.
- Pinyin is never passed through Chinese text cleanup.
- Vietnamese/English fields are never normalized as Chinese.
- Existing intentional punctuation/whitespace cleanup remains.
- Existing handling of genuinely invalid mixed content remains safe without deleting legitimate English terms.

Do not use broad regex substitutions that corrupt mixed-language text.

Integrate `normalizeSafeTraditionalCjk()` into the actual AI response pipeline consistently.

Test real response-normalization helpers and actual API boundaries with:

- `請用 LINE Pay 確認`
- `Slack 上有會議通知`
- `請透過 API 提交資料`
- Pure Traditional Chinese.
- Unambiguous Simplified-to-Traditional conversion.
- Pinyin untouched.
- Vietnamese/English untouched.
- No invented or deleted content.

Test both Flash and Reasoning AI Chat.

## C4. Keep model capability and diagnostics security intact

The previous correction addressed:

- Successful `/models` response with an empty compatible-model intersection.
- Safe network-error fallback.
- SHA-256 fingerprint-based in-memory caching.
- Strict diagnostic allowlisting.

Do not regress these behaviors.

Add regression coverage where necessary:

- Multiple API keys, first key has no compatible model, second key does.
- Successful empty intersection does not fall back to unsupported models.
- Network failure uses the documented fallback.
- Cache invalidation on key changes.
- Diagnostic entries exclude unknown sensitive properties.

No API keys, Bearer tokens, headers, prompts, raw responses, or user content may be stored in diagnostics.

---

# 6. Correction Group D — Test Quality, Clean CI Output & Dependency Audit

Relevant files:

- `tests/package2_security_test.mjs`
- `tests/package3_learning_test.mjs`
- `tests/run_all_tests.mjs`
- `package.json`
- `.github/workflows/test.yml`
- `package-lock.json`

## D1. Test actual repository persistence methods

The current phrase-role test directly executes SQL to insert and retrieve `phrase_role`.

This does not fully test the actual repository functions.

Improve testability without redesigning the repository:

- Exercise the actual `insertAiChatMessage()` function.
- Exercise the actual `getAiChatMessages()` function.
- Use a real in-memory SQLite adapter or a small dependency injection seam that allows the existing repository implementation to operate against the fixture.
- Verify `extractValidPhraseRole()` is used in the real save path or its directly called helper.
- Verify the reloaded message's badge resolution prioritizes the persisted role.
- Verify legacy `NULL` records remain supported.

Do not replace real repository behavior with a separate mocked implementation.

## D2. Improve migration assertions

The current all-14-table fixture verifies that each table retains at least one row.

Strengthen preservation assertions.

For every relevant pre-existing table:

- Record baseline row count.
- Record primary-key values.
- Record relevant foreign-key relationships.
- Run the migration.
- Compare the post-migration state with the expected preserved state.

Verify that no existing row is silently dropped or duplicated.

Keep the fixture synthetic and free of actual user information.

Test v2 → v3 separately.

## D3. Clean up test mocks and asynchronous resources

The latest Ubuntu CI log showed these test warnings:

- `[QuotaTracker] Lỗi khi nạp dữ liệu quota từ SQLite: DB mock not expected`
- `[QuotaTracker] Lỗi khi lưu dữ liệu quota vào SQLite: DB mock not expected`

Although the test suite passed, these warnings indicate incomplete test dependency setup or asynchronous cleanup.

Correct the test harness:

1. Provide appropriate SecureStore and quota-ledger dependencies for API-boundary tests.
2. Avoid relying on swallowed database errors as evidence of successful testing.
3. Ensure test key state is reset.
4. Clear or await quota-ledger save timers.
5. Restore `fetch`, network mocks, and module overrides in `finally`/test cleanup.
6. Prevent tests from leaking asynchronous handles into subsequent tests.
7. Ensure expected test runs do not emit misleading `DB mock not expected` warnings.

A passing test must exercise a deliberate fixture, not an unexpected failure hidden by production error handling.

Keep useful diagnostics, but make test logs clean and understandable.

## D4. Dependency audit

The previous correction safely removed all critical and high advisories.

Latest reported post-fix status:

- 5 moderate vulnerabilities.
- 0 high.
- 0 critical.

The remaining advisories were reported through:

- `minimatch` via `@expo/fingerprint` / Expo SDK 57 dependency chain.
- `uuid` via development-only `@expo/ngrok`.

Re-run:

`npm audit`

`npm audit --json`

Requirements:

- Record exact advisory IDs.
- Record affected package/version.
- Record direct/transitive dependency path.
- Record severity.
- Record fix availability.
- Distinguish production from development dependencies.
- Distinguish runtime exposure from development-tool exposure.
- Apply only safe, non-breaking fixes.
- Do not run `npm audit fix --force`.
- Do not downgrade Expo SDK 57.
- Do not make arbitrary major upgrades.
- If a residual moderate advisory cannot safely be fixed, document the technical reason and accepted risk.

The audit command may exit 1 because advisories remain. Record its actual exit code; do not misrepresent it as exit 0.

Add a human-readable audit report and retain the actual sanitized JSON output in the evidence branch.

---

# 7. Automated Test Requirements

Preserve the current Node.js built-in `node:test` + real `node:sqlite` approach.

Do not add a heavyweight framework without a demonstrated need.

Extend the existing test suite with focused tests for:

### Database and identity
- Strict four-field identity.
- No `tw_term` identity fallback.
- Missing identity data handling.
- Duplicate-safe transactional insertion.
- Preserve existing FSRS state.
- Migration v2 → v3.
- Fresh v0 → v3.
- Existing v2 → v3.
- v3 idempotency.
- Failed migration rollback.
- All 14 legacy tables preserve exact expected IDs/counts/relationships.

### Offline learning
- Exact category compatibility.
- No broad `other` equivalence.
- Reject category-unknown cache records.
- Reject malformed/duplicate/answer-equal cache entries.
- Self-check fallback.
- Production session orchestration has zero Gemini calls.
- FSRS/quest-history behavior preserved.
- Reorder invariant preserved.

### AI pipeline
- `suggestTerms()` validator integration.
- Flash AI Chat validator integration.
- Reasoning AI Chat validator integration.
- Actual response normalization.
- English code-switch preservation.
- Pinyin/Vietnamese/English fields are not incorrectly transformed.
- Model capability behavior remains safe.
- Diagnostics remain allowlisted.

### Repository persistence
- Actual `insertAiChatMessage()` and `getAiChatMessages()` methods.
- Phrase-role save/reload.
- Legacy `NULL` behavior.
- Badge resolution.

### Test hygiene
- No swallowed unexpected quota-ledger errors.
- No unexpected DB mock warnings.
- No open timers or leaked test handles.
- No residual global fetch overrides.

All test scripts must be committed and reproducible.

---

# 8. Ubuntu CI — Preserve Existing Workflow

Keep:

`.github/workflows/test.yml`

Use `ubuntu-latest`.

The workflow must run:

1. `npm ci`
2. `npm test`
3. `python tests/test_gpu_auth.py`
4. `npx tsc --noEmit`
5. `npx expo-doctor`
6. `npx expo config --type public`

If Python dependencies are required, install only the minimal dependencies required by the existing committed GPU auth tests.

Do not trigger:

- `build-ios.yml`
- EAS Android APK builds.

The CI result must be associated with the final correction code commit.

Do not claim CI PASS based on a previous commit.

---

# 9. Academic Submission & Evidence Preservation

The academic evidence branch is a required deliverable.

Current evidence branch:

`docs/daidai-development-evidence`

Latest known evidence commit:

`94819d29a3c72d65d0526a1004432f03e053978a`

Verify the remote head before updating.

## A. Preserve previous Package 3 history

Do not erase the initial implementation or first correction report.

Retain the exact sequence:

- Initial Package 3 implementation: `4981cfcfa2fb65ddaf486e2f07e8852b504bfda6`.
- First independent-review correction: `ff55094d9a0b8ba3d2b9ed440069e77e2cb0d125`.
- New final correction commit: record the actual resulting SHA.

The report must explain why the second correction pass was necessary and what changed.

## B. Archive this exact prompt

Create:

`docs/project-evidence/prompts/Package_3_Final_Corrections_Prompt.md`

Store the complete prompt verbatim.

Do not replace it with a shortened scope summary.

## C. Update Package 3 implementation report

Update:

`docs/project-evidence/implementation/Package_3_Report.md`

Add a new section:

`Final Review Corrections`

Document:

- Review finding.
- Root cause.
- Final implementation.
- Files changed.
- Database migration version 3.
- Offline category safety.
- AI validation integration.
- Mixed-language preservation.
- Repository persistence.
- Remaining limitations.

Keep the original implementation history and prior correction section intact.

## D. Update Package 3 test report

Update:

`docs/project-evidence/testing/Package_3_Test_Report.md`

For every final correction test, record:

- Test ID.
- Objective.
- Environment/fixture.
- Exact command.
- Expected result.
- Actual result.
- Exit code.
- Number of assertions/test cases.
- PASS / FAIL / BLOCKED / NOT TESTED.

Clearly distinguish:

- Node real SQLite tests.
- Repository integration tests.
- Mocked Gemini boundary tests.
- Ubuntu CI.
- Physical-device testing.

Do not describe Node `node:sqlite` tests as Expo SQLite hardware verification.

## E. Update architecture decisions

Update:

`docs/project-evidence/decisions/Architecture_Decisions.md`

Record final approved decisions for:

- Four-field vocabulary identity.
- `tw_traditional` as the canonical Chinese identity field.
- Database schema version 3.
- Conservative category equivalence.
- Category-unknown cache rejection.
- `review` versus `not_due`.
- AI Flash/Reasoning response validation.
- Mixed-language preservation.
- Dependency residual-risk acceptance.

## F. Update final traceability

Update:

`docs/project-evidence/final-submission/Proposal_Traceability.md`

Requirements:

- Latest Package 3 code SHA.
- Package 3 implementation sections.
- Final correction tests.
- Ubuntu CI URL and actual result.
- Database v3 migration evidence.
- Offline-first quiz evidence.
- AI boundary validation evidence.
- Physical-device testing remains `NOT TESTED`.
- No IPA/APK artifact claimed.
- Packages 4 and 5 remain PLANNED.

Verify Package 2 iOS run `48338194124` remains accurately labeled `BLOCKED` due to GitHub hosted macOS ARM64 acquisition failure, not queued or compiled unsuccessfully.

## G. Update evidence index

Update:

`docs/project-evidence/final-submission/Project_Evidence_Index.md`

Include:

- All Package 3 prompt versions.
- Initial implementation commit.
- First correction commit.
- Final correction commit.
- Implementation report.
- Test report.
- Dependency audit files.
- Latest Ubuntu CI run.
- Outstanding physical-device test.

Keep Package 4 and Package 5 as `PLANNED — NOT YET IMPLEMENTED`.

## H. Preserve previous owner evidence

Do not modify the Package 1 owner-reported device evidence:

- `T-P1-07`: PASS, owner-reported.
- 11 iPhone functional scenarios confirmed satisfactory by the Product Owner.
- Minor UX polish remains deferred.
- Do not invent device model, iOS version, test duration, or screenshots.

Package 2 device verification and Package 3 physical-device verification remain NOT TESTED.

---

# 10. Final Execution Order

Execute in this order:

1. Verify current code and evidence branch heads.
2. Fix strict four-field vocabulary identity and all callers.
3. Add transactional migration v2 → v3.
4. Tighten category equivalence and cache validation.
5. Verify actual offline review orchestration.
6. Complete AI vocabulary, Flash Chat, and Reasoning Chat validators.
7. Preserve English code-switching through actual response-cleanup paths.
8. Exercise real repository phrase-role persistence methods in tests.
9. Improve migration fixture assertions and test cleanup.
10. Re-run dependency audit and document residual advisories.
11. Run all tests and static checks.
12. Run secret scans and verify Package 2 security regressions.
13. Run Ubuntu CI on the final correction commit.
14. Update the evidence branch and archive this exact prompt.
15. Push both branches and verify the exact final SHAs.

Required commands:

`npm ci`

`npm test`

`python tests/test_gpu_auth.py`

`npx tsc --noEmit`

`npx expo-doctor`

`npx expo config --type public`

`npm audit`

`npm audit --json`

Also verify:

- `.env` remains untracked and ignored.
- No `?key=` Gemini URLs.
- No `EXPO_PUBLIC_GEMINI_API_KEY` client fallback.
- No raw API key or Bearer token logging.
- No sensitive diagnostic persistence.
- No unintended changes to SecureStore or quota fingerprint behavior.

Record exact exit codes and real outputs. Do not report PASS without evidence.

---

# 11. Final Deliverables & Stop Conditions

Return:

1. Final correction summary by group A–D.
2. Exact code files changed.
3. Migration v3 design and test evidence.
4. Category-safe offline review evidence.
5. AI validator and mixed-language preservation evidence.
6. Phrase-role repository save/reload evidence.
7. Dependency audit advisory list and residual-risk explanation.
8. Full test matrix with commands, exit codes, and counts.
9. Final Ubuntu CI URL and conclusion.
10. Final code commit SHA.
11. Final evidence commit SHA.
12. Links to updated prompts, implementation report, test report, audit report, traceability, and evidence index.
13. Remaining BLOCKED, NOT TESTED, or deferred work.
14. Confirmation that iOS IPA and Android APK builds were not triggered.
15. Confirmation that Package 4 and Package 5 have not started.

Do not mark Package 3 accepted merely because CI passes.

Use this status:

`FINAL CORRECTIONS IMPLEMENTED — AWAITING INDEPENDENT ACCEPTANCE`

Stop after this final correction pass.

Do not begin Package 4 automatically.
Do not merge into master.
Do not run native builds.
Do not perform global UX polish.
Wait for Product Owner and independent reviewer acceptance.
