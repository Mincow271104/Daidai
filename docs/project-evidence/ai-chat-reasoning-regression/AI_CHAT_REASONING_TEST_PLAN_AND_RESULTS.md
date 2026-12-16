# DaiDai 2.0 — AI Chat Reasoning Test Plan & Verification Results (`fbc30f3`)

- **Verified Code Branch & Commit:** [`fix/ai-chat-reasoning-output-regression`](https://github.com/Mincow271104/Daidai/tree/fix/ai-chat-reasoning-output-regression) @ [`fbc30f3bae85e19a590c702c534aa58d9c3050a7`](https://github.com/Mincow271104/Daidai/commit/fbc30f3bae85e19a590c702c534aa58d9c3050a7)
- **GitHub Ubuntu CI Run:** [`49696281963`](https://github.com/Mincow271104/Daidai/actions/runs/49696281963) (`completed / success`, `1m27s`)

---

## 1. Focused Reasoning Regression Matrix (`R-01` through `R-16`, `13 / 13` Automated Test Blocks PASS)

Executed against real transpiled `sendAiChatMessage()` + `normalizeAiChatStructuredResult()` + `node:sqlite` migrations in `tests/ai_chat_reasoning_regression_test.mjs`:

| ID(s) | Scenario Verified | Result |
|---|---|---|
| **`R-01` & `R-12`** | Exact Vietnamese query (*"Tôi muốn kêu họ tránh đường thì nói sao, ngoài ra còn có thể nói bao nhiêu cách"*): Pass 1 (`low`, no `audit_notes`) + Pass 2 (`medium`, `audit_notes` excluded from UI metadata) returns `tw`, 1-1 `pinyin`, `vi`, `explanation`, `phrase_role: 'recommended'`, `>= 3` variations, `>= 2` key words, and absent `partial_reasoning`. | **`PASS`** |
| **`R-02`** | Pass 1 consumes `12s` of `36s` shared budget; Pass 2 completes within remaining `24s` without premature cutoff. | **`PASS`** |
| **`R-03`** | Pass 2 hits shared deadline -> returns structured Pass 1 result (`tw`, `pinyin`, `variations`, `recommended`) with `partial_reasoning: true`, `pass2_fallback_reason: 'DEADLINE_EXCEEDED'`, and time-budget notice key. | **`PASS`** |
| **`R-04`** | Pass 2 hits HTTP `503`, falls back within remaining budget -> full Pass 2 answer without partial notice. | **`PASS`** |
| **`R-05`** | Pass 2 hits RPM `429` mentioning *"plan and billing details"* -> does not misclassify as hard billing; falls back cleanly. | **`PASS`** |
| **`R-06`** | Pass 2 hits hard `BILLING_DISABLED` `429` -> stops safely, returns structured Pass 1 tagged `BILLING_ERROR` (`aiChat.partialReasoningAuthBillingNote`, never says time budget). | **`PASS`** |
| **`R-07`** | Pass 2 gets HTTP `400` -> categorized `BAD_REQUEST` (`aiChat.partialReasoningValidationNote`). | **`PASS`** |
| **`R-08`** | Pass 2 returns truncated `MAX_TOKENS` JSON missing required fields (`missing_content`) -> caught cleanly, no infinite retry, tagged `INVALID_RESPONSE`. | **`PASS`** |
| **`R-09` & `R-10`** | Caller abort (`AbortController`) during Pass 1 or Pass 2 propagates `REQUEST_ABORTED` and never emits a partial answer. | **`PASS`** |
| **`R-11`** | Pass 1 fails -> Pass 2 never fires with an empty draft. | **`PASS`** |
| **`R-13`** | English app language Reasoning request preserves EN localization, Traditional Chinese & Pinyin. | **`PASS`** |
| **`R-14` & `R-15`** | Pure culture question hides card cleanly (`tw === ''`), while quoted partner phrase preserves `phrase_role === 'quote'`. | **`PASS`** |
| **`R-16`** | Flash mode remains fast single-pass `minimal`-thinking behavior unchanged. | **`PASS`** |

*(Also upgraded `T-REL-09` in `tests/ai_latency_field_reliability_test.mjs` to assert structured `tw`, `pinyin`, `phrase_role`, `variations`, and `pass2_fallback_reason` rather than raw draft substring matching.)*

---

## 2. Full Repository & CI Gates (**`156 / 156` Unique Automated Assertions PASS**)

| Gate | Local Result (`fbc30f3`) | CI `49696281963` | Unique Assertions / Notes |
|---|---|---|---|
| `npm test` (`node tests/run_all_tests.mjs`) | **`PASS` (`exit 0`)** | **`PASS` (`success`)** | **`145 / 145`** JS/Node across **16/16 suites** (`132` prior + `13` new `R-01..R-16`; includes `9` Stage E SIT tests—not double-counted) |
| `python tests/test_gpu_auth.py` | **`PASS` (`7/7`)** | **`PASS` (`7/7`)** | `7` automated assertions |
| `python tests/test_gpu_server_concurrency.py` | **`PASS` (`4/4`)** | **`PASS` (`4/4`)** | `4` automated assertions |
| `npx tsc --noEmit` | **`PASS` (`exit 0`)** | **`PASS` (`success`)** | Zero TypeScript errors |
| `npx expo-doctor` | **`PASS` (`21/21`)** | **`PASS` (`21/21`)** | All Expo checks clean |
| `npx expo install --check` | **`PASS`** | — | `Dependencies are up to date` |
| `npx expo config --type public` | **`PASS`** | **`PASS` (`success`)** | Valid public manifest |
| `git diff --check` & Secret Scan | **`PASS` (`0` hits)** | — | Zero secrets, `audio_one_call_enabled = '0'`, `FINAL_PROJECT_PROPOSAL.md` untouched |

---

## 3. Live Probe & Physical-Device Status

- **Live Gemini API Probe:** **`LIVE PROBE NOT RUN`** *(no `GEMINI_API_KEY` configured in local environment; per policy no credentials were requested or stored).*
- **Physical iPhone 4G/LTE & Android QA:** **`PENDING PRODUCT OWNER QA`** via `AI_CHAT_REASONING_DEVICE_RETEST_CHECKLIST.md` on IPA [`49696529889`](https://github.com/Mincow271104/Daidai/actions/runs/49696529889).
