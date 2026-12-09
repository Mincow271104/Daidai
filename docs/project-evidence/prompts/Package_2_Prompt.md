# DaiDai 2.0 — Package 2 Prompt: AI Infrastructure & Security

> **Verbatim Scope Summary / Prompt Reference:** Issued to Gemini Hydrogen 4 on 2026-12-09.

- **Mission:** Implement Package 2 (`feature/package-2-ai-security` branched from `feature/package-1-app-foundation` @ `0362adc81f8895ffbf9e2cbbc38215ed2095c251`) covering:
  - Phase A: Architecture & existing implementation audit (`api.ts`, `quotaTracker.ts`, `ApiKeySettingsModal.tsx`, `repository.ts`, `server/gpu_server.py`, `.env`, `.gitignore`, Gemini API docs).
  - Phase B: Secure API Key storage (`expo-secure-store`), one entry per key, write + readback verification, safe legacy SQLite migration (clear SQLite only after verified readback; never fall back to plaintext SQLite keys on migration failure; no SQLite schema changes).
  - Phase C: Gemini API transport via `x-goog-api-key` header (zero `?key=` query strings, remove `EXPO_PUBLIC_GEMINI_API_KEY` fallback, BYOK onboarding update).
  - Phase D: Git secret & configuration audit (untrack `.env`, add `.env.example`, report historical `.env` key exposure for owner rotation without printing secrets or rewriting history).
  - Phase E: Local GPU Server Bearer-token authentication (`server/gpu_server.py` + mobile client SecureStore token; localhost no-auth dev mode vs mandatory Bearer token on LAN and Cloudflare Tunnel).
  - Phase F: AI retry & HTTP instrumentation (count actual outbound HTTP attempts including nested retries; do not count pre-connection throws; avoid mutating `MODEL_POOL`; advisory quota estimates).
  - Phase G: Taiwan Mandarin AI guardrails (Traditional Chinese, English code-switching like LINE/Slack/API, accurate Pinyin without fabrication, epistemic humility).
  - Phase H: Static & focused security verification (`tsc --noEmit`, `expo-doctor`, `expo config --type public`, Python FastAPI auth tests, Node SecureStore/transport/guardrails unit checks).
- **Exclusions:** No Package 3/4/5 features, no SQLite schema migrations or `phrase_role` column, no Android APK build, no global polish session, no merge into `master`.
