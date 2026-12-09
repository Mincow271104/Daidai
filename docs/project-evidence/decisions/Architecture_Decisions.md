# DaiDai 2.0 — Approved Architecture Decisions

These decisions were finalized during Rounds 1–3 of architecture review between the Project Owner, ChatGPT (Advisor), and Gemini Hydrogen 4:

1. **Preserve Existing Foundation:** Keep React Native, Expo SDK 57, TypeScript, React Navigation v7 (6-tab layout), Zustand, and SQLite (`expo-sqlite`). No unnecessary large refactoring or migration to Expo Router.
2. **Gemini BYOK as Primary AI Model:** Users supply their own Gemini API key. `cloudflare-worker/` remains dormant in the repository as a future optional prototype.
3. **Original 8 Work Packages vs. 5 Implementation Packages:** The Round 3 blueprint defines `WP-01` through `WP-08`. For semester execution and GitHub review, the Owner approved grouping them into five implementation Packages (documented in `architecture/WP_to_Package_Mapping.md`):
   - Package 1 (`WP-01`): App Foundation & Core Fixes
   - Package 2 (`WP-02`): Security, BYOK, SecureStore & Local GPU Auth
   - Package 3 (`WP-03` + `WP-05`): Database Migration, Automated Testing, AI Validation, FSRS & Offline Quiz
   - Package 4 (`WP-04` + `WP-07`): Speech Processing, Context-Aware Conversation & Roleplay
   - Package 5 (`WP-06` + `WP-08`): Learning Analytics, Vocabulary Backup, Pronunciation History & Final Evaluation
4. **No Unnecessary Large Refactoring:** Fix defects cleanly within existing service/screen/repository boundaries.
5. **Owner & Advisor Approval Gate:** Each Package must be committed to its own feature branch, verified, and explicitly approved by the Owner and ChatGPT before merging or starting the next Package. Package 1 functional iPhone tests passed (owner-reported); minor UX polish and Android APK remain deferred until Packages 1–5 complete.
6. **Package 2 Security Architecture Decisions (`57601e0`):**
   - **Per-Key SecureStore Layout:** Each Gemini API key is stored in its own `expo-secure-store` slot (`daidai_gemini_key_<id>`) alongside an ordered index (`daidai_gemini_key_index`), avoiding CSV size limits and preserving order/labels. Every write is verified via immediate readback; legacy SQLite keys are deleted only after verified migration, and migration failures never fall back to plaintext SQLite keys.
   - **Header-Only Gemini Auth:** All Gemini requests use the `x-goog-api-key` HTTP header (`generativelanguage.googleapis.com/v1beta/models/...`), removing URL `?key=` query strings and `EXPO_PUBLIC_GEMINI_API_KEY` client fallback.
   - **Local GPU Auth Proxy Awareness:** `server/gpu_server.py` enforces Bearer authentication whenever requests come from non-loopback IPs **or** carry forwarding/tunnel headers (`CF-Connecting-IP`, `X-Forwarded-For`, `X-Real-IP`, `Forwarded`, `X-Forwarded-Host`), preventing Cloudflare Tunnel traffic from bypassing auth over `127.0.0.1`. `load_or_create_bearer_token()` fails safely (`RuntimeError`) if persisting a newly generated token fails.
   - **SHA-256 Fingerprinted Quota Ledger (`b9a9b33`):** `src/services/quotaTracker.ts` keys `keyRecordsMap` and SQLite `gemini_quota_ledger` strictly by one-way SHA-256 fingerprints (`src/utils/keyFingerprint.ts`), never raw API keys, and sequences legacy ledger migration/scrubbing after SecureStore migration.
