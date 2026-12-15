# DaiDai 2.0 — AI Remediation Test Plan & Verification Results

- **Verified Code Branch & Commit:** [`fix/ai-latency-field-suggestions-reliability`](https://github.com/Mincow271104/Daidai/tree/fix/ai-latency-field-suggestions-reliability) @ [`bbe91095b837626d1a3a1f9a72cda1995efeff8f`](https://github.com/Mincow271104/Daidai/commit/bbe91095b837626d1a3a1f9a72cda1995efeff8f)
- **Ubuntu CI Workflow Run:** [`49566190039`](https://github.com/Mincow271104/Daidai/actions/runs/49566190039) (`completed / success`, `1m08s`, `2026-12-15T14:42:18Z` – `14:43:26Z`)
- **Zero Code Changes After Verification:** Every check below passed on the exact source tree committed at `bbe9109`.

---

## 1. Automated Suite Summary (**`143 / 143` Unique Automated Assertions PASS**)

*Counting note:* `npm run test:sit` executes the standalone Stage E integration suite (`9` assertions), which is **also executed inside `npm test`** (`tests/run_all_tests.mjs`). Therefore, `9` is counted **once** in the unique total of `143` (`132` JS/Node + `11` Python).

| Gate / Command | Local Result (`bbe9109`) | GitHub CI (`49566190039`) | Assertions / Scope | Classification |
|---|---|---|---|---|
| `npm test` (`node tests/run_all_tests.mjs`) | **`PASS` (`exit 0`)** | **`PASS` (`success`)** | **15/15 suites, `132/132` assertions** *(see §2 breakdown)* | `AUTOMATED / MOCKED / NODE_SQLITE` |
| `npm run test:sit` | **`PASS` (`exit 0`)** | Included in `npm test` | `9/9` Stage E SIT cross-module flows *(overlap with `npm test`)* | `AUTOMATED / MOCKED / NODE_SQLITE` |
| `python tests/test_gpu_auth.py` | **`PASS` (`ALL_PASSED=7/7`)** | **`PASS` (`7/7`)** | `7/7` dormant GPU Bearer auth + fail-safe startup | `AUTOMATED` |
| `python tests/test_gpu_server_concurrency.py` | **`PASS` (`ALL_PASSED=4/4`)** | **`PASS` (`4/4`)** | `4/4` `/health` + lock serialization + cleanup | `AUTOMATED` |
| `npx tsc --noEmit` | **`PASS` (`exit 0`)** | **`PASS` (`success`)** | Full strict TypeScript compilation | `STATIC CHECK` |
| `npx expo-doctor` | **`PASS` (`21/21`)** | **`PASS` (`21/21`)** | Expo SDK 57 dependency & project checks | `STATIC CHECK` |
| `npx expo install --check` | **`PASS` (`Dependencies are up to date`)** | — | SDK 57 version alignment | `STATIC CHECK` |
| `npx expo config --type public` | **`PASS` (`exit 0`)** | **`PASS` (`success`)** | Resolved Expo public manifest | `STATIC CHECK` |
| `git diff --check` | **`PASS` (`exit 0`)** | — | Zero whitespace / conflict marker defects | `HYGIENE CHECK` |
| Diff + untracked secret scan (`106,360` diff bytes) | **`PASS` (`0` matches)** | — | Verified zero API keys/tokens in tracked diff or new source/test files | `SECURITY CHECK` |

---

## 2. Per-Suite Breakdown Inside `npm test` (`132 / 132`)

| # | Test File / Suite | Passed / Total | Coverage Highlights |
|---|---|---|---|
| 1 | Package 2 Security (`tests/package2_security_test.mjs`) | `8 / 8` | SHA-256 quota ledger, zero plaintext key persistence |
| 2 | Package 3 Learning & DB (`tests/package3_learning_test.mjs`) | `7 / 7` | Migrations v1–v3, FSRS due queries, 4-tuple dedup, offline quiz |
| 3 | Package 4 Speech & Conversation (`tests/package4_speech_conversation_test.mjs`) | `4 / 4` | Audio lifecycle, two-turn context, roleplay guards |
| 4 | Package 5 Analytics, Backup & Eval (`tests/package5_analytics_backup_eval_test.mjs`) | `4 / 4` | SHA-256 backup/restore, relevance feedback, eval dry-run |
| 5 | Stage E SIT Suite (`tests/sit/...`) | `9 / 9` | `SIT-01..08` + `SIT-06B` restore/streak/notification integration |
| 6 | UX-P1 Visual Foundation (`tests/ux_p1_foundation_test.mjs`) | `3 / 3` | Theme contrast, safe-area & settings readback helpers |
| 7 | Gemini Fallback Hardening (`tests/gemini_model_fallback_test.mjs`) | `7 / 7` | Authoritative pool catalog, capability discovery, fallback/cooldown |
| 8 | Bilingual B1 Foundation (`tests/bilingual_b1_foundation_test.mjs`) | `7 / 7` | Bilingual locale hydration & restore persistence |
| 9 | Bilingual B2 UI Localization (`tests/bilingual_b2_localization_test.mjs`) | `9 / 9` | 6-tab EN/VI strings, catalog & iOS permission strings |
| 10 | Bilingual B2 Final Hardening (`tests/bilingual_b2_final_hardening_test.mjs`) | `5 / 5` | Notification detail sync, mixed localizations, timestamp `0` |
| 11 | Bilingual B3 AI Localization (`tests/bilingual_b3_ai_localization_test.mjs`) | `8 / 8` | Prompt builder localization, cache split, Pass 2 snapshot |
| 12 | Bilingual B3 Final Hardening (`tests/bilingual_b3_final_hardening_test.mjs`) | `5 / 5` | H1 local-first gloss gate, H2 unaccented VI quiz comparison |
| 13 | Bilingual & Core Audit (`tests/bilingual_core_functionality_audit_test.mjs`) | `36 / 36` | `REC-01..18`, `LOC-01..10`, `AI-LOC-01..08` *(updated for controller module)* |
| 14 | Cloud-Only Audio Hardening (`tests/cloud_only_audio_optimization_test.mjs`) | `10 / 10` | `CORR-01..05` strict diagnostics, disclosure versioning, deadline abort |
| 15 | **AI Latency & Field Reliability (`tests/ai_latency_field_reliability_test.mjs`)** | **`10 / 10`** | **`T-REL-01` through `T-REL-10` (all new fixes below)** |

---

## 3. New Regression Cases (`T-REL-01` through `T-REL-10`)

| Test ID | Objective Verified (Automated / Mocked) | Result |
|---|---|---|
| **`T-REL-01`** | `suggestTerms()` applies `FIELD_TERM_SUGGESTIONS` (`9s`/`14s`/`4`), `thinkingLevel: 'minimal'`, `maxOutputTokens >= 2048` (`count >= 10`), and non-Hanzi `TERM_ITEM_SCHEMA.pinyin` description | **`PASS`** |
| **`T-REL-02`** | `suggestTerms()` strips safe parenthetical Hanzi in `pinyin`, rejects empty/invalid `pinyin` items cleanly, and returns valid partial batch without failing on 1 corrupted row | **`PASS`** |
| **`T-REL-03`** | `finishReason === 'MAX_TOKENS'` triggers at most `1` bounded retry inside shared deadline and raises `MAX_TOKENS_TRUNCATION` / clean failure without infinite looping | **`PASS`** |
| **`T-REL-04`** | `buildFieldExclusionWords()` ignores `communication` scope, keeps `prevBatch` & active-field terms first, and respects `<= 50` / `<= 1200` char caps | **`PASS`** |
| **`T-REL-05`** | `FieldSuggestionRequestManager` & cache obey `useIsFocused()` gate, `(fieldKey, lang)` isolation, 15m TTL expiry, manual Refresh bypass, and save-term eviction | **`PASS`** |
| **`T-REL-06`** | Rapid `Daily -> IT -> Daily`, slow resolution/rejection, pre-online abort, Cancel tap, and blur/unmount abort cleanly and never strand loading spinner | **`PASS`** |
| **`T-REL-07`** | Tightened `429` generic copy falls back to healthy Flash-Lite model; structured hard billing aborts cleanly; `AbortError` timeout sets cooldown only when `!signal?.aborted` | **`PASS`** |
| **`T-REL-08`** | Concurrent cold `/models` calls coalesce to 1 probe; persistent capability cache loads/clears cleanly under SHA-256 fingerprint keys (`cap_models:v1:<sha256>`) | **`PASS`** |
| **`T-REL-09`** | Reasoning Mode shares `32s` deadline (`Pass 1 <= 14s`), returns honest partial Pass 1 draft on Pass 2 timeout (`metadata.partial_reasoning = true`); WordContext/AnalyzeChunks/Roleplay profiles & offline Quests verified | **`PASS`** |
| **`T-REL-10`** | Sentinel privacy check confirms API keys, `?key=` query strings, transcripts, prompts, translations, URIs & raw error JSON never appear in `diagnostics.ts` or persisted cache | **`PASS`** |

---

## 4. Non-Automated Validation Status

| Check | Status | Details |
|---|---|---|
| **Workstation Bounded Live Probes (`2026-12-15`)** | `PASSED ON WORKSTATION BROADBAND` | Confirmed `suggestTerms('it')`, `suggestTerms('daily')`, `sendAiChatMessage('flash')`, and `explainWordInContext()` failover from timed-out/503 `3.5-flash-lite` to `flash-lite-latest` (`2,877 ms`) / `3.1-flash-lite` (`2,170 ms` & `1,154 ms`) with 14/14 valid terms. *Does NOT replace cellular 4G device tests.* |
| **Physical iPhone 4G/LTE & Android Retests (`PO-AI-FIX-01..13`)** | **`PENDING PRODUCT OWNER QA`** | Unsigned iOS IPA built cleanly (`49566475877`); requires Sideloadly/AltStore signing & physical-device testing by the Product Owner. |
