# DaiDai (呆呆鸚) — Setup & Development Guide

DaiDai is a Taiwanese Mandarin learning app built with **React Native**, **Expo SDK 57**, **TypeScript**, **React Navigation v7**, **Zustand**, and **SQLite (`expo-sqlite`)**.

---

## 1. Prerequisites

- Node.js (LTS) and npm
- Google Gemini API key from [Google AI Studio](https://aistudio.google.com/) (BYOK — Bring Your Own Key)
- **Optional:** Python 3.10+ with `fastapi`, `uvicorn`, and `faster-whisper` for local GPU speech transcription (`server/gpu_server.py`)
- **Optional (Cloud Builds):** [Expo / EAS account](https://expo.dev/) for building Android `.apk` or iOS `.ipa` artifacts

---

## 2. Install Dependencies & Start the App

```bash
cd daidai-app
npm install
npx expo-doctor
npx tsc --noEmit
npx expo start
```

> **Note:** Always use `npx expo install <package>` when adding or updating Expo SDK packages so versions stay compatible with Expo SDK 57.

### Adding Your Gemini API Key (Current Behavior)

- Launch the app and open the **API Key Settings** modal in the app to enter your personal Gemini API key (BYOK).
- **Note on Security Roadmap:** Current key storage uses the existing app settings persistence; migrating API keys to `expo-secure-store`, switching to the `x-goog-api-key` header, and removing legacy `.env` fallback are planned for **Package 2** (not yet implemented).
- `cloudflare-worker/` is currently kept in the repository as a **dormant prototype** and is not the active primary backend.

---

## 3. Optional Local GPU Speech Server (`server/gpu_server.py`)

If you want faster local Whisper transcription instead of Gemini audio transcription:

1. Start the FastAPI + Faster-Whisper server on your machine (`server/gpu_server.py`, default port `8000`).
2. Enter your local server URL (e.g., `http://<LAN-IP>:8000` or tunnel URL) in the app's settings.
3. **Note on Future Auth:** Bearer-token authentication for remote/tunnel connections is planned for **Package 2** (not yet implemented).

---

## 4. Building an Android Preview APK

`eas.json` includes a `preview` profile configured to produce an installable Android `.apk` (`"android": { "buildType": "apk" }`):

```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```

For local native prebuild validation:

```bash
npx expo config --type public
```

The existing iOS build workflow is defined in `.github/workflows/build-ios.yml`.
