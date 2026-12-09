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
5. **Owner & Advisor Approval Gate:** Each Package must be committed to its own feature branch, verified, and explicitly approved by the Owner and ChatGPT before merging or starting the next Package. Package 1 is currently in **re-review** after review corrections (`4cee4f7`).
