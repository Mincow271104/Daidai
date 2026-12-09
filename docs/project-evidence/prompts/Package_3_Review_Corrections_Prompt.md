# DaiDai 2.0 — Package 3 Review Corrections & Evidence Completion

You are Gemini Hydrogen 4, acting as the implementation engineer for DaiDai 2.0.

The Product Owner and independent reviewer have completed a source-level review of Package 3. Package 3 is substantially implemented, but several correctness gaps and test-coverage gaps remain.

Your task is to implement the required corrections as ONE coordinated correction pass on the existing Package 3 branch.

Do not rewrite Package 3. Do not expand into Package 4 or Package 5.

All implementation reports and academic evidence must be written in English. Communicate the final summary to the Product Owner in Vietnamese.

---

# 1. Repository, Baseline & Branch Rules

Repository:

`https://github.com/Mincow271104/Daidai`

Current Package 3 code branch:

`feature/package-3-database-learning`

Latest known Package 3 code commit:

`4981cfcfa2fb65ddaf486e2f07e8852b504bfda6`

Latest known evidence branch:

`docs/daidai-development-evidence`

Latest known evidence commit:

`6939b08585fd8e897bc7221781f3aa5d31413dd0`

Package 2 parent code commit:

`b9a9b331e27a8d05bb35de19ca3f6b2a550a9c69`

Before editing:

1. Fetch the latest remote heads of both branches.
2. Verify whether the code branch still points to `4981cfcfa2fb65ddaf486e2f07e8852b504bfda6`.
3. Verify whether the evidence branch still points to `6939b08585fd8e897bc7221781f3aa5d31413dd0`.
4. If either branch has advanced, inspect the newer commits and continue from the latest valid state. Never overwrite newer work.

Change-control rules:

- Continue on `feature/package-3-database-learning`.
- Commit corrections as normal follow-up commits.
- Update `docs/daidai-development-evidence` separately.
- Never force-push or rewrite history.
- Never merge into `master` or `main`.
- Do not overwrite unrelated changes or untracked files.
- Do not stage unrelated files.
- Preserve backward compatibility and existing architecture.
- Do not start Package 4 or Package 5.
- Stop for independent review after this correction pass.

---

# 2. Owner-Approved Build Policy — Must Remain Unchanged

The Product Owner explicitly approved deferring all native builds and physical-device regression testing until Packages 1–5 are complete.

Package 2 iOS runner incident:

- GitHub Actions run: `48338194124`
- URL: `https://github.com/Mincow271104/Daidai/actions/runs/48338194124`
- Runner: `macos-26` ARM64.
- Annotations:
  - `The job was not acquired by Runner of type hosted even after multiple attempts`
  - `Internal server error`
  - `Due to capacity constraints, jobs targeting macOS arm64 runners may experience longer queue times.`

The job failed before actual Xcode build steps. It was a GitHub hosted-runner infrastructure failure, not an application compilation failure.

Owner-approved policy:

- No `build-ios.yml` dispatch during Package 3 corrections.
- No EAS Android APK build.
- Do not repeatedly retry macOS runner provisioning.
- Do not switch to Intel just to work around temporary capacity constraints.
- Preserve the existing native build workflows.
- Continue code-level tests and Ubuntu CI.
- Final IPA and APK builds will be performed together after Packages 1–5 and one consolidated UX polish session.
- Physical iPhone and Android regression testing will happen in the same final testing round.

Record this policy accurately in the Package 3 and final-submission evidence. Do not claim an IPA artifact exists for run `48338194124`.

---

# 3. Correction Group A — Vocabulary Identity & Database Integrity

Relevant files:

- `src/database/dueQueries.ts`
- `src/database/repository.ts`
- `src/database/migrations.ts`
- `src/database/schema.ts`
- `src/utils/vocabNormalize.ts`
- All current vocabulary insertion call sites.

## A1. Fix the identity predicate

Independent review found that `termExistsWithDb()` currently returns true when normalized English/original term matches OR Traditional Chinese matches.

This is not the approved identity rule.

The approved vocabulary identity is:

`(scope, kind, normalized_term, tw_traditional)`

A match must not be declared just because one of these fields matches.

Implement the following principles:

1. Scope must match.
2. Kind must match.
3. Normalized original term must match.
4. Normalized Traditional Chinese representation must match.
5. Different scopes remain separate valid vocabulary items.
6. Different kinds remain separate valid vocabulary items.
7. Similar original terms with different Traditional Chinese representations remain separate valid items.
8. Do not introduce a global unique SQL constraint.
9. Preserve all existing duplicate legacy rows.

