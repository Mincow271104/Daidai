# DaiDai 2.0 — English Final Presentation & Evidence Plan

- **Target Submission Deliverable:** Single **Project Presentation PDF** (submitted in **English**)
- **Submission Deadline:** **December 21, 2026, before 23:59 (Asia/Taipei, UTC+08:00)**
- **Verified Latest Code Baseline (Pre-B4):** `fix/bilingual-b3-final-hardening` @ [`d27d47ad9cecb9d8209dff7cab937058d4866849`](https://github.com/Mincow271104/Daidai/commit/d27d47ad9cecb9d8209dff7cab937058d4866849) — Ubuntu CI [`49082709519`](https://github.com/Mincow271104/Daidai/actions/runs/49082709519) (`completed / success`)
- **Repository:** `https://github.com/Mincow271104/Daidai`
- **Important Policy:** This document maps course requirements to actual verified repository evidence and pending real-device captures. Do not create synthetic screenshots, invent model names, or claim completed B4/live runs until actually executed.

---

## 1. Course Rubric & Submission Compliance Checklist

| Requirement | Weight / Impact | Current Repository Evidence Status | Action Required Before Dec 21 PDF Export |
|---|---|---|---|
| **Cover Page: YouTube Intro Video (`<= 3 min`)** | Mandatory (`-1.0` pt if missing) | `PENDING — TO BE PROVIDED AFTER RECORDING` | Record `<= 3 min` YouTube walkthrough, set Unlisted/Public access, verify playback in incognito browser, paste link on Slide 1 |
| **Colab / Implementation Access Link** | Mandatory | Mobile React Native / Expo app (not Colab) — public GitHub repo + pinned commits exist | Include public GitHub URL & verified release/commit links; do not invent a Colab notebook URL |
| **Generative AI Explanation & Real Prompt + Result UI Shots** | Core rubric (Completness 35% + Reflection/Demo 30%) | Prompt builders (`src/services/aiPrompts.ts`) & mocked suite PASS; live UI captures on `d27d47a` **`PENDING (B4)`** | Capture real app screenshots showing both prompt/input context and rendered AI response text (Home, AI Tutor, Conversation, WordContextModal) |
| **Clear AI Assistance Disclosure** | Mandatory | Academic evidence trail (`docs/project-evidence/prompts/`, `decisions/`, `bilingual-audit/`) documents human PO decisions vs agent execution | Include Slide 12 disclosure detailing AI tools used, architectural/review decisions made by student, and human-directed debugging/hardening |
| **Project Completeness** | **35% (3.5 pts)** | Automated code/test completeness verified through `d27d47a` (`49082709519`); B4 builds & physical QA **`PENDING`** | Complete B4 builds (`build-ios.yml`, Android EAS `preview` APK) & PO device regression checklist before final slides |
| **Creativity & Usefulness** | **35% (3.5 pts)** | Context-aware Taiwanese Mandarin (`zh-TW` Traditional + Pinyin + Taiwan code-switching + FSRS + Bilingual UI/AI) documented | Highlight target problem (Taiwan vs Mainland usage) and real daily/workplace utility in Taiwan |
| **Reflection & Demo** | **30% (3.0 pts)** | Engineering trade-offs documented (`B3_FINAL_HARDENING_DESIGN_RATIONALE.md`, `Architecture_Decisions.md`, `Gemini_Free_Tier_Model_Audit_Report.md`) | Summarize concrete bugs caught during review (`H1`, `H2`, cache isolation, 429 scope handling) and lessons learned |

---

## 2. Verified Implementation & Maturity Boundaries (No Overclaiming)

| Component / Capability | Actual Status as of Commit `d27d47a` | Exact Verification Reference |
|---|---|---|
| **Mobile UI, Navigation & Bilingual State (`vi` / `en` -> `zh-TW`)** | **Implemented & Automated-Verified** | `App.tsx`, 6 tabs/screens, 16 components; Option D locale hydration; `B1` (`7/7`), `B2` (`9/9`), `B2H` (`5/5`) |
| **Verified Gemini Generative Workflows (BYOK `x-goog-api-key`)** | **Implemented & Mocked-CI-Verified** *(live Gemini integration pending B4)* | Candidate/default pool in `GEMINI_FREE_TIER_MODEL_CATALOG` (`src/services/api.ts:315`, verified `2026-12-10`): `gemini-3.5-flash-lite`, `gemini-flash-lite-latest`, `gemini-3.6-flash`, `gemini-4-hydrogen`, `gemini-3.5-flash`, `gemini-3.1-flash-lite`, `gemini-3.8-flash`, `gemini-3.7-flash`, `gemini-flash-latest` (filtered via `selectAuthoritativeModelPool`). Recorded `2026-12-10` smoke-test outcomes: **HTTP 200** (`gemini-3.5-flash-lite`, `gemini-flash-lite-latest`, `gemini-3.6-flash`, `gemini-4-hydrogen`, `gemini-3.5-flash`, `gemini-3.8-flash`) vs. **HTTP 503** (`gemini-3.1-flash-lite`, `gemini-3.7-flash`, `gemini-flash-latest`). 17 `callGemini` sites + `aiPrompts.ts`; `B3` (`8/8`) + `B3H` (`5/5`) mocked |
| **Local-First SQLite (`user_version = 3`), FSRS & SHA-256 Backup** | **Implemented & Automated-Verified** *(with `node:sqlite` + v3 schema)* | `migrations.ts`, `repository.ts`, `fsrs.ts` (`ts-fsrs`), `backupService.ts`; Packages 3 & 5 + `SIT-01..08` + `B3H` |
| **Speech Pipeline (`Expo Speech`, Recording, Optional Local FastAPI + Faster-Whisper)** | **Code & Concurrency Tests Verified** *(device audio benchmark deferred to B4)* | `useRecorder.ts`, `gpu_server.py`; `test_gpu_auth.py` (`7/7`) & `test_gpu_server_concurrency.py` (`4/4`) |
| **B3 Final Hardening (`H1` Legacy Word Context & `H2` Unaccented VI Quiz Filter)** | **Implemented & Independently Code-Review Accepted (`d27d47a`)** | `offlineQuiz.ts`, `api.ts`, `wordContextUi.ts`, `WordContextModal.tsx`; `H1-01..H1-03` & `H2-01..H2-02` (`5/5`); CI [`49082709519`](https://github.com/Mincow271104/Daidai/actions/runs/49082709519) |
| **Native IPA / Android APK Builds & Full Bilingual Device Walkthrough on `d27d47a`** | **Pending B4 Authorization (`NOT EXECUTED`)** | Latest native builds exist only at earlier baselines (`0362adc` P1 iPhone tested; `e16ab08` UX-P1 & `b8b2c6c` Gemini builds historical) |
| **Cloudflare Worker Proxy & `vocabulary.meaning_en` Schema v4** | **Dormant Prototype / Deferred Future Work** | `cloudflare-worker/` unused in BYOK mode; schema stays `user_version = 3` (`vocabulary.vi` preserved) |

---

## 3. 12-Slide Outline Mapped to Existing & Pending Evidence

1. **Slide 1 — Cover:** Title (*DaiDai 2.0 — Context-Aware Taiwanese Mandarin AI Learning App*), Student/Course Metadata `[PENDING PO INPUT]`, Public GitHub URL, YouTube Demo Video (`<= 3 min`) `[PENDING — TO BE PROVIDED AFTER RECORDING]`.
2. **Slide 2 — Problem & Target Users:** Real-world gaps for international students/expats/professionals in Taiwan (Mainland Simplified vs Taiwan `zh-TW`, local slang/registers, English code-switching like `LINE Pay` / `deploy`, daily workplace jargon). Source: [FINAL_PROJECT_PROPOSAL_PUBLIC.md](./FINAL_PROJECT_PROPOSAL_PUBLIC.md).
3. **Slide 3 — Objectives & Value Proposition:** Dual-mode translation & Flash/Reasoning AI tutor + contextual vocabulary lookup + FSRS spaced repetition + local-first privacy & offline backup. Source: [DaiDai_2.0_Final_Blueprint.md](../architecture/DaiDai_2.0_Final_Blueprint.md).
4. **Slide 4 — System Architecture & Verified Models:** 6-tab React Navigation + Zustand + `expo-sqlite` (`v3`) + `expo-secure-store` BYOK + Gemini Free-Tier Pool (`gemini-3.5-flash-lite` primary + GA Flash/Hydrogen fallbacks) + `Expo Speech` + optional FastAPI/Faster-Whisper local GPU server. Source: [Gemini_Free_Tier_Model_Audit_Report.md](../testing/Gemini_Free_Tier_Model_Audit_Report.md), `src/services/api.ts:315`.
5. **Slide 5 — Core User Workflows:** Conversation Dual-Pass (Instant + Background Nuance), Home Voice/Text Capture, AI Tutor (Flash vs Reasoning), Contextual Tap Lookup (`WordContextModal`), Situational Roleplay, and FSRS Quests. Source: [Feature_Inventory_and_Relationship_Map.md](../architecture/Feature_Inventory_and_Relationship_Map.md) + `[PENDING B4 DEVICE SCREENSHOTS]`.
6. **Slide 6 — Generative AI Pipeline, Prompt Engineering & Real UI Display:** Prompt construction (`src/services/aiPrompts.ts`), structured JSON schemas, S2T/code-switching guardrails, 429 cooldown/retry fallback, plus side-by-side prompt/result real screenshots `[PENDING LIVE/B4 CAPTURES]`. Source: [B3_AI_WORKFLOW_TRACEABILITY_MATRIX.md](../bilingual-audit/B3_AI_WORKFLOW_TRACEABILITY_MATRIX.md).
7. **Slide 7 — Bilingual Engineering Challenge (`vi` / `en` Over Immutable `zh-TW`):** Decoupling App Language from Learning Language; invocation-time `requestLang` snapshots; `b3:v1:<lang>:*` cache isolation; and H1/H2 post-review hardening protecting legacy `.vi` rows & rejecting unaccented Vietnamese (`"Xin chao"`, `"Duong pho"` with `đ`/`d`). Source: [B3_FINAL_HARDENING_DESIGN_RATIONALE.md](../bilingual-audit/B3_FINAL_HARDENING_DESIGN_RATIONALE.md).
8. **Slide 8 — Iterative Development & Independent Review Process:** Chronology from Packages 1–5 -> Stage E SIT -> UX-P1 -> Gemini Model Audit -> Bilingual B1/B2/B3 + gated review cycles (`d27d47a`), showing concrete prompts and review fixes. Source: [AUDIT_EXECUTION_LOG.md](../bilingual-audit/AUDIT_EXECUTION_LOG.md).
9. **Slide 9 — Automated Testing, CI & Real Screenshots:** Matrix of automated suites (`npm test`, `H1-01..H2-02`, `B3-01..B3-08`, Python GPU `7/7` + `4/4`, `tsc`, `expo-doctor` `21/21`, Ubuntu CI [`49082709519`](https://github.com/Mincow271104/Daidai/actions/runs/49082709519)) alongside real B4 device captures `[PENDING B4]`.
10. **Slide 10 — Engineering Trade-Offs, Limitations & Future Work:** Why conservative local quiz heuristics beat brittle syllable blacklists; why keeping `user_version = 3` protects learner data until an explicit `meaning_en` v4 migration; honest BYOK vs dormant proxy trade-offs.
11. **Slide 11 — End-to-End Demo Highlights:** Guided 2–3 step highlight reel linking to the `<= 3 min` YouTube walkthrough `[PENDING RECORDING + B4 CAPTURES]`.
12. **Slide 12 — References & Transparent AI Assistance Disclosure:** Official Gemini/Expo/ts-fsrs docs; explicit separation between AI-assisted code/test drafting (Antigravity / ChatGPT advisor review) vs student ownership of problem definition, product trade-offs, security reviews, and manual verification.
