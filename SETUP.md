# DaiDai (呆呆鸚) — Setup & Development Guide

DaiDai is a Taiwanese Mandarin learning application built with **React Native**, **Expo SDK 57**, **TypeScript**, **React Navigation v7** (6-tab layout: `Conversation`, `AiChat`, `Home`, `Vocab`, `Quests`, `Field`), **Zustand**, and **SQLite (`expo-sqlite`, `PRAGMA user_version = 3`)**.

---

## 1. Prerequisites

- Node.js 22 (LTS) and npm
- Google Gemini API key from [Google AI Studio](https://aistudio.google.com/) (BYOK — Bring Your Own Key)
- **Optional:** Python 3.12 with `fastapi`, `uvicorn`, `faster-whisper`, and `opencc` for local GPU speech transcription (`server/gpu_server.py`)
- **Optional (Cloud Builds):** [Expo / EAS account](https://expo.dev/) for building Android `.apk` (`eas.json` `preview` profile) or `.github/workflows/build-ios.yml` for unsigned iOS `.ipa` *(deferred until post-Package 5 Global UX Polish)*

---

## 2. Install Dependencies & Run Verification Checks

```bash
cd daidai-app
npm ci
npx tsc --noEmit
npm test
npm run test:sit
python tests/test_gpu_auth.py
python tests/test_gpu_server_concurrency.py
npx expo-doctor
npx expo config --type public
npx expo install --check
npx expo start
```

> **Note:** Always use `npx expo install <package>` when adding or updating Expo SDK packages so versions remain compatible with Expo SDK 57. Do not run `npm audit fix --force`.

---

## 3. Gemini API Access (BYOK + `expo-secure-store`)

- Open the in-app **API Key Settings** modal (`ApiKeySettingsModal`) to enter one or more personal Gemini API keys.
- **Implemented Security Architecture (Package 2+):**
  - Keys are stored individually in **`expo-secure-store`** (`daidai_gemini_key_index` + `daidai_gemini_key_<id>`) with immediate readback verification — never plaintext SQLite or URL query strings (`?key=`).
  - Outbound Gemini requests authenticate strictly via the **`x-goog-api-key` HTTP header** (`src/services/geminiTransport.ts`).
  - Legacy `EXPO_PUBLIC_GEMINI_API_KEY` client fallback has been removed; `.env` is excluded via `.gitignore`.
  - Quota tracking persists only **one-way SHA-256 key fingerprints** (`src/utils/keyFingerprint.ts`) in SQLite `gemini_quota_ledger`.
- `cloudflare-worker/` remains in the repository strictly as a **dormant prototype** and is not used by the mobile application.

---

## 4. Optional Local GPU Speech Server (`server/gpu_server.py`)

If you choose to run local Whisper STT instead of Gemini audio transcription:

1. Start `server/gpu_server.py` (default port `8000`; inference runs via `asyncio.to_thread` guarded by `asyncio.Lock`).
2. **Bearer Authentication:** Direct loopback (`127.0.0.1` / `::1`) without proxy headers supports local dev no-auth unless `DAIDAI_REQUIRE_AUTH=1`; all LAN/Wi-Fi and Cloudflare Tunnel requests (including forwarded headers such as `CF-Connecting-IP` / `X-Forwarded-For`) require `Authorization: Bearer <token>`.
3. The server token is read from `DAIDAI_GPU_TOKEN` or persisted in `server/gpu_auth_config.json` (gitignored); startup fails safely if token persistence fails. Enter the server URL and Bearer token inside **API Key Settings** (`daidai_local_gpu_token` in SecureStore).

---

## 5. Offline-First AI Evaluation CLI & Native Build Status

- `scripts/run-ai-eval.ts` defaults to deterministic `--dry-run` (offline schema/heuristic/fixture-metadata checks; zero Gemini API calls). Live evaluation (`--live`) is strictly opt-in via a local `GEMINI_API_KEY` environment variable (never commit keys).
- Android preview `.apk` (`eas.json`) and iOS `.ipa` (`.github/workflows/build-ios.yml`) native build workflows remain preserved but deferred until after Global UX Polish.
