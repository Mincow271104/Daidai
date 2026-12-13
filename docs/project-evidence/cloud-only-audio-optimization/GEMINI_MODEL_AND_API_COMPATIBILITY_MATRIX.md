# Gemini Model & API Compatibility Matrix (Verified 2026-12-13)

- **Access Date:** `2026-12-13` (Asia/Taipei, UTC+08:00)
- **Evidence Sources Inspected:**
  - Google Gemini API Docs MCP (`gemini-api-docs`: `models/*.md`, `deprecations.md`, `thinking.md`, `transcribe.md`, `audio.md`, `pricing.md`, `whats-new-gemini-3.6.md`)
  - Official Developer & Cloud References (`ai.google.dev/gemini-api/docs/models`, `ai.google.dev/gemini-api/docs/deprecations`, `ai.google.dev/gemini-api/docs/audio`, `docs.cloud.google.com/vertex-ai/generative-ai/docs/models/gemini`, `deepmind.google`)
- **App Runtime Endpoint Used by DaiDai BYOK:**
  `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`
  Authentication: User-provided API key via `x-goog-api-key` HTTP header (`src/services/geminiTransport.ts`). Max inline request payload = `20 MB`.

---

## 1. Developer API vs. Cloud Vertex AI / Enterprise Platform Distinction

| Dimension | Gemini Developer API (DaiDai Mobile BYOK) | Google Cloud Vertex AI / Gemini Enterprise Platform |
|---|---|---|
| **Endpoint** | `https://generativelanguage.googleapis.com/v1beta/...` | `https://{region}-aiplatform.googleapis.com/...` |
| **Auth Model** | Personal Google AI Studio API key (`x-goog-api-key`) | GCP Project ID, IAM / Service Account OAuth2 / Workload Identity |
| **Billing / Free Tier** | Free Tier available on eligible Flash / Flash-Lite / Hydrogen models | GCP Cloud project billing / quotas required |
| **Mobile Suitability** | Direct on-device BYOK via `expo-secure-store` | Requires backend proxy/token broker (not directly BYOK-compatible) |
| **Dedicated `transcribe-1` Target** | Developer API guides currently show Interactions API (`/v1beta/interactions`) + Files API upload (`gemini-3.5-transcribe` deprecated in favor of `gemini-transcribe-1`) | Vertex AI batch ASR up to 8h audio, word timestamps, diarization, custom vocabulary biasing |

---

## 2. Verified Model Compatibility Matrix