Inspect `normalizeTraditionalTw()` and `normalizeVocabularyKey()` and ensure their normalization rules are deterministic and used consistently.

For new writes, enforce duplicate behavior at the application insertion boundary:

- Search for every call to `insertVocabulary()`.
- Ensure all supported save flows use the same identity rule.
- Prevent a duplicate from creating a second vocabulary row or second FSRS state.
- Preserve the existing ID and learning progress when a duplicate is found.
- Return the existing record through a backward-compatible contract, or introduce a safe explicit result type and update all callers consistently.
- Avoid race-prone check-then-insert behavior where practical; use a transaction around identity lookup and insertion.

If a field needed for the complete identity tuple is not available to a particular lookup, do not silently use OR matching. Document and implement a safe lookup contract.

Review indexes. The existing `idx_vocab_identity(scope, kind, normalized_key)` is non-unique. Add or adjust a non-unique index that also supports `tw_traditional` matching if useful. Do not drop user data or introduce uniqueness constraints.

Add regression tests covering:

- Exact same identity → duplicate.
- Same original term, different Traditional Chinese → distinct.
- Same Traditional Chinese, different normalized original term → distinct.
- Same term in different scope → distinct.
- Same identity in different kind → distinct.
- Whitespace/case/punctuation normalization.
- Duplicate save flows do not create duplicate FSRS states.
- Legacy duplicates remain preserved after migration.

## A2. Migration integrity coverage

The existing migrations are implemented in:

`src/database/migrations.ts`

The current test fixture does not fully prove preservation of the 14 established tables.

Create comprehensive synthetic SQLite fixtures containing representative rows in all 14 existing tables:

1. vocabulary
2. fsrs_state
3. quest_history
4. conversation_messages
5. conversation_sessions
6. app_settings
7. ai_cache
8. phrase_corrections
9. custom_scenarios
10. offline_phrases
11. user_topics
12. ai_chat_sessions
13. ai_chat_messages
14. ai_chat_feedback

Test migration from representative historical and partially migrated v0 database structures.

Verify:

- All original rows remain.
- Primary keys remain unchanged.
- Foreign-key relationships remain valid.
- FSRS states remain unchanged except explicitly documented legacy invariant corrections.
- Duplicate legacy vocabulary rows remain intact.
- `phrase_role`, `distractors_json`, and `normalized_key` are added safely.
- `pronunciation_attempts` is created with the intended foreign key and cascade behavior.
- `offline_phrases` corrections are applied without duplicate seed rows.
- Re-running migration is idempotent.
- Failed migration rolls back schema/data changes and leaves `PRAGMA user_version` unchanged.

Audit every required legacy column, not just the fields already covered by the existing test fixture.

Do not silently swallow migration errors.

Do not claim all 14 tables were verified unless the committed test fixture actually checks them.

---

# 4. Correction Group B — Offline Quiz & FSRS Learning Semantics

Relevant files:

- `src/services/offlineQuiz.ts`
- `src/database/dueQueries.ts`
- `src/database/repository.ts`
- `src/services/fsrs.ts`
- `src/screens/QuestScreen.tsx`
- `src/screens/VocabScreen.tsx`
- `src/components/QuestCard.tsx`
- `src/types/index.ts`

## B1. Prevent cross-category distractor contamination

Independent review found this condition in `collectLocalDistractors()`:

`pCat === targetCat || (p.scope || 'domain') === (vocab.scope || 'domain')`

This allows unrelated domain vocabulary to become distractors simply because both items share the `domain` scope.

For example, an IT term may appear as a distractor in a medical or manufacturing quiz.

This violates the approved category-matched fallback requirement.

Implement a strict selection policy:

1. Valid cached distractors for the same item.
2. Vocabulary from the exact same category.
3. Explicitly approved category-equivalence groups, only when such a mapping exists and is documented.
4. Category-specific local fallback data for known categories.
5. Flashcard Self-Check if fewer than two valid distractors remain.

Never use scope equality alone as evidence that two terms belong to the same category.

For custom/unmapped categories, prefer exact category matches only. If there are insufficient distractors, use Self-Check.

Requirements:

- Never use the answer itself.
- Never use duplicate distractors.
- Never use unrelated IT terms as generic fillers.
- Do not invent Pinyin or Vietnamese meanings.
- Preserve valid cached distractors.
- Keep persisted cache entries versioned and validated.

Add tests with a deliberately mixed vocabulary pool:

- Medical item + IT item in the same domain scope.
- Manufacturing item + business item in the same domain scope.
- Exact category matches.
- Explicit category-equivalence mapping, if implemented.
- Unmapped custom category.
- Cache entries containing duplicate, answer-equal, malformed, or unrelated-category entries.

The test must prove that same-scope/different-category vocabulary is not selected automatically.

## B2. Review actual offline behavior

The current `QuestScreen` uses:

- `buildOfflineCommunicationQuests()`
- `buildOfflineDomainQuests()`

Preserve this offline-first architecture.

Verify the complete session creation path, not only isolated builder functions.

Add integration-style tests with mocked/spied Gemini transport proving:

- Domain review creates questions without any Gemini request.
- Communication review creates questions without any Gemini request.
- Cached/local distractors work.
- Insufficient distractors trigger `self_check`.
- FSRS and quest history update correctly through the session's answer-processing path.
- No legacy AI quiz-generation function is called by the current review screen.

Do not remove unrelated AI functions used for other product features.

## B3. Correct "mastered" vs "not due" semantics

Independent review found that `buildStatusCaseSql()` treats every non-due item as `mastered`.

This is incorrect. An item can have a future `next_review` but have never been answered correctly.

Do not invent a new mastery threshold.

Until an explicit academic/product mastery criterion is approved, use two honest states:

- `review`: item is due under the approved shared due predicate.
- `not_due`: item is not currently due.

Update types, repository mapping, VocabScreen filters, QuestScreen statistics, and displayed labels as needed.

Do not display "Đã thành thạo" merely because `next_review` is in the future.

Use accurate wording such as "Chưa đến hạn" or an equally clear existing-product-compatible label.

If the existing `mastered` field/API must be retained for compatibility, document the transitional mapping and ensure the UI does not falsely claim mastery.

Add tests proving:

- Never-reviewed item with future next_review is not marked mastered.
- Correctly reviewed but not-yet-due item is not incorrectly treated as permanently mastered.
- Due item is review.
- Latest incorrect answer makes an item due.
- Scope and count/list behavior remain consistent.
- `getTotalStats()` matches the actual displayed status definitions.

Keep the approved due predicate unchanged:

`fsrs_state.next_review <= now OR latest quest_history.is_correct = 0`

## B4. FSRS flow regression

The explicit Again/Hard/Good/Easy design is already implemented.

Preserve it.

Test the full answer paths:

- Wrong answer → Again.
- Timeout → Again.
- Correct answer → Hard/Good/Easy selection.
- Self-check → Again/Hard/Good/Easy according to learner selection.
- Duplicate taps cannot cause duplicate FSRS or quest-history writes.
- Answer speed does not change the selected rating.

Do not regress the existing two-chunk reorder invariant.

---

# 5. Correction Group C — AI Chat `phrase_role` End-to-End Persistence

Relevant files:

- `src/screens/AiChatScreen.tsx`
- `src/types/index.ts`
- `src/database/repository.ts`
- `src/utils/aiChatUi.ts`
- `src/services/api.ts`
- `src/database/migrations.ts`

Independent review found that database persistence exists, but the actual AI Chat save flow does not explicitly pass `phrase_role` into `insertAiChatMessage()`.

Current code saves:

`metadata: reply.metadata`

without extracting and persisting `phrase_role` into the dedicated column.

Complete the end-to-end flow.

Requirements:

1. Inspect the actual `sendAiChatMessage()` response type and metadata schema.
2. Extract `phrase_role` only when it is present and belongs to the approved union:
   - `recommended`
   - `quote`
   - `analysis`
   - `vocab`
3. Support the actual metadata representation used by the API (stringified JSON or object, as appropriate).
4. If role is absent or invalid, store `NULL`; do not invent one.
5. Pass the valid role into `insertAiChatMessage()`.
6. Ensure `getAiChatMessages()` restores it after reload.
7. Ensure `getPhraseBadgeInfo()` prioritizes the persisted role.
8. Keep legacy messages without a role backward-compatible.
9. Do not change the meaning of partner speech or infer a role for old messages without evidence.

Add committed tests for:

- AI reply metadata with valid role.
- Missing role.
- Invalid role.
- Save → reload → render/badge resolution.
- Legacy row with `phrase_role = NULL`.
- Metadata fallback behavior.

The test must cover the extraction helper and persistence contract, not just insert a hardcoded role directly into SQLite.

Avoid broad AI Chat UI redesign.

---

# 6. Correction Group D — AI Validators, Taiwan Normalization & Model Capability

Relevant files:

- `src/services/validators.ts`
- `src/services/guardrails.ts`
- `src/services/modelCapabilities.ts`
- `src/services/diagnostics.ts`
- `src/services/api.ts`
- `src/services/geminiTransport.ts`

## D1. Integrate validators into actual API boundaries

Independent review found that `validators.ts` contains useful validators, but the actual `api.ts` call flow does not integrate them at the relevant response boundaries.

A unit test proving a validator rejects malformed data is not sufficient to prove the application uses it.

Integrate appropriate validators for:

- Translation response.
- Vocabulary term response.
- AI quest response where AI-generated quest data is still used by a live feature.
- AI Chat response.

Requirements:

- Validate after JSON parsing and before returning data to screens/repositories.
- Reject malformed required fields and invalid types.
- Reject truncated or structurally incomplete responses.
- Do not fabricate missing Pinyin, translations, or fields.
- Preserve safe fallback/error handling.
- Avoid crashes from malformed model output.
- Preserve valid mixed-language responses.
- Do not apply a validator to unrelated API response shapes.

Keep the generic `callGemini<T>()` transport architecture unless a small typed wrapper is needed. Avoid a large API rewrite.

Add tests that exercise actual API boundary functions using a mocked Gemini transport:

- Valid response passes.
- Missing required fields are rejected.
- Invalid types are rejected.
- Out-of-range indexes are rejected.
- Malformed/truncated JSON is handled safely.
- No request is made when an offline quiz is started.
- No sensitive API key or user content appears in validation diagnostics.

## D2. Apply safe Traditional Chinese normalization

Independent review found that `normalizeSafeTraditionalCjk()` exists but is not applied to actual parsed AI response fields.

Integrate safe normalization at suitable response boundaries.

Rules:

- Apply only the unambiguous mapping already defined.
- Preserve English code-switching exactly, including `LINE`, `LINE Pay`, `Slack`, `API`, and product/technical names.
- Do not normalize Pinyin.
- Do not rewrite Vietnamese or English.
- Do not apply broad dictionary substitutions.
- Mainland lexical checks remain warnings, not unconditional rewrites.
- Do not fabricate Pinyin.
- Keep `Intl.Segmenter` fallback behavior.

Add tests on actual response normalization helpers and ensure only the intended Traditional Chinese fields are transformed.

## D3. Correct model capability behavior

Independent review found that when `/models` returns successfully but none of the configured models match the API key's supported `generateContent` methods, the code currently falls back to the entire configured model pool.

This is unsafe because a successful capability response is evidence, not a network failure.

Implement separate semantics:

- Successful `/models` response with supported configured models → return the intersection.
- Successful `/models` response with no supported configured model → return an explicit no-compatible-model result or typed error.
- Network/timeout/server failure → retain the approved safe network-error fallback behavior, without permanently disabling valid models.
- Key rotation/configuration changes invalidate relevant capability cache.
- Cache remains in-memory and keyed by SHA-256 fingerprint, never raw API key.
- Do not persist capability cache or credentials in SQLite.

Ensure `callGemini()` handles a no-compatible-model result safely and can continue to another available API key where appropriate. Do not silently make unsupported models appear supported.

Add tests for:

- Partial intersection.
- Empty intersection after successful response.
- Network failure.
- Timeout.
- TTL expiration.
- Cache invalidation after key/config change.
- Multiple keys where one has no compatible model but a later key does.

## D4. Diagnostics hardening

Retain the 50-entry in-memory ring buffer.

Ensure:

- Only allowlisted diagnostic fields are stored.
- Warning/error fields are bounded and contain codes/categories rather than raw payloads.
- No API key, Bearer token, auth header, prompt, user message, or raw response content is retained.
- Buffer is never persisted to SQLite or backups.
- Add a test passing deliberately sensitive extra object properties and confirm they are not retained.

---

# 7. Correction Group E — Dependency Audit, Tests & Ubuntu CI

## E1. Dependency vulnerability audit

The existing Package 3 Ubuntu CI log shows:

`9 vulnerabilities (6 moderate, 1 high, 2 critical)`

