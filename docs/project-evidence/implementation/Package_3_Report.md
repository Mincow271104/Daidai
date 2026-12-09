# DaiDai 2.0 — Package 3 Implementation Report: Database, Automated Testing & Offline-First Learning Engine

**Public Academic Baseline:** [FINAL_PROJECT_PROPOSAL_PUBLIC.md](../final-submission/FINAL_PROJECT_PROPOSAL_PUBLIC.md) (§2.1, §2.3, §3.3, §4, §5, §7 Risk 2)  
**Proposal Traceability:** [Proposal_Traceability.md](../final-submission/Proposal_Traceability.md)  
**Code Branch:** `feature/package-3-database-learning` (branched from `feature/package-2-ai-security` @ `b9a9b331e27a8d05bb35de19ca3f6b2a550a9c69`)  
**Code Commit SHA (Initial):** [`4981cfcfa2fb65ddaf486e2f07e8852b504bfda6`](https://github.com/Mincow271104/Daidai/commit/4981cfcfa2fb65ddaf486e2f07e8852b504bfda6) (Ubuntu CI [`48345242879`](https://github.com/Mincow271104/Daidai/actions/runs/48345242879))  
**Code Commit SHA (Review Corrections):** [`ff55094d9a0b8ba3d2b9ed440069e77e2cb0d125`](https://github.com/Mincow271104/Daidai/commit/ff55094d9a0b8ba3d2b9ed440069e77e2cb0d125)  
**Latest Ubuntu CI Run:** [`48350849674`](https://github.com/Mincow271104/Daidai/actions/runs/48350849674) (`completed`, `success`, 33s)

**Review Status:** `CORRECTIONS IMPLEMENTED — AWAITING INDEPENDENT REVIEW`

---

## 1. Change Record (Problem, Approach, Files, Outcome, Risks)

### A. Versioned SQLite Migration System (`src/database/migrations.ts`, `src/database/schema.ts`)
- **Problem Addressed:** `schema.ts` relied on ad-hoc `try/catch` `ALTER TABLE` blocks without `PRAGMA user_version` tracking, risking silent partial failures on legacy databases and lacking `phrase_role`, `distractors_json`, `normalized_key`, composite indexes, and `pronunciation_attempts`.
- **Technical Approach & Rationale:** Implemented `runMigrations(db: MigrationDbAdapter)` using `PRAGMA user_version` with transactional, idempotent upgrades:
  - **v0 → v1:** Creates missing baseline 14 tables, inspects `PRAGMA table_info` for legacy columns, safely normalizes defaults and `d_` domain topic prefixes, fixes FSRS `state=0, stability=0` difficulty invariants, and sets `PRAGMA user_version = 1` only on commit.
  - **v1 → v2:** Adds nullable `ai_chat_messages.phrase_role`, `vocabulary.distractors_json`, and `vocabulary.normalized_key`; deterministically backfills `normalized_key` without deleting legacy duplicates; creates non-unique `idx_vocab_identity` (`scope, kind, normalized_key`) and `idx_vocab_scope_topic` (`scope, topic`); creates `pronunciation_attempts` with `FOREIGN KEY (vocab_id) REFERENCES vocabulary(id) ON DELETE CASCADE`; and updates `offline_phrases` (`s_11` → `我想辦金融卡。`, `s_11b` → `我想辦提款卡。` in `src/constants/offlinePhrases.ts`).
- **Outcome:** Verified against real SQLite (`node:sqlite` `DatabaseSync` `:memory:`) across fresh, partial v0, duplicate-containing, idempotent, and rollback-on-failure fixtures.

### B. Vocabulary Identity, `phrase_role` & Shared FSRS Due Predicate (`src/utils/vocabNormalize.ts`, `src/database/dueQueries.ts`, `src/database/repository.ts`)
- **Vocabulary Identity:** Added `normalizeVocabularyKey()` (NFKC, lowercase, punctuation strip, whitespace collapse). `insertVocabulary()` and `termExistsWithDb()` enforce `(scope, kind, normalized_key, tw_traditional)` identity without global unique SQL constraints.
- **`phrase_role` Persistence:** `insertAiChatMessage()` and `getAiChatMessages()` persist and restore nullable `phrase_role` (`NULL` preserved for legacy rows).
- **Shared FSRS Due Predicate:** Extracted `DUE_PREDICATE_SQL` (`COALESCE(f.next_review, 0) <= ? OR latest quest_history.is_correct = 0`) in `src/database/dueQueries.ts`. Updated `getDueVocabularyCount()` (uncapped), `getDueVocabulary(limit, scope)`, `getAllVocabulary()`, and `getTotalStats()` so `QuestScreen` and `VocabScreen` share identical due semantics.

### C. FSRS-5 Explicit Rating Flow (`src/services/fsrs.ts`, `src/components/QuestCard.tsx`, `src/screens/QuestScreen.tsx`)
- Replaced speed-based rating (`timeTakenMs < 5000 ? Easy : Good`) with explicit `UserFsrsRating` (`again` / `hard` / `good` / `easy`) mapped directly to `ts-fsrs` `Grade` (`Rating.Again/Hard/Good/Easy`).
- Wrong answers and timeouts auto-record `Again`; correct answers display a one-tap `Khó` / `Tốt (Tiếp)` / `Dễ` bar; `submittedRef` prevents double submission.

### D. Offline-First Quiz Engine, Self-Check & 2-Chunk Reorder (`src/services/offlineQuiz.ts`, `src/screens/QuestScreen.tsx`, `src/services/api.ts`)
- `QuestScreen` now runs saved communication and domain review via `buildOfflineCommunicationQuests()` and `buildOfflineDomainQuests()` with **zero Gemini API calls**.
- Uses versioned `vocabulary.distractors_json`, same-category/scope saved vocabulary, and category-matched fallback pools (preventing IT cross-contamination into unrelated categories). Falls back to Flashcard Self-Check (`kind: 'self_check'`) when `< 2` valid distractors exist.
- `shuffleReorderChunks()` guarantees 2 distinct chunks always swap (`!==` original), rejects identical chunks (`self_check` fallback), and guarantees `>= 3` chunks differ from original order.

### E. AI Validators, Taiwan Guardrails, Model Capabilities & 50-Entry Diagnostics
- **`src/services/validators.ts`:** Strict runtime structure validation for translation, vocab term, quest, and AI chat JSON payloads without fabricating missing fields.
- **`src/services/guardrails.ts`:** Safe unambiguous Simplified-to-Traditional normalization preserving `LINE Pay` / `Slack` / `API`, Mainland lexical soft warnings, Pinyin alignment heuristic (no Pinyin fabrication), and `Intl.Segmenter` + deterministic fallback.
- **`src/services/modelCapabilities.ts`:** Fingerprinted in-memory TTL cache for `/models` `generateContent` capabilities with safe network-error fallback and cache invalidation.
- **`src/services/diagnostics.ts`:** 50-entry in-memory ring buffer excluding credentials, auth headers, prompts, and user messages.

### F. Automated Testing Baseline & Ubuntu CI (`package.json`, `tests/`, `.github/workflows/test.yml`)
- **Framework Rationale:** Chose Node.js built-in `node:test` + `node:sqlite` (`DatabaseSync`) via `npm test` (`tests/run_all_tests.mjs`) with zero extra third-party dependencies, avoiding Jest/Babel/Expo SDK 57 compatibility churn while testing real SQLite behavior and compiled TypeScript modules.
- **Ubuntu CI:** Added `.github/workflows/test.yml` (`ubuntu-latest`, Node 22, `npm ci`, `npm test`, `npx tsc --noEmit`, `npx expo-doctor`, `npx expo config --type public`).

---

## 2. Limitations & Deferred Items
- **Final Builds & Device Testing Policy:** Per the owner-approved build policy (following GitHub `macos-26` ARM64 capacity failure on Run `48338194124`, where no IPA artifact was generated), no `build-ios.yml` or EAS Android APK builds were triggered in Package 3. Physical iPhone/Android runtime testing of Package 3 (`T-P3-07`) remains **NOT TESTED** until Packages 1–5 and consolidated UX polish complete.
- **Packages 4 & 5:** `PLANNED` (not started).

---

## 3. Independent Review Findings & Corrections (Groups A–E)

Following independent source-level review of commit `4981cfc`, five correction groups were implemented in commit [`ff55094d9a0b8ba3d2b9ed440069e77e2cb0d125`](https://github.com/Mincow271104/Daidai/commit/ff55094d9a0b8ba3d2b9ed440069e77e2cb0d125):

### Group A — Vocabulary Identity & Migration Integrity
- **A1 (4-Tuple Identity Predicate):** `termExistsWithDb()` in `src/database/dueQueries.ts` previously matched on `normalized_key OR tw_traditional`. Corrected to require the full 4-tuple `(scope, kind, normalized_key, tw_traditional)` (and `(scope, kind, normalized_key)` only when `twTraditional` is omitted by a legacy caller — never `OR` matching). Added `findVocabularyByIdentityWithDb()` and transactional `insertVocabularyWithDb()` (`src/database/dueQueries.ts`, `src/database/repository.ts`) so duplicate saves preserve the existing row `id` and `fsrs_state`. Updated `DialogueModal.tsx`, `ConversationScreen.tsx`, and `HomeScreen.tsx` to pass `twTraditional` and `scope`.
- **A2 (Identity Index):** Added non-unique index `idx_vocab_identity_tw ON vocabulary(scope, kind, normalized_key, tw_traditional)` in `src/database/migrations.ts` while preserving legacy duplicate rows.

### Group B — Offline Quiz Category Safety & FSRS Status Semantics
- **B1/B2 (Category-Safe Distractors):** Removed scope-only matching from `collectLocalDistractors()` in `src/services/offlineQuiz.ts`. Enforced strict category matching (`normalizeCategoryKey()`), explicit `CATEGORY_EQUIVALENCE_GROUPS` (`daily`/`general`/`communication`/`other`), and rejection of cross-category cached `distractors_json` entries.
- **B3/B4 (`review` / `not_due` Semantics & UI Labels):** Replaced `'mastered'` with `'not_due'` in `buildStatusCaseSql()` (`src/database/dueQueries.ts`, `src/types/index.ts`), kept `mastered` in `getTotalStats()` only as a documented compatibility alias for `notDue`, and updated `VocabScreen.tsx` and `QuestScreen.tsx` labels (`'Chưa đến hạn'`, `'Tiến độ ôn tập'`).

### Group C — `phrase_role` End-to-End Persistence
- Added `VALID_PHRASE_ROLES`, `isValidPhraseRole()`, and `extractValidPhraseRole()` in `src/utils/aiChatUi.ts`, and wired `AiChatScreen.tsx` to extract and pass `phrase_role` into `insertAiChatMessage()` so valid roles persist and reload from SQLite while invalid/missing values remain `NULL`.

### Group D — AI Validators, S2T Normalization, Capabilities & Diagnostics
- **D1/D2 (API Boundary Integration):** Integrated `validateTranslationResponse()`, `validateAiChatResponse()`, `validateAiQuest()`, and `normalizeSafeTraditionalCjk()` directly at `sendAiChatMessage`, `translateInstantFirstPass`, `generateQuests`, and `generateSentenceQuests` in `src/services/api.ts`. Added `setGeminiFetchOverrideForTest()` for deterministic boundary tests.
- **D3 (Empty Capability Intersection):** `getCompatibleModels()` in `src/services/modelCapabilities.ts` now returns `{ models, compatible, fromNetworkFallback }`; HTTP 200 responses with zero intersection return `compatible: false` rather than falling back to unsafe models, handled cleanly in `callGemini()`.
- **D4 (Diagnostics Sanitization):** `recordDiagnostic()` in `src/services/diagnostics.ts` now constructs a strict allowlisted object with bounded `guardrailWarnings` (max 10 codes, 64 chars) and `errorCategory` (max 64 chars), dropping unrecognized keys.

### Group E — Dependency Audit, Expanded Test Suite & CI
- **E1 (`npm audit` & Safe `npm audit fix`):** Pre-fix `npm audit --json` reported 9 vulnerabilities (2 critical `cross-spawn`/`shell-quote`, 1 high `ws`, 6 moderate). Running `npm audit fix` (without `--force`) updated 4 packages in `package-lock.json` and resolved all critical and high issues. Post-fix `npm audit --json` reports 5 moderate residual vulnerabilities (`minimatch` via `@expo/fingerprint` -> `expo@~57.0.34`, where `--force` would downgrade to `expo@52.0.49` and break SDK 57; and `uuid` via dev-only `@expo/ngrok`). Residual moderate advisories are documented as accepted risk.
- **E2/E3 (Expanded Tests & Ubuntu CI):** Extended `tests/package3_learning_test.mjs` to 7 test cases covering 14-table migrations, 4-tuple identity, `not_due` vs `review`, category-safe offline distractors with mocked `fetch`, `phrase_role` end-to-end persistence, D1–D4 API boundary validation/capability/diagnostics checks, and FSRS/2-chunk reorder invariants. Ubuntu CI Run [`48350849674`](https://github.com/Mincow271104/Daidai/actions/runs/48350849674) passed in 33s.