| Model ID | Release / Update | Lifecycle Status (Dec 2026) | Free Tier (Dev API) | Audio Input | Structured JSON Output | Thinking Levels Supported | Compatible with DaiDai One-Call Schema? | Verdict in `feat/cloud-only-audio-one-call` |
|---|---|---|---|---|---|---|---|---|
| `gemini-3.5-flash-lite` | Jul 2026 | **GA / Active** | **Yes** | Yes (`generateContent` inline/file) | **Yes** | `minimal` (default), `low`, `medium`, `high` | **Yes** (`minimal` default + lowest latency) | **Primary** for `AUDIO_STT`, `AUDIO_TO_TRANSLATION`, `TEXT_TRANSLATION`, `BACKGROUND_ENRICHMENT` |
| `gemini-3.6-flash` | Jul 2026 | **GA / Active** | **Yes** | Yes | **Yes** | `minimal`, `low`, `medium` (default), `high` | **Yes** (supports `minimal`) | **Fallback #1** for `AUDIO_STT`, `AUDIO_TO_TRANSLATION`, `TEXT_TRANSLATION`, `BACKGROUND_ENRICHMENT` |
| `gemini-3.8-flash` | Sep 2026 | **GA / Active** | **Yes** | Yes | **Yes** | `low`, `medium` (default), `high` (**`minimal` returns HTTP 400**) | **Yes** (via `resolveSupportedThinkingLevel -> 'low'`) | **Fallback #2** for `AUDIO_STT`, `AUDIO_TO_TRANSLATION`, `TEXT_TRANSLATION` |
| `gemini-4-hydrogen` | Nov 2026 | **GA / Active** | **Yes** | Yes | **Yes** | `low`, `medium`, `high` (default), `xhigh` (**`minimal` returns HTTP 400**) | **Yes** (via `resolveSupportedThinkingLevel -> 'low'`) | **Fallback #3** for `AUDIO_TO_TRANSLATION` (not in STT primary chain to avoid excessive latency) |
| `gemini-3.5-flash` | May 2026 | Deprecated (auto-routes to `3.6-flash`) | Yes | Yes | Yes | Routes to `3.6-flash` | Redundant alias | Excluded from narrow task profiles; remains in legacy `AI_CHAT_MODELS` |
| `gemini-3.7-flash` | Aug 2026 | Auto-routes to `3.8-flash` | Yes | Yes | Yes | Routes to `3.8-flash` | Redundant alias | Excluded from task profiles (`503` observed on 2026-12-10 smoke test) |
| `gemini-3.1-flash-lite` | May 2026 | Shutdown `May 7, 2027` -> `3.5-flash-lite` | Yes | Yes | Yes | `minimal`–`high` | Superseded by `3.5-flash-lite` | Excluded from narrow task profiles |
| `gemini-4-neon` | Nov 2026 | Active | **Paid Tier only** | Yes | Yes | `low`–`xhigh` | **Not BYOK Free-Tier compatible** | Excluded |
| `gemini-transcribe-1` | Dec 10, 2026 | **Active ASR** | See pricing / Dev API availability | Audio ASR only | Specialized ASR (`transcription_config`), not general bilingual JSON learning schema | Unsupported | **No (ASR-only; cannot produce Pinyin/VI/EN/chunks/terms in 1 call)** | Benchmark control only for future Variant C if Developer API access is enabled by PO |
| `gemini-3.5-transcribe` | Aug 2026 | **Deprecated** (replace w/ `gemini-transcribe-1`) | Yes (Dev API `/interactions`) | Audio ASR only | Unsupported for `AUDIO_ANALYSIS_SCHEMA`; requires `files.upload` + Interactions API | **Not supported** | **No** | Not used as primary runtime route |

---

## 3. Critical API Compatibility Findings Applied in Code (`bed1028`)

1. **`thinkingLevel: 'minimal'` Rejection Guard:**
   Official documentation (`thinking.md`) specifies that `minimal` is valid on `gemini-3.5-flash-lite`, `gemini-3.6-flash`, and `gemini-3.1-flash-lite`, **but returns an error on `gemini-3.8-flash` and Gemini 4 models**. `resolveSupportedThinkingLevel()` maps `'minimal'` to `'low'` automatically on `3.8-flash` and `4-*` so fallback never wastes an extra HTTP 400 retry cycle.
2. **Sampling Parameter Deprecation (`whats-new-gemini-3.6.md`):**
   `temperature`, `top_p`, and `top_k` are deprecated starting with `gemini-3.5-flash-lite` / `gemini-3.6-flash` and cause errors in future generations. `callGemini()` now omits `temperature` for Gemini `3.5+` / `3.6+` / `3.8+` / `4+` / `gemini-flash-*` aliases and enforces determinism via `system_instruction` and `responseSchema`.
3. **2026-12-10 Live Smoke-Test Historical Boundary:**
   As recorded in `GEMINI_FREE_TIER_MODEL_CATALOG` (`src/services/api.ts`), the last real-network smoke test on `2026-12-10` returned HTTP 200 for `gemini-3.5-flash-lite`, `gemini-flash-lite-latest`, `gemini-3.6-flash`, `gemini-4-hydrogen`, `gemini-3.5-flash`, and `gemini-3.8-flash`, while returning HTTP 503 for `gemini-3.1-flash-lite`, `gemini-3.7-flash`, and `gemini-flash-latest`. Live audio accuracy tests on `bed1028` remain `BLOCKED` pending `GEMINI_API_KEY`.