7. **Package 3 Database, Learning Engine, Testing & Deferred Build Policy (`4981cfc`):**
   - **Versioned SQLite Migrations (`src/database/migrations.ts`):** Uses `PRAGMA user_version` with transactional, idempotent v0 → v1 → v2 upgrades, preserving all 14 legacy tables, duplicate rows, and FSRS states while adding `phrase_role`, `distractors_json`, `normalized_key`, non-unique composite indexes, `pronunciation_attempts`, and Taiwan-corrected `offline_phrases` (`s_11` `金融卡` / `s_11b` `提款卡`).
   - **Shared Due Predicate & Explicit FSRS Ratings:** One shared SQL predicate (`src/database/dueQueries.ts`) drives uncapped `getDueVocabularyCount`, `getDueVocabulary`, `QuestScreen`, and `VocabScreen`. FSRS ratings (`Again/Hard/Good/Easy`) are explicit user/outcome selections rather than response-speed heuristics.
   - **Offline-First Quiz & Fallback:** Saved vocabulary review runs with zero Gemini calls (`src/services/offlineQuiz.ts`), falling back to `self_check` flashcards when `< 2` valid distractors exist and guaranteeing 2-chunk reorder swaps.
   - **Automated Testing & CI Choice:** Uses Node built-in `node:test` + real in-memory `node:sqlite` (`DatabaseSync`) via `npm test`, with `.github/workflows/test.yml` running on `ubuntu-latest` (Node 22).
   - **Deferred Native Build Policy:** Following the GitHub `macos-26` runner capacity failure (`48338194124`, no IPA artifact produced), native IPA (`build-ios.yml`) and EAS Android APK builds are deferred until Packages 1–5 and consolidated UX polish complete.

8. **Package 3 Review Correction Decisions (`feature/package-3-database-learning` @ `ff55094`)**
   - **Strict 4-Tuple Vocabulary Identity:** `termExistsWithDb()` and `insertVocabularyWithDb()` require all 4 fields `(scope, kind, normalized_key, tw_traditional)` (never `OR` matching), preserving existing row IDs and FSRS progress on duplicates and adding non-unique `idx_vocab_identity_tw`.
   - **Category-Safe Offline Distractors:** `collectLocalDistractors()` enforces strict category matching + explicit `CATEGORY_EQUIVALENCE_GROUPS` and rejects cross-category cached distractors instead of scope-only matching.
   - **`review` / `not_due` Status Semantics:** Replaced `'mastered'` with `'not_due'` in `buildStatusCaseSql()` and UI labels (`'Chưa đến hạn'`), keeping `mastered` only as a compatibility alias for `notDue` in `getTotalStats()`.
   - **API Boundary Validation, Capability Semantics & Diagnostics:** Integrated `validators.ts` and `normalizeSafeTraditionalCjk()` at `api.ts` boundaries; HTTP 200 `/models` empty intersection returns `compatible: false` instead of unsafe model fallback; `recordDiagnostic()` enforces an allowlisted object with bounded `guardrailWarnings`/`errorCategory`.
   - **`npm audit` Residual Risk Acceptance:** Resolved all critical and high advisories via safe `npm audit fix` (4 packages updated); retained 5 moderate transitive advisories (`minimatch` via `@expo/fingerprint`/`expo@~57.0.34` and `uuid` via dev-only `@expo/ngrok`) to avoid breaking Expo SDK 57 compatibility.

9. **Package 3 Final Correction Pass Decisions (`feature/package-3-database-learning` @ `e4363ce`)**
   - **Canonical `tw_traditional` & 4-Tuple Identity:** Removed all `tw_term` identity fallback and empty-`tw_traditional` guessing; missing `tw_traditional` returns `null` rather than creating false-positive identity matches.
   - **Database Schema Version 3:** Added transactional, idempotent `migrateV2ToV3()` creating non-unique `idx_vocab_identity_tw` (`LATEST_SCHEMA_VERSION = 3`) so existing `user_version = 2` databases upgrade cleanly.
   - **Conservative Category Equivalence & Cache Rejection:** Removed `'other'` from `CATEGORY_EQUIVALENCE_GROUPS`; `validateDistractorCache()` rejects entries with missing/empty/incompatible `category` whenever `expectedCategory` is known.
   - **Flash/Reasoning AI Validation & Mixed-Language Preservation:** Integrated `validateVocabTerm()` in `suggestTerms()` and `validateAiChatResponse()` in both Flash and Reasoning `sendAiChatMessage()` paths; removed `/\b[a-zA-Z]+\b/g` from `cleanChineseSentence()` so `LINE Pay`, `Slack`, and `API` code-switching is preserved while Pinyin and Vietnamese/English fields remain untouched.
   - **Dependency Residual-Risk Acceptance:** Confirmed 5 moderate transitive advisories (`GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4`, `GHSA-w5hq-g745-h8pq`, `npm audit` exit `1`) are non-blocking build/dev-tooling dependencies and must not be fixed via `--force` Expo SDK downgrades.
