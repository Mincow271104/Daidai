# DaiDai 2.0 — Final Consolidated Architecture Blueprint (Round 3)

> **Status:** Final Technical Blueprint for Collaborative Sign-Off (ChatGPT + Project Owner).  
> **Restriction:** Read-only consolidation. No code modified, no dependencies installed, no migrations executed, no commits created.

---

## 1. Final Architecture Summary

DaiDai 2.0 preserves the existing **React Native (`0.86.3`), Expo (`~57.0.27`), TypeScript (`~6.0.3`), React Navigation (`@react-navigation/bottom-tabs` v7), Zustand (`5.0.15`), SQLite (`expo-sqlite`), and FSRS-5 (`ts-fsrs`)** foundation. Rather than rewriting the app or introducing complex server authentication, DaiDai 2.0 hardens the existing prototype into a cross-platform (iOS + Android APK) Taiwanese Mandarin learning ecosystem with:

- **Primary AI Access (BYOK):** User-supplied Gemini API keys stored individually in `expo-secure-store`, transmitted via the `x-goog-api-key` HTTP header behind a thin `AiTransport` abstraction (`DirectGeminiTransport`). [cloudflare-worker/src/index.ts](file:///e:/UCHIMI/DAIDAI/daidai-app/cloudflare-worker/src/index.ts) remains documented as a dormant future proxy (`WorkerProxyTransport`).
- **Authenticated Optional Local Speech Server:** [gpu_server.py](file:///e:/UCHIMI/DAIDAI/daidai-app/server/gpu_server.py) (FastAPI + Faster-Whisper + OpenCC `s2twp`) remains optional, runs Whisper off the async event loop (`asyncio.to_thread` + lock), and enforces persistent Bearer token authentication on all LAN/Wi-Fi and public Cloudflare Tunnel connections (with localhost no-auth permitted only for local dev).
- **Backward-Compatible SQLite & FSRS-5:** Versioned, idempotent, transactional migrations (`PRAGMA user_version`) preserve all 14 existing tables and partially migrated legacy databases, unify FSRS due predicates across screens, enable offline-capable quizzes via cached distractors and fallback flashcards, and move away from speed-only FSRS ratings to a streamlined `Again` (auto on error) + `Hard / Good / Easy` bar on correct answers.
- **Verified Guardrails & Automated Testing:** Context-safe Taiwanese linguistic validation (distinguishing safe normalization from heuristic warnings), deterministic unit/DB/Python tests in CI, and an opt-in live AI regression CLI runner.

---

## 2. Final Architecture Diagram

```mermaid
flowchart TD
    subgraph Client["DaiDai Mobile Client (Expo SDK 57 + React Navigation Tabs)"]
        UI["6-Tab UI + Modals\n(Conversation, AiChat, Home, Vocab, Quests, Field + Analytics)"]
        Stores["Zustand Stores\n(fieldStore hydrated at boot, vocabStore, networkStore, mascotStore)"]
        Learn["Learning & FSRS Domain\n- FSRS-5 (Auto-Again | Hard/Good/Easy)\n- Offline Distractor Cache + Flashcard Fallback\n- Analytics & Rule-Based Recommendations"]
        Speech["Speech Capture & Playback\n- useRecorder (validated preset, native/VAD cap, cleanup)\n- expo-speech (zh-TW) + Temp File Cleaner"]
        AI["Thin AI Service Facade\n- Prompts & Schemas (centralized model config)\n- Strict Schema Validator & Taiwan Guardrails\n- HTTP Instrumentation & 50-item In-Memory Diag Buffer"]
        Transport["AiTransport Interface\n[Primary] DirectGeminiTransport (BYOK)\n[Dormant] WorkerProxyTransport"]
        Sec["expo-secure-store\n(1 entry per Gemini key + Local GPU Bearer token)"]
        DB[("SQLite WAL + FK (daidai.db)\nVersioned PRAGMA user_version Migrations\n14 Existing Tables + pronunciation_attempts")]
    end

    subgraph LocalGPU["Optional Local Speech Server (server/gpu_server.py)"]
        FastAPI["FastAPI + Persistent Bearer Auth\n(LAN/Tunnel required; localhost optional)\nasyncio.to_thread + Lock"]
        Whisper["Faster-Whisper large-v3-turbo\n+ OpenCC s2twp + Safe Field Prompts"]
    end

    subgraph Cloud["External Services"]
        Gemini["Google Gemini REST API\n(x-goog-api-key header)"]
        Worker["Cloudflare Worker\n(Dormant Prototype — Future Auth Proxy)"]
    end

    UI --> Stores --> DB
    UI --> Learn <--> DB
    UI --> Speech
    UI --> AI
    Speech -->|"1. Parallel Probe + Bearer Token"| FastAPI --> Whisper
    Speech -->|"2. Cloud Multimodal Fallback"| AI
    AI --> Transport
    Sec --> Transport
    Sec --> Speech
    Transport -->|"BYOK Primary"| Gemini
    Transport -.->|"Future Authenticated Mode"| Worker -.-> Gemini
```

---

## 3. Module Boundaries and Responsibilities

Existing screen and service import paths (`src/services/api.ts`, `src/database/repository.ts`) are preserved via barrel re-exports during incremental refactoring so critical bugs can be fixed first without blocking on a full file split.

| Domain | Modules | Responsibilities & Boundaries |
| :--- | :--- | :--- |
| **Navigation & Boot** | [App.tsx](file:///e:/UCHIMI/DAIDAI/daidai-app/App.tsx), [fieldStore.ts](file:///e:/UCHIMI/DAIDAI/daidai-app/src/store/fieldStore.ts), [notifications.ts](file:///e:/UCHIMI/DAIDAI/daidai-app/src/services/notifications.ts) | `@react-navigation/bottom-tabs` with `navigationRef` for notification deep-linking; boot-time `useFieldStore.load()`, DB init, legacy credential migration, and `quest_time` reading. |
| **AI Transport & Instrumentation** | `src/services/ai/transport.ts`, `client.ts`, `models.ts`, [quotaTracker.ts](file:///e:/UCHIMI/DAIDAI/daidai-app/src/services/quotaTracker.ts), `diagnostics.ts` | `AiTransport` interface (`DirectGeminiTransport` active; `WorkerProxyTransport` dormant). Non-mutating model config copy, `/models` availability validation/capability cache, unified outbound HTTP instrumentation, and 50-entry non-sensitive in-memory debug buffer. |
| **AI Prompts, Schemas & Guardrails** | `src/services/ai/prompts.ts`, `schemas.ts`, `validators.ts`, `taiwanGuard.ts` | Centralized schemas, strict post-parse runtime validation, safe CJK space normalization (preserving ASCII code-switches), unambiguous Simplified cleanup, context-aware Mainland/Pinyin heuristic warnings. |
| **AI Feature Services** | `chatService.ts`, `analysisService.ts`, `conversationService.ts`, `questGenerator.ts` (re-exported via [api.ts](file:///e:/UCHIMI/DAIDAI/daidai-app/src/services/api.ts)) | Flash/Reasoning chat, text/audio analysis, 2-turn context-aware live translation + register, roleplay generation + summary, distractor generation. |
| **Speech Pipeline** | [useRecorder.ts](file:///e:/UCHIMI/DAIDAI/daidai-app/src/hooks/useRecorder.ts), `src/services/speech/localServer.ts`, `sttService.ts`, [speak.ts](file:///e:/UCHIMI/DAIDAI/daidai-app/src/utils/speak.ts) | Device-validated recording preset + `forDuration` / VAD cutoff + unmount stop + temp file cleanup; parallel local GPU probe (no hardcoded LAN IPs) with 30s negative cache; `zh-TW` TTS with voice-availability warning. |
| **Database & Migrations** | [schema.ts](file:///e:/UCHIMI/DAIDAI/daidai-app/src/database/schema.ts), `migrations.ts`, domain repos (`vocabRepo.ts`, `fsrsRepo.ts`, `chatRepo.ts`, `conversationRepo.ts`, `analyticsRepo.ts`, `backupRepo.ts`) via [repository.ts](file:///e:/UCHIMI/DAIDAI/daidai-app/src/database/repository.ts) | Atomic `PRAGMA user_version` migrations, unified FSRS due predicate, indexed composite vocab deduplication, analytics queries, checksummed backup/restore. |
| **Learning & Evaluation** | [fsrs.ts](file:///e:/UCHIMI/DAIDAI/daidai-app/src/services/fsrs.ts), [similarity.ts](file:///e:/UCHIMI/DAIDAI/daidai-app/src/utils/similarity.ts), [pinyin.ts](file:///e:/UCHIMI/DAIDAI/daidai-app/src/utils/pinyin.ts) | 4-rating FSRS-5 scheduler (`Again`/`Hard`/`Good`/`Easy`), ASR-comparison pronunciation scoring, Pinyin syllable segmentation. |

---

## 4. Confirmed Data and Request Flows

1. **AI Request & Instrumentation Flow:**
   Screen / Service → Check `ai_cache` (`0ms`) → Build prompt & schema → `AiTransport.generateJson()` → Read active key from `SecureStore` key manager → Single HTTP instrumentation wrapper logs **logical call**, **outbound HTTP attempt**, **model-specific attempt**, **config-retry (400)**, **429 rate-limit cooldown**, or **pre-response network failure** → Parse JSON → Run strict schema validator (reject truncated/malformed objects) → Run Taiwan Guardrails (safe auto-normalize + attach `warnings[]`) → Write cache / update in-memory diagnostics → Render UI.
2. **Speech-to-Text Flow:**
   `useRecorder` (validated preset, VAD `-38 dB` / `1500ms` silence + max duration guard) → Check `hasSpoken` → Probe configured local GPU `/health` (parallel, `600ms`, 30s negative cache) → If ready: `POST /transcribe` with `Authorization: Bearer <token>` (`asyncio.to_thread` + GPU lock + OpenCC `s2twp`) → Else: Base64 upload to `DirectGeminiTransport` → Delete temp `.m4a` in `finally` (except `NativeFeedbackModal`, which uses `directory: 'document'`).
3. **Live Conversation Flow:**
   `ConversationScreen` (`Polite` vs `Casual` register) → STT → `offline_phrases` lookup (when no recent context) → `translateInstantFirstPass()` with max 2 previous turns (if `< 5 min` old) and context-scoped cache key → `insertConversationMessage()` (single `turn_count` increment) → Background Pass 2 (`analyzeBackgroundSecondPass`) persists `chunks`, `terms`, `natural_note` via `UPDATE conversation_messages`.
4. **FSRS Review & Offline Quiz Flow:**
   `QuestScreen` & `VocabScreen` share identical due predicate (`fsrs_state.next_review <= now` OR latest `quest_history.is_correct = 0`) → `getDueVocabularyCount(scope)` shows exact count; `getDueVocabulary(limit, scope)` loads session → Domain quizzes read `vocabulary.distractors_json` first, falling back to category-matched offline pools or Flashcard Self-Check when `< 2` distractors exist → `QuestCard` auto-records `Again` on wrong/timeout, or presents `Hard / Good / Easy` advance bar on correct answer → `fsrs.ts` updates `fsrs_state` + `quest_history`.

---

## 5. Final Security Model

### 5.1 Git History Exposure Finding (Action Required in WP-02)
- Inspection of `git log` inside `e:\UCHIMI\DAIDAI\daidai-app\.git` revealed prior commits referencing `.env` and embedded keys before later security cleanup commits (`287cf20`, `7420c12`, `84880e2`, `3bffaa7`).
- **Required action:** Conduct a dedicated secret-exposure audit of Git history in `WP-02` (rotate/revoke any keys ever committed to history in Google AI Studio and rewrite/scrub history with `git filter-repo` if the repository remains public, without printing credential values).
- **`.env` remediation:** Remove `EXPO_PUBLIC_GEMINI_API_KEY` reads from [src/services/api.ts#L77](file:///e:/UCHIMI/DAIDAI/daidai-app/src/services/api.ts#L77) completely, stop tracking `.env` (`git rm --cached`), and replace it with an untracked `.env.example` documenting only optional dev settings.

### 5.2 BYOK Onboarding & Google 2026 Authorization API Key Guidance
- Per current official Gemini API documentation (`gemini-api-guides/api-key.md`), **starting May 28, 2026, Google AI Studio creates Authorization (auth) keys by default** (bound to a service account, restricted to the Generative Language API, with fast leaked-key enforcement), and **the Gemini API rejects unrestricted standard keys**.
- `ApiKeySettingsModal` onboarding and `testGeminiApiKey()` error handling must:
  - Guide users to create a new **Authorization API key** (or explicitly Gemini-restricted key) in Google AI Studio.
  - Detect 403/unrestricted-key rejection messages clearly and instruct users how to switch/restrict their key.
  - Explicitly document in academic deliverables that **BYOK protects against shared-key exposure in the APK, but is NOT equivalent to production-grade server-side secret protection** (device owners can still inspect their own key in memory/network on a compromised device).

### 5.3 SecureStore Per-Key Design & Header Transmission
- Store each user key in its own `expo-secure-store` entry (e.g., `daidai_gemini_key_<id>`) alongside an ordered key-index manifest (`daidai_gemini_key_index`), preserving user-defined key order and rotation without arbitrary 5-key or 2 KB CSV limits.
- Send keys strictly via the `x-goog-api-key` HTTP header (verified supported by official Gemini REST docs), never in URL query strings, logs, diagnostics, backups, or screenshots.
- **Migration safety:** During legacy SQLite-to-SecureStore migration, write each key to `SecureStore`, read back and verify equality, handle native `SecureStore` exceptions gracefully, clear `app_settings.gemini_keys` **only after** full verification, preserve legacy SQLite keys if migration fails (retrying on next launch), and **never** fall back to writing new user keys in plaintext SQLite.

### 5.4 Local GPU Server & Dormant Worker Boundaries
- **Local GPU (`gpu_server.py`):** Maintain persistent token config (e.g., `server/.server_config.json`, gitignored, storing a `secrets.token_urlsafe(24)` token). Localhost (`127.0.0.1` / `::1`) may permit `--allow-local-noauth` for dev; **all LAN/Wi-Fi and `--public` Cloudflare Tunnel requests require `Authorization: Bearer <token>`** (validated via constant-time `hmac.compare_digest`). App pairs once and saves the token in `SecureStore`.
- **Cloudflare Worker:** Kept dormant in `cloudflare-worker/`. No static app-wide secret is ever embedded in the APK.

---

## 6. Database Migration Plan (`PRAGMA user_version`)

All existing data in `daidai.db` is preserved using SQLite's `PRAGMA user_version` wrapped in atomic `withTransactionAsync()` blocks:

| Version Step | Target State & Operations | Safety & Idempotency Rules |
| :--- | :--- | :--- |
| **v0 → v1 (Baseline)** | Inspect `PRAGMA table_info` for `vocabulary`, `conversation_messages`, `user_topics`, `ai_chat_messages`; apply any missing legacy columns (`vi`, `scope`, `kind`, `topic`, `chunks`, `natural_*`, `terms`, `field`, `tw`, `metadata`) and normalize `NULL` defaults. | Handles partially upgraded legacy DBs safely where `user_version` was never set; runs inside one transaction before setting `PRAGMA user_version = 1`. |
| **v1 → v2 (DaiDai 2.0)** | 1. `ai_chat_messages`: add `phrase_role TEXT` (if absent).<br>2. `vocabulary`: add `distractors_json TEXT` and `normalized_key TEXT` (if absent); backfill `normalized_key` in JS/SQL.<br>3. Create **non-unique** composite index `idx_vocab_identity ON vocabulary(scope, kind, normalized_key)` and `idx_vocab_scope_topic ON vocabulary(scope, topic)`.<br>4. Create `pronunciation_attempts` table (`id`, `vocab_id`, `target_tw`, `transcribed_tw`, `stt_source`, `score`, `radar_json`, `created_at`).<br>5. Seed `offline_phrases` inside one transaction (fixing `s_11` `銀行卡` → `金融卡 / 提款卡`). | **No global unique index** on `normalized_key` (avoids crashing existing DBs with duplicates or valid cross-scope entries). Deduplication uses composite identity `(scope, kind, normalized_term, tw_traditional)` in app/import logic. `PRAGMA user_version = 2` is set **only** after all steps commit. |

**Shared Due Predicate (No New Columns Needed):**
```sql
WHERE (
  f.next_review <= ?
  OR (
    SELECT q.is_correct FROM quest_history q
    WHERE q.vocab_id = v.id
    ORDER BY q.completed_at DESC LIMIT 1
  ) = 0
)
```
Used identically by `getDueVocabularyCount(scope)` (uncapped `COUNT(*)`), `getDueVocabulary(limit, scope)` (session batch), and `VocabScreen` `"Cần ôn"` status/filter.

---

## 7. Final Testing and Evaluation Framework

| Tier | Scope & Tooling | Cost / Trigger |
| :--- | :--- | :--- |
| **1. Static & Expo Gate** | `tsc --noEmit`, `expo-doctor` (21/21 pass), `eslint` | Free; every push (CI). |
| **2. Deterministic Unit Tests** | `jest` / `vitest` (`npm test`): `fsrs.ts` ratings, `taiwanGuard.ts` (code-switch, Simplified, lexicon, heuristic Pinyin warnings), `validators.ts`, `pinyin.ts`, `similarity.ts`, `aiChatUi.ts`, `quotaTracker.ts` attempt accounting, `shuffle.ts` (2-chunk invariant). | Free; every push (CI). |
| **3. Database & Migration Tests** | Partially migrated v0 DB → v1 → v2 upgrade tests, `turn_count` non-duplication, `phrase_role` persistence, shared due predicate parity (`VocabScreen` vs `QuestScreen`), composite dedup, backup SHA-256 & atomic rollback. | Free; every push (CI). |
| **4. Python Server Tests** | `pytest` + `TestClient` (mocked Whisper): `/health`, 401 rejection on LAN/tunnel without Bearer token, valid Bearer auth, localhost dev mode, OpenCC `s2twp`, `asyncio.to_thread` concurrency. | Free; on `server/` changes. |
| **5. Live AI Regression Runner** | `scripts/run-ai-eval.ts` over `eval/taiwan_cases.json` (Flash, Reasoning, Live Context, Roleplay, Schema/Guardrail pass rates, latency). | Opt-in manual CLI only (0 CI cost/flakiness). |
| **6. Physical Device Validation** | Android APK (EAS `preview`) + iOS IPA matrix: 16 kHz vs 44.1 kHz audio preset benchmarks, `forDuration` + VAD cutoff, mic permissions, `zh-TW` TTS fallback, SQLite upgrade retention, notifications, offline quizzes. | Milestone & release testing. |

---

## 8. Final Prioritized Work Packages (WP-01 to WP-08) & Definitions of Done

> **Priority Tiers:**  
> - **Priority A (Required Core):** WP-01, WP-02, WP-03  
> - **Priority B (High-Value 2.0):** WP-04, WP-05, WP-06, WP-07, WP-08  
> - **Priority C (Postponed Optional Extensions):** Full Closed-Loop Phonetic Error Graph, Inline `SpeakPractice` in `ConversationScreen`, Play Store `.aab` publishing, Authenticated Cloud Sync / Active Cloudflare Worker Proxy, Acoustic F0 Tone Contour DSP.

---

### WP-01: Android Build, Expo Compatibility, and Core Bug Fixes *(Priority A)*
- **Objectives:** Resolve all `expo-doctor` failures, establish an installable Android APK build via EAS Build, keep iOS IPA CI green, and fix high-severity functional bugs in existing screens.
- **Scope:**
  - Install `expo-font` and `expo-asset`, align SDK 57 patch versions (`expo`, `expo-network`, `expo-notifications`, `expo-sqlite`), migrate `app.json` `splash` to `expo-splash-screen` plugin, fix `"userInterfaceStyle"` mismatch (`"light"`), configure `eas.json` (`preview` APK profile).
  - Fix boot hydration of `useFieldStore.load()` in `App.tsx`; include `customFields` in `FieldPickerModal.tsx`.
  - Fix `ConversationScreen` double `turn_count` increment and Pass 2 (`chunks`, `terms`, `natural_note`) SQLite persistence.
  - Fix `AiChatScreen` `phrase_role` persistence, `handleSaveToVocab` (`scope: 'communication'`, `kind`, `vi`, `topic`, dedup), dynamic `fieldKey`, and `loadSessions` effect loop.
  - Wire `navigationRef` notification tap routing in `App.tsx` and read `quest_time` in `notifications.ts`.
  - Update `AGENTS.md` (React Navigation) and `SETUP.md` (BYOK + optional GPU server); remove verified dead code (`speechScorer.ts`, `dist_test/`, unused functions in `api.ts`) after import/reference check.
- **Dependencies:** None (starting package).
- **Files/Modules Affected:** `package.json`, `app.json`, `eas.json`, `App.tsx`, `FieldPickerModal.tsx`, `ConversationScreen.tsx`, `AiChatScreen.tsx`, `notifications.ts`, `repository.ts`, `api.ts`, `AGENTS.md`, `SETUP.md`.
- **Database Changes:** None (schema changes deferred to WP-03, or `phrase_role` column coordinated with WP-03).
- **Risks:** EAS Android build native plugin conflicts (`expo-audio` / `expo-notifications`). *Mitigation:* Run `npx expo prebuild --platform android` + `expo-doctor` early.
- **Testing Requirements:** `tsc --noEmit`, `expo-doctor` (21/21 pass), physical Android APK install/boot/smoke test across all 6 tabs, physical iOS IPA regression check.
- **Definition of Done:** `expo-doctor` passes 21/21; Android `.apk` installs and runs on a physical Android device; iOS `.ipa` workflow passes; all 5 listed screen/state bugs are verified fixed on device.
- **Academic Evidence:** Screenshots of `expo-doctor` 21/21 pass, EAS APK build log, Android & iOS side-by-side app screenshots.

---

### WP-02: Security, BYOK, SecureStore, and Local GPU Authentication *(Priority A)*
- **Objectives:** Eliminate plaintext credential paths, implement per-key `expo-secure-store` storage with safe legacy migration, switch Gemini auth to `x-goog-api-key`, handle 2026 Google Authorization API key onboarding, and authenticate remote local-GPU access.
- **Scope:**
  - Install SDK-compatible `expo-secure-store`; implement per-key `SecureStore` manager preserving key order/rotation, error handling, read-back verification, and safe clearing of `app_settings.gemini_keys` only post-verification.
  - Remove `EXPO_PUBLIC_GEMINI_API_KEY` client fallback from `api.ts`; untrack `.env` and add `.env.example`; audit Git history for prior secret commits and document key rotation/history scrubbing.
  - Update `callGemini` and `testGeminiApiKey` to use `x-goog-api-key` header; add 2026 Authorization API key guidance & unrestricted-key error messaging in `ApiKeySettingsModal`.
  - Implement thin `AiTransport` abstraction (`DirectGeminiTransport` primary; `WorkerProxyTransport` dormant).
  - Add persistent server-side Bearer token config (`server/.server_config.json`) in `gpu_server.py`, enforcing Bearer auth on LAN and `--public` tunnel (localhost dev no-auth flag optional), and store paired token in `SecureStore`.
- **Dependencies:** WP-01 (SDK alignment).
- **Files/Modules Affected:** `package.json`, `src/services/ai/transport.ts`, `src/services/ai/keyStore.ts`, `src/services/api.ts`, `src/components/ApiKeySettingsModal.tsx`, `server/gpu_server.py`, `.gitignore`, `.env.example`.
- **Database Changes:** Boot migration clears `app_settings.gemini_keys` only after SecureStore read-back succeeds.
- **Risks:** `SecureStore` unavailable or failing in specific Android emulator/keyguard states. *Mitigation:* Catch native errors explicitly, keep legacy key intact on failure, alert user without writing plaintext back to SQLite.
- **Testing Requirements:** Unit tests for key-order rotation & migration rollback on simulated `SecureStore` error; `pytest` for 401 unauthorized vs valid Bearer token on `gpu_server.py`.
- **Definition of Done:** Zero API keys in URLs, `.env` client code, SQLite (post-migration), logs, or backups; `x-goog-api-key` verified against live Gemini call; remote GPU `/transcribe` rejects unauthenticated requests with 401.
- **Academic Evidence:** Security boundary diagram, sanitized network-header log proof, `pytest` 401/200 auth test output, Git history audit checklist.

---

### WP-03: Database Migration, Automated Testing, and AI Validation *(Priority A)*
- **Objectives:** Establish versioned transactional SQLite migrations, fix `MODEL_POOL` mutation & HTTP instrumentation semantics, add context-safe Taiwan linguistic guardrails + strict schema validation, and establish the CI automated test baseline.
- **Scope:**
  - Implement `PRAGMA user_version` migrations (`v0 → v1` baseline for partially migrated DBs, `v1 → v2` atomic migration adding `ai_chat_messages.phrase_role`, `vocabulary.distractors_json`, `vocabulary.normalized_key`, non-unique `idx_vocab_identity`, `pronunciation_attempts` table, and transactional `offline_phrases` seed fixing `銀行卡` → `金融卡`).
  - Fix `callGemini` in-place array mutation, validate model availability/capabilities via `/models`, and implement single HTTP transport instrumentation distinguishing logical calls, outbound HTTP attempts, model attempts, 429s, 400 config retries, and pre-network failures (updating `quotaTracker.ts` to advisory per-key/model tracking).
  - Implement `validators.ts` (strict post-parse JSON check) and `taiwanGuard.ts` (code-switch-safe CJK normalization, unambiguous Simplified conversion, flag-only Mainland lexicon & heuristic Pinyin alignment warnings, `Intl.Segmenter` chunk fallback), plus non-sensitive 50-entry in-memory diagnostic ring buffer.
  - Add `jest`/`vitest` test suite (`npm test`) and GitHub Actions CI check.
- **Dependencies:** WP-01, WP-02.
- **Files/Modules Affected:** `src/database/schema.ts`, `migrations.ts`, `repository.ts`, `src/services/ai/*`, `src/services/quotaTracker.ts`, `src/constants/offlinePhrases.ts`, `src/__tests__/*`, `.github/workflows/`.
- **Database Changes:** `v0 → v1 → v2` migrations (all existing rows preserved).
- **Risks:** Migration edge cases on older device DBs. *Mitigation:* Test against synthetic v0 partial DB fixtures before release.
- **Testing Requirements:** Automated unit + DB migration tests (`npm test`), CI pass on every commit.
- **Definition of Done:** `npm test` and `tsc --noEmit` pass in CI; partially migrated v0 DB upgrades cleanly to v2 with 0 data loss; `cleanChineseSentence` preserves `LINE Pay`/`Slack`; malformed truncated JSON is rejected and retried cleanly.
- **Academic Evidence:** CI test run screenshot, migration test report, before/after guardrail validation examples.

---

### WP-04: Speech Processing Reliability *(Priority B)*
- **Objectives:** Benchmark and validate speech recording presets across physical iOS and Android devices, eliminate recorder/temp-file leaks, accelerate local GPU fallback, and make `gpu_server.py` non-blocking.
- **Scope:**
  - Benchmark `16 kHz mono ~32 kbps` AAC vs `44.1 kHz mono 48–64 kbps` AAC vs `HIGH_QUALITY` on physical Android and iOS devices (playback, PyAV decode, STT accuracy, file size, latency); select primary + tested fallback preset.
  - Integrate `forDuration` (`RecordingStartOptions` in SDK 57 `expo-audio`) / max duration safety cap while preserving VAD (`-38 dB` / `1500ms`) auto-stop; stop active recorder on unmount; delete temp `.m4a` files after STT (moving `NativeFeedbackModal` audio to `directory: 'document'`).
  - Remove hardcoded `172.17.14.x` IPs; add configurable server URL UI + connection status indicator (`UpgradePLan.txt` 4.3.A); probe local GPU in parallel (`600ms`) with 30s negative cache.
  - Refactor `gpu_server.py` `/transcribe` to use `asyncio.to_thread` + `asyncio.Lock` and wire `FIELD_PROMPTS` safely for non-`zh` tech speech.
- **Dependencies:** WP-01, WP-02.
- **Files/Modules Affected:** `src/hooks/useRecorder.ts`, `src/services/speech/*`, `src/components/NativeFeedbackModal.tsx`, `src/components/ApiKeySettingsModal.tsx`, `server/gpu_server.py`.
- **Database Changes:** `app_settings` key for `local_gpu_url`.
- **Risks:** Android OEM `MediaRecorder` quirks at 16 kHz. *Mitigation:* Empirical A/B test on physical Android device + automatic fallback preset.
- **Testing Requirements:** Physical Android + iOS recording benchmark table; `pytest` concurrency test (`/health` responds `<100ms` during `/transcribe`).
- **Definition of Done:** Documented Android+iOS preset benchmark justifies chosen preset; zero orphan `.m4a` cache files after 10 recordings; local-off fallback to Gemini takes `<1s` discovery overhead.
- **Academic Evidence:** Audio preset comparison table (size, latency, WER/CER on test utterances), `pytest` concurrency log.

---

### WP-05: Offline-First Quiz Engine and FSRS Improvement *(Priority B)*
- **Objectives:** Unify FSRS due counts across `VocabScreen` and `QuestScreen`, replace speed-only FSRS rating with the approved streamlined rating bar, and decouple domain quizzes from live Gemini calls.
- **Scope:**
  - Implement `getDueVocabularyCount(scope)` and `getDueVocabulary(limit, scope)` using the shared due predicate (`fsrs_state.next_review <= now OR latest quest_history.is_correct = 0`), and align `VocabScreen` `"Cần ôn"` status/filter with it.
  - Update `QuestCard.tsx` + `fsrs.ts`: auto-record `Again` on wrong/timeout answers (`Continue`), and replace `"Continue"` on correct answers with 1-tap `Hard / Good / Easy` buttons using official `ts-fsrs` semantics.
  - Populate & read `vocabulary.distractors_json`, replace IT-only `DEFAULT_FILLER_META` with category-matched offline fallback pools, degrade to Flashcard Self-Check mode when `< 2` distractors exist, and fix 2-chunk `reorder` guarantee.
- **Dependencies:** WP-01, WP-03.
- **Files/Modules Affected:** `src/database/repository.ts`, `src/services/fsrs.ts`, `src/components/QuestCard.tsx`, `src/screens/QuestScreen.tsx`, `src/screens/VocabScreen.tsx`, `src/services/ai/questGenerator.ts`.
- **Database Changes:** Uses `vocabulary.distractors_json` from WP-03 (`fsrs_state` preserved untouched).
- **Risks:** Confusing users transitioning from auto-advance. *Mitigation:* Highlight `Good` as the primary button matching the existing `Continue` action.
- **Testing Requirements:** Unit tests for FSRS 4-rating intervals, `VocabScreen` vs `QuestScreen` due count parity, `< 2` distractor fallback, and offline airplane-mode device quiz test.
- **Definition of Done:** `VocabScreen` due badge matches `QuestScreen` uncapped due count; all 4 FSRS ratings work without speed distortion; saved vocabulary reviews execute in airplane mode with 0 API calls.
- **Academic Evidence:** Screenshots of streamlined rating bar, before/after FSRS interval test output, airplane-mode review demo clip.

---

### WP-06: Learning Analytics, Vocabulary Backup, and Personalization *(Priority B)*
- **Objectives:** Deliver `UpgradePLan.txt` Sections 4.4.A, 4.4.B, and 4.5 (Learning Analytics Dashboard, rule-based recommendations, and validated JSON backup/restore) plus relevance-filtered feedback injection.
- **Scope:**
  - Add Analytics view (integrated cleanly into `QuestScreen` or `VocabScreen` without adding a 7th bottom tab) showing: total/mastered/due words, 7-day/30-day activity from `quest_history`, topic progress, and frequently missed words.
  - Rule-based learning recommendations (weakest topic + overdue/lapsed words + one-tap "Practice Weakest Topic" CTA).
  - Relevance-matched `phrase_corrections` and `ai_chat_feedback` retrieval (keyword/CJK overlap matching instead of blind `LIMIT 4`).
  - JSON Backup Export (`expo-sharing` / file write, excluding API keys, with `schema_version` + SHA-256 checksum) and Restore (schema + checksum validation, composite-identity deduplication, atomic transaction).
- **Dependencies:** WP-03, WP-05.
- **Files/Modules Affected:** `src/database/analyticsRepo.ts`, `backupRepo.ts`, UI dashboard modal/section, `src/services/ai/prompts.ts`.
- **Database Changes:** None beyond WP-03.
- **Risks:** Partial backup restore corrupting existing data. *Mitigation:* Strict pre-write validation + single SQLite `withTransactionAsync` rollback on any error.
- **Testing Requirements:** Automated tests for analytics aggregation, checksum tamper rejection, duplicate-free re-import, and feedback relevance matching.
- **Definition of Done:** Exported backup restores cleanly onto a fresh install without duplicating existing items; corrupted/tampered backup files are rejected atomically; dashboard metrics match SQLite ground truth.
- **Academic Evidence:** Analytics dashboard screenshots, backup/restore round-trip verification test log.

---

### WP-07: Context-Aware Conversation and Situational Roleplay *(Priority B)*
- **Objectives:** Add minimal 2-turn context & Polite/Casual register control to `ConversationScreen`, and deliver `UpgradePLan.txt` Section 4.6 roleplay improvements.
- **Scope:**
  - Pass up to 2 recent turns (`< 5 min` TTL) into `translateInstantFirstPass()` with context-scoped cache keys and explicit ellipsis-only prompt scoping; add Polite vs Casual register toggle.
  - Enhance `DialogueModal.tsx`: clearer role assignment, Taiwanese naturalness explanations on wrong/right choices, saving useful vocabulary from recap/turns, and a post-dialogue learning summary card.
- **Dependencies:** WP-01, WP-03.
- **Files/Modules Affected:** `src/screens/ConversationScreen.tsx`, `src/components/DialogueModal.tsx`, `src/services/ai/conversationService.ts`.
- **Database Changes:** None.
- **Risks:** Stale context distorting unrelated phrases. *Mitigation:* 5-minute TTL + 2-turn cap + scoped cache keys.
- **Testing Requirements:** Multi-turn ellipsis test cases in `eval/taiwan_cases.json`; unit tests for context cache-key separation; device walkthrough of enhanced roleplay recap.
- **Definition of Done:** Follow-up ellipses (`"那大杯的呢？"`) resolve accurately in live conversation; register toggle visibly shifts output register; roleplay shows explanations and end-of-session learning summary.
- **Academic Evidence:** Side-by-side Polite vs Casual & ellipsis prompt/output screenshots for the presentation PDF.

---

### WP-08: Pronunciation Attempt History and Live AI Evaluation *(Priority B)*
- **Objectives:** Deliver `UpgradePLan.txt` Section 4.3.C pronunciation history (honestly framed as ASR-text + Pinyin comparison), in-memory diagnostics summary, and reproducible live AI regression evaluation (`UpgradePLan.txt` 4.2 & 8).
- **Scope:**
  - Persist `SpeakPractice` attempts into `pronunciation_attempts` and display recent attempt history & progress trend inside `SpeakPractice` / Analytics (explicitly labeled as ASR text/Pinyin comparison, not acoustic pitch scoring).
  - Expose non-sensitive 50-item in-memory diagnostic summary (`latency`, `model`, `sttSource`, `cacheHit`, `guardrailWarnings`) in Settings for debugging & thesis measurement.
  - Commit `eval/taiwan_cases.json` and `scripts/run-ai-eval.ts` to reproducibly benchmark Flash, Reasoning, Live Context, Roleplay, schema validity, and guardrail warnings into `reports/`.
- **Dependencies:** WP-03, WP-04, WP-06.
- **Files/Modules Affected:** `src/components/SpeakPractice.tsx`, `src/database/repository.ts`, `src/components/ApiKeySettingsModal.tsx`, `eval/taiwan_cases.json`, `scripts/run-ai-eval.ts`, `reports/`.
- **Database Changes:** Uses `pronunciation_attempts` table from WP-03.
- **Risks:** Over-interpreting ASR scores as phonetic tone mastery. *Mitigation:* Explicit UI wording and documentation of ASR limitations.
- **Testing Requirements:** Persistence test for `pronunciation_attempts`; full execution of `scripts/run-ai-eval.ts` with recorded scorecard and device latency measurements.
- **Definition of Done:** Pronunciation history persists across restarts; `scripts/run-ai-eval.ts` runs end-to-end and generates reproducible metrics in `reports/` without fabricating scores.
- **Academic Evidence:** Reproducible evaluation scorecard, latency/token comparison charts (Flash vs Reasoning), prompt/response screenshots.

---

## 9. Academic Evidence Collection Plan (Professor's English Deliverables)

Every Work Package directly populates the required English capstone submission artifacts without inventing results:

| Required Deliverable | Concrete Evidence Source from WPs |
| :--- | :--- |
| **Presentation PDF (English)** | Final architecture diagram (Section 2), module table, security model, and reflection on trade-offs (BYOK vs Proxy, ASR vs acoustic scoring, deterministic guardrails). |
| **< 3-Min YouTube Demo Video (Cover Link)** | Recorded live run on physical Android APK (plus iOS comparison): Speech/Text capture → Taiwan analysis → Live 2-Way Conversation → Flash vs Reasoning AI Chat → FSRS Streamlined Quiz & Analytics. |
| **Project Implementation Links** | GitHub repo (clean git history post-WP-02 audit), EAS Android `.apk` release artifact, GitHub Actions `.ipa` workflow. |
| **Important App Screenshots** | Captured from physical Android & iOS builds across all 6 tabs, Analytics, Roleplay summary, Backup/Restore, and Settings (with keys masked/hidden). |
| **Model Introductions** | Documented specs & roles for Google Gemini (`gemini-3.5-flash-lite` / `gemini-3.5-flash` / `thinkingLevel`) + Faster-Whisper (`large-v3-turbo`) + OpenCC (`s2twp`) + FSRS-5 (`ts-fsrs`). |
| **Prompt & Generated-Result Screenshots** | Captured outputs from `scripts/run-ai-eval.ts` (`reports/`) and live app screenshots showing Flash vs 2-Pass Reasoning, `phrase_role` badges, Taiwan vs Mainland lexical contrast, and 2-turn context resolution. |
| **Development & Guidance Process** | Summary of the 3-round collaborative architecture review (Audit → Review → Consolidation), CI test logs (`npm test`, `expo-doctor`, `pytest`), and `eval` scorecards. |
| **Challenges, Limitations & Future Work** | Honest technical reflection: BYOK threat model & 2026 Auth keys, ASR text-proxy vs acoustic tone limits, Android codec variance, and deferred Priority C items (Error Graph, Cloud Sync, Worker Auth). |

---

## 10. Remaining Technical Risks and Assumptions

1. **Android `MediaRecorder` Sample-Rate Variance:** Some Android devices may reject 16 kHz AAC; mitigated by empirical benchmarking in WP-04 and retaining a `44.1 kHz` mono fallback preset.
2. **Gemini API Model & Free-Tier Changes:** Free-tier RPM/RPD limits and 2026 Authorization API key enforcement vary by project and model; mitigated by `/models` validation, advisory quota tracking, and clear BYOK onboarding messages.
3. **Android Offline `zh-TW` TTS Availability:** Some Android phones lack an offline `zh-TW` voice pack in Google TTS; must be checked during WP-01/WP-04 device testing with a graceful user prompt if missing.
4. **Git History Scrubbing Impact:** If the repository is already shared/cloned, rewriting Git history in WP-02 requires force-push coordination and revoking any old Google AI Studio keys immediately.
5. **Semester Schedule Risk:** All Priority B WPs are modular; if time tightens, WP-08's pronunciation history or WP-07's roleplay summary can be trimmed without breaking Priority A core stability or Android APK delivery.

---

*End of Round 3 Final Architecture Blueprint. Waiting for explicit approval from ChatGPT and the project owner before beginning WP-01.*