This must be investigated and documented.

Run:

`npm audit`

Also inspect:

`npm audit --json`

Requirements:

1. Identify each vulnerable package, severity, direct/transitive path, and fix availability.
2. Distinguish production/runtime dependencies from development-only dependencies.
3. Identify whether Expo SDK 57 / React Native compatibility is affected.
4. Apply only safe, non-breaking dependency updates when justified.
5. Do not run `npm audit fix --force`.
6. Do not blindly upgrade Expo, React Native, TypeScript, or major dependencies.
7. If a vulnerability cannot safely be fixed within Package 3, document the reason and residual risk.
8. Save a sanitized dependency audit report in the evidence branch.

Do not claim the application is free of vulnerabilities unless a new audit confirms this.

## E2. Reproducible automated tests

Extend the existing test system:

- `tests/package2_security_test.mjs`
- `tests/package3_learning_test.mjs`
- `tests/run_all_tests.mjs`
- `package.json`

Preserve the working Node `node:test` + `node:sqlite` approach.

Do not replace it with a heavyweight testing framework without a demonstrated need.

Add committed test cases for all correction groups:

**Identity and database**
- Full identity tuple.
- All 14-table synthetic migration fixture.
- Existing row preservation.
- Duplicate legacy preservation.
- Failed transaction rollback.
- Idempotency.
- No accidental data deletion.

**Offline quiz**
- Strict category matching.
- Same-scope/different-category rejection.
- Explicit category equivalence only.
- Self-check fallback.
- Zero Gemini calls through the real session-creation path.

**Status and FSRS**
- `review` vs `not_due` vs any retained legacy compatibility mapping.
- No false mastery.
- All rating paths.
- No duplicate submission.

**AI Chat**
- Phrase-role extraction.
- Dedicated column persistence.
- Reload and badge resolution.
- Legacy NULL behavior.

**AI**
- Actual API boundary validation with mock transport.
- Safe Traditional Chinese normalization.
- Model capability empty-intersection handling.
- Cache invalidation.
- Diagnostics sensitive-field exclusion.

Every test must be reproducible from the repository. Do not use temporary inline scripts as the sole evidence.

## E3. Ubuntu CI

Preserve `.github/workflows/test.yml` on `ubuntu-latest`.

The workflow must execute:

- `npm ci`
- `npm test`
- `npx tsc --noEmit`
- `npx expo-doctor`
- `npx expo config --type public`

If dependency updates are made, ensure the lockfile is committed and the CI uses the exact committed lockfile.

Do not trigger any macOS workflow or EAS Android build.

---

# 8. Academic Evidence & Submission Records

Academic evidence is a mandatory deliverable.

Update the existing evidence branch separately from code.

Known current evidence commit:

`6939b08585fd8e897bc7221781f3aa5d31413dd0`

Verify the latest remote head before writing.

## A. Archive the exact correction prompt

Create/update:

`docs/project-evidence/prompts/Package_3_Review_Corrections_Prompt.md`

Save this complete correction prompt verbatim.

Do not substitute a short scope summary.

## B. Update Package 3 implementation report

Update:

`docs/project-evidence/implementation/Package_3_Report.md`

Add a clearly separated section:

`Independent Review Findings & Corrections`

Record:

- Original review finding.
- Root cause.
- Code correction.
- Files changed.
- Relevant design decisions.
- Remaining limitations.

Do not erase the original Package 3 implementation history.

## C. Update Package 3 test report

Update:

`docs/project-evidence/testing/Package_3_Test_Report.md`

For each correction test, record:

- Test ID.
- Objective.
- Fixture/environment.
- Exact command.
- Expected result.
- Actual result.
- Exit code.
- Assertion/test count.
- PASS / FAIL / BLOCKED / NOT TESTED.

Distinguish:

- Unit tests.
- SQLite integration-style tests.
- Mocked API boundary tests.
- Ubuntu CI.
- Owner-reported physical-device testing.
- Physical-device testing not yet executed.

Do not call Node `node:sqlite` integration tests equivalent to Expo SQLite on iPhone/Android.

## D. Update architecture decisions

Update:

`docs/project-evidence/decisions/Architecture_Decisions.md`

Record relevant final corrections for:

- Vocabulary identity.
- Category-safe distractors.
- `review` vs `not_due` semantics.
- Phrase-role persistence.
- API response validation.
- Model capability filtering.
- Dependency audit decisions.

