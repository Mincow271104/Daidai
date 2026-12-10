# DaiDai 2.0 — System Integration & Full Regression Test Matrix

**Stage E Code Baseline:** `feature/system-integration-stage-e` @ [`a3b609bc030b339739fc194ba8350317a7d7f85f`](https://github.com/Mincow271104/Daidai/commit/a3b609bc030b339739fc194ba8350317a7d7f85f) (CI [`48490371121`](https://github.com/Mincow271104/Daidai/actions/runs/48490371121) — Stage E baseline only)  
**Follow-up Code Branch & Head:** `fix/stage-e-restore-notification-followup` @ [`0a47cda325acc517084ddbe158ab3447aaa931ce`](https://github.com/Mincow271104/Daidai/commit/0a47cda325acc517084ddbe158ab3447aaa931ce) (CI [`48492534231`](https://github.com/Mincow271104/Daidai/actions/runs/48492534231))
**Streak Date Sentinel Patch Branch & Head:** `fix/stage-e-streak-date-sentinel` @ [`f501d647fa05c4e04631bb0354fb11d544b0fc44`](https://github.com/Mincow271104/Daidai/commit/f501d647fa05c4e04631bb0354fb11d544b0fc44)
**Latest Ubuntu CI Evidence:** Run [`48496083929`](https://github.com/Mincow271104/Daidai/actions/runs/48496083929) (`completed`, `success`, 1m6s)

---

## 1. Executed Offline Core Matrix (`SIT-01` to `SIT-08`)

| Test ID | Suite File & Command | Priority | Features / Modules Covered | Expected Invariant Summary | Actual Observed Result | Status |
|---|---|---|---|---|---|---|
| `SIT-01` | `tests/sit/sit01_startup_notifications.test.mjs` (`npm run test:sit:01`) | **P1** | `FEAT-APP-BOOT`, `FEAT-NOTIF` (`App.tsx`, `fieldStore.ts`, `notificationRouting.ts`, `notifications.ts`) | Startup hydrates custom fields/`field`; `syncAllSmartNotifications` honors `quest_time` & toggles; **production `App.tsx` uses shared `createNotificationResponseRouter` (no duplicate refs)**; cold-start queuing + `onReady` flush, foreground nav, cross-path duplicate `notifId` suppression, malformed/`null` return `null` | Failed follow-up baseline (`REPRO_SIT01_EXIT=1`); `1/1` passed locally (`83.3 ms`) & in Ubuntu CI `48492534231`. Limitation: OS notification tray/runtime mocked. | **PASS** |
| `SIT-02` | `tests/sit/sit02_byok_quota_privacy.test.mjs` (`npm run test:sit:02`) | **P0** | `FEAT-SECURITY-BYOK`, `FEAT-DIAG-EVAL` (`secureKeys.ts`, `quotaTracker.ts`, `geminiTransport.ts`, `modelCapabilities.ts`, `diagnostics.ts`, `api.ts`) | Migrates legacy SQLite keys with readback check & clears SQLite; empty `/models` rejects safely; 429 cooldown rotates Key #1 -> Key #2 via `x-goog-api-key` only; raw synthetic keys absent from URL, SQLite ledger & 50-entry diagnostics | `1/1` passed locally (`EXIT=0`) & in Ubuntu CI `48490371121`. Synthetic credentials only; mocked `fetch`. | **PASS** |
| `SIT-03` | `tests/sit/sit03_closed_learning_loop.test.mjs` (`npm run test:sit:03`) | **P0** | `FEAT-HOME-LEARN`, `FEAT-VOCAB-FSRS`, `FEAT-ANALYTICS`, `FEAT-PRONUNCIATION` | 4-tuple dedup preserves ID/FSRS; zero `fetch` calls in offline quiz; `recordAnswer` + `insertQuestHistory` match `dueCount` across `dueQueries`/`getTotalStats`/`analyticsRepo`; `MIN_TOPIC_ATTEMPTS_FOR_RECOMMENDATION = 3`; delete cascades `fsrs_state`, `quest_history`, `pronunciation_attempts` | `1/1` passed locally (`EXIT=0`) & in Ubuntu CI `48490371121`. Executed on `node:sqlite`. | **PASS** |
| `SIT-04` | `tests/sit/sit04_conversation_aichat_relevance.test.mjs` (`npm run test:sit:04`) | **P1** | `FEAT-CONV-CONTEXT`, `FEAT-AI-CHAT` (`conversationContext.ts`, `feedbackRelevance.ts`, `api.ts`, `repository.ts`) | 2-turn/5m TTL & session isolation; `polite`/`casual` cache separation; field-relevant `phrase_corrections` injected into Pass 1 prompt (excluding unrelated field); Pass 2 persists on message after session switch; AI Chat feedback ranked & vocab saved in `communication` scope | `1/1` passed locally (`EXIT=0`) & in Ubuntu CI `48490371121`. Uses mocked Gemini payloads. | **PASS** |
| `SIT-05` | `tests/sit/sit05_gpu_client_fastapi_integration.test.mjs` + `gpu_loopback_bridge.py` (`npm run test:sit:05`) | **P1** | `FEAT-STT-GPU` (`gpuDiscovery.ts`, `recorderLifecycle.ts`, `api.ts`, `server/gpu_server.py`) | Real TS client vs loopback FastAPI enforces Bearer auth (401 -> `unauthorized` -> 30s negative cache -> Gemini fallback); valid token succeeds; Whisper crash JSON triggers fallback; `targetLang='zh'` runs `cleanChineseText` while auto-detect preserves spaces; cancelled audio/cache cleaned up; diagnostics never expose Bearer token | `1/1` passed locally (`EXIT=0`) & in Ubuntu CI `48490371121`. Whisper model stubbed; localhost loopback only. | **PASS** |
| `SIT-06` (`+ SIT-06B`) | `tests/sit/sit06_backup_restore_settings.test.mjs` (`npm run test:sit:06`) | **P0** | `FEAT-BACKUP`, `FEAT-FIELD`, `FEAT-ANALYTICS`, `FEAT-PRONUNCIATION` | **A1–A5 + `SIT-06B` (9 cases):** Valid allowlisted 13 portable settings overwrite seeded defaults (`overwrittenSettings=5`) & existing user settings; `last_streak_date` accepts explicit `''` sentinel (overwriting non-empty local date) or real Gregorian `YYYY-MM-DD` dates (`2024-02-29` valid; `2026-99-99`, `2026-02-30`, `2025-02-29`, `1900-02-29`, `null`/missing, bad format rejected); omitted legacy keys preserve local values; excludes secrets/GPU URL/caches/`selected_field`/`audio_uri`; SHA-256 tamper rejected; 4-tuple dedup + ID remap + FSRS preservation; idempotent; FK check & rollback | `2/2` passed locally (`82.3 ms` + `90.7 ms`) & in Ubuntu CI `48496083929` (`9/9` combined SIT). | **PASS** |
| `SIT-07` | `tests/sit/sit07_cross_screen_store_sync.test.mjs` (`npm run test:sit:07`) | **P1** | `FEAT-HOME-LEARN`, `FEAT-CONV-CONTEXT`, `FEAT-AI-CHAT`, `FEAT-FIELD`, `FEAT-VOCAB-FSRS`, `FEAT-BACKUP` | Custom field creation resolves via `getField()`; vocab insert/delete syncs store; post-restore reloads `useFieldStore` (`customFieldsCache`), `useVocabularyStore`, & `syncAllSmartNotifications` (verifying restored `quest_time='21:45'` overrides seeded `'20:30'`); screen focus/store hooks verified across all 6 screens | `1/1` passed locally (`188.7 ms`) & in Ubuntu CI `48496083929`. | **PASS** |
| `SIT-08` | `tests/sit/sit08_ai_eval_offline_contract.test.mjs` (`npm run test:sit:08`) | **P2** | `FEAT-DIAG-EVAL` (`scripts/run-ai-eval.ts`, `eval/taiwan_cases.json`) | Exact 9 fixture cases (`3/2/1/1/2`); `--dry-run --no-write` runs offline (0 `fetch` calls) with honest limitations; negative cases catch `expected_mode` mismatch & missing `must_preserve_tokens`; `--live` without `GEMINI_API_KEY` fails before HTTP | Failed baseline (`FND-04`); `1/1` passed after minimal fix (`EXIT=0`) & in Ubuntu CI `48490371121`. | **PASS** |

---

## 2. Optional Live AI Validation (`NOT AUTHORIZED / DEFERRED`)

| Test ID | Title | Priority | Status |
|---|---|---|---|
| `SIT-LIVE-01` | Live Gemini Production-Path Smoke & Taiwan Guardrail Evaluation | P1/P2 | **`NOT RUN — DEFERRED — WAITING FOR PO AUTHORIZATION / TEST CREDENTIAL`** |

---

## 3. Deferred Physical-Device / Native Validation (`DEFERRED`)

| Test ID | Scope | Target Hardware / Build Timing | Status |
|---|---|---|---|
| `DEV-01` | Real iPhone & Android microphone recording, VAD (`-38 dB` / `1500 ms`), interruption stop, `16 kHz / 32 kbps` vs `44.1 kHz / 48–64 kbps` preset benchmark | Post-Global UX Polish + final IPA/APK builds | **`DEFERRED — NOT TESTED`** |
| `DEV-02` | Real iOS Share Sheet / Android Document Picker `.json` export & restore round-trip | Post-UX Polish physical iOS/Android | **`DEFERRED — NOT TESTED`** |
| `DEV-03` | Physical `expo-secure-store` persistence across cold kill, OS scheduled notifications + lockscreen deep-links, `zh-TW` TTS | Post-UX Polish physical iOS/Android | **`DEFERRED — NOT TESTED`** |
| `DEV-04` | Phone over Wi-Fi LAN & Cloudflare Tunnel against GPU `server/gpu_server.py` (real Faster-Whisper CUDA/CPU) | Post-UX Polish physical phone + GPU host | **`DEFERRED — NOT TESTED`** |
