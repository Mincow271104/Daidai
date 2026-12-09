# DaiDai 2.0 — Approved Architecture Decisions

These decisions were finalized during Rounds 1–3 of architecture review between the Project Owner, ChatGPT (Advisor), and Gemini Hydrogen 4:

1. **Preserve Existing Foundation:** Keep React Native, Expo SDK 57, TypeScript, React Navigation v7 (6-tab layout), Zustand, and SQLite (`expo-sqlite`). No unnecessary large refactoring or migration to Expo Router.
2. **Gemini BYOK as Primary AI Model:** Users supply their own Gemini API key. `cloudflare-worker/` remains dormant in the repository as a future optional prototype.
3. **Package 2 Security Scope:** `expo-secure-store` migration (one entry per key with verified read-back), `x-goog-api-key` header migration, removal of `EXPO_PUBLIC_GEMINI_API_KEY` fallback, and Bearer token authentication for remote/LAN/tunnel `server/gpu_server.py` connections belong strictly to Package 2.
4. **Package 3 Database & FSRS Scope:** Versioned `PRAGMA user_version` migrations, `phrase_role`, `distractors_json`, safe composite deduplication, unified FSRS due-count queries, and streamlined FSRS rating bar (`Hard` / `Good` / `Easy` on correct, auto-`Again` on incorrect) belong to Package 3.
5. **Package 4 Speech & Conversation Scope:** Device-validated audio recording presets (16 kHz vs 44.1 kHz comparison before locking), FastAPI non-blocking inference, context-aware conversation, and roleplay upgrades belong to Package 4.
6. **Package 5 Analytics & Evaluation Scope:** Learning analytics, vocabulary backup/restore, pronunciation attempt history, and final academic evaluation belong to Package 5.
7. **Package-by-Package Approval Gate:** Each Package must be committed to its own feature branch, verified, and reviewed by the Owner and ChatGPT before the next Package begins.