Keep the five-package structure unchanged:

- Package 1: WP-01.
- Package 2: WP-02.
- Package 3: WP-03 + WP-05.
- Package 4: WP-04 + WP-07.
- Package 5: WP-06 + WP-08.

## E. Correct traceability and evidence index

Update:

`docs/project-evidence/final-submission/Proposal_Traceability.md`

and

`docs/project-evidence/final-submission/Project_Evidence_Index.md`

Requirements:

- Package 3 code branch and corrected code SHA.
- Package 3 correction test report.
- Ubuntu CI run URL and conclusion.
- Corrected implementation/test evidence.
- Dependency audit record.
- Physical device status remains `NOT TESTED`.
- Package 4 and Package 5 remain `PLANNED`.
- No IPA/APK artifacts are claimed for Package 3.
- Package 2 iOS run `48338194124` must be documented as `BLOCKED` due to GitHub hosted macOS ARM64 runner acquisition failure, not `QUEUED`.
- Record the owner-approved final build policy.

## F. Preserve Package 1 owner evidence

Do not modify or downgrade the existing Package 1 device result:

- `T-P1-07`: owner-reported PASS.
- 11 functional iPhone scenarios confirmed satisfactory by the Product Owner.
- Minor UX polish deferred.
- Do not invent screenshots, exact device model, iOS version, or test duration.

## G. Preserve Package 2 evidence

Keep the Package 2 review corrections and security tests accurately represented:

- SHA-256 fingerprint-only quota ledger.
- Legacy plaintext quota-ledger scrub.
- SecureStore failure-safe behavior.
- GPU Bearer token persistence failure behavior.
- 8/8 Node security test groups.
- 7/7 Python GPU auth test groups.
- Historical `.env` credentials require owner rotation/revocation; Git history was not rewritten.
- Physical-device verification remains `NOT TESTED`.

---

# 9. Final Verification & Change Control

Execute in this order:

1. Verify latest code/evidence branch heads.
2. Audit existing correction targets.
3. Fix vocabulary identity and insertion behavior.
4. Fix category-safe offline distractors.
5. Correct status semantics and verify FSRS behavior.
6. Complete phrase-role persistence.
7. Integrate AI validators and safe Traditional Chinese normalization.
8. Fix model capability empty-intersection behavior.
9. Harden diagnostics.
10. Run dependency audit and apply only justified safe fixes.
11. Extend reproducible tests.
12. Run all tests and static checks.
13. Run secret scan.
14. Run Ubuntu CI.
15. Update academic evidence and traceability.
16. Commit and push code branch.
17. Update and push evidence branch.
18. Verify both final branch heads and all links.

Required verification commands:

`npm ci`

`npm test`

`python tests/test_gpu_auth.py`

`npx tsc --noEmit`

`npx expo-doctor`

`npx expo config --type public`

`npm audit`

`git ls-files .env`

Also run appropriate source scans for:

- `?key=`
- `EXPO_PUBLIC_GEMINI_API_KEY`
- Raw API key logging.
- Bearer token logging.
- Sensitive diagnostics persistence.

Record exact outputs and exit codes. Do not report PASS without actual evidence.

---

# 10. Final Deliverables & Stop Conditions

At completion, provide:

1. Summary of each independent review finding and its resolution.
2. Exact code files changed.
3. Database and learning-engine correctness decisions.
4. AI response validation and model-capability behavior.
5. Dependency audit details, fixes, and accepted residual risks.
6. Test matrix with exact commands, exit codes, and assertion counts.
7. Ubuntu GitHub Actions run URL and actual conclusion.
8. Latest Package 3 code commit SHA.
9. Latest evidence branch commit SHA.
10. Links to updated Package 3 reports, correction prompt archive, traceability matrix, and evidence index.
11. Any remaining BLOCKED, NOT TESTED, or deferred items.
12. Explicit confirmation that no iOS IPA or Android APK build was triggered.
13. Explicit confirmation that Package 4 and Package 5 have not started.

Do not mark Package 3 as fully accepted merely because CI passes. State `CORRECTIONS IMPLEMENTED — AWAITING INDEPENDENT REVIEW` until the Product Owner and reviewer approve it.

Stop after this correction pass.

Do not begin Package 4 automatically.
Do not merge into master.
Do not perform global UX polish.
Do not build IPA/APK.

Wait for Product Owner and independent reviewer acceptance.
