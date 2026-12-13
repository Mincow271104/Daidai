# DaiDai 2.0 — Preliminary Future Public-Distribution Considerations (Not a Course Submission Gate)

> **Executive Note (Reframed 2026-12-13):** DaiDai 2.0 is currently an **academic course prototype** and has **not been publicly released**. This document records preliminary Gemini API terms and data-handling questions that should be revisited before any decision to distribute the app publicly or commercially. This repository audit does not provide a legal determination about the exact academic demonstration context, and **this future-distribution review is not, by itself, a course submission blocker**. The project must still follow applicable course, institutional, platform, and data-handling requirements for its current demonstration.

- **Access Date:** `2026-12-13` (Asia/Taipei)
- **Authoritative Clarification Status:** `NO AUTHORITATIVE CASE-SPECIFIC CLARIFICATION OBTAINED`
- **Future Public-Release Readiness:** **`OPEN QUESTION — REQUIRES FURTHER REVIEW BEFORE PUBLIC DISTRIBUTION`**
- **Authoritative Google Sources Checked (`2026-12-13`):**
  1. **Gemini API Additional Terms of Service:** `https://ai.google.dev/gemini-api/terms` *(Effective Date: March 23, 2026)*
  2. **Gemini API Available Regions:** `https://ai.google.dev/gemini-api/docs/available-regions`
  3. **Google APIs Terms of Service:** `https://developers.google.com/terms`
  4. **Google Generative AI Prohibited Use Policy:** `https://policies.google.com/terms/generative-ai/use-policy`

---

## 1. Separation of Source Text, Code Facts, Interpretation, and Open Questions

- **`OFFICIAL SOURCE TEXT / REQUIREMENT`:**
  1. **Age (`>= 18`):** Users of Gemini API / AI Studio must be at least 18 years old, and API Clients must not be directed toward or likely to be accessed by individuals under 18.
  2. **Purpose:** Terms state use of Google AI Studio and Gemini API is for developers building with Google AI models for *"professional or business purposes, not for consumer use."*
  3. **Regions & Paid Mandate:** Taiwan and Vietnam appear in supported regions; EEA, Switzerland, and the UK require **Paid Services** only (a Cloud Project with an active Cloud Billing account).
  4. **Unpaid vs. Paid Data Use:** Unpaid Services allow Google to use submitted prompts, audio/files, and outputs to improve products/ML and allow human reviewers to process them, and state: *"Do not submit sensitive, confidential, or personal information to the Unpaid Services."* Paid Services exclude prompts/responses from product improvement (with limited safety/Prohibited Use Policy logging).

- **`PROJECT FACT VERIFIED IN CODE`:**
  1. `src/services/geminiTransport.ts` posts directly to `https://generativelanguage.googleapis.com/v1beta/models/${params.model}:generateContent` using the user-supplied `x-goog-api-key` header (BYOK).
  2. The mobile client has **no endpoint or mechanism** to inspect whether a user-entered BYOK key belongs to an Unpaid free-tier project or a Paid Cloud Billing project, and `app.json` contains no age-verification or geofencing controls.
  3. `CloudAudioDisclosureModal.tsx` displays a bilingual notice before first voice recording/upload, linking to `https://ai.google.dev/gemini-api/terms` and stating DaiDai cannot verify billing status.

- **`PRELIMINARY INTERPRETATION`:**
  - If the Product Owner ever pursues public or commercial consumer distribution, the current BYOK consumer-learning architecture raises unresolved questions under the March 23, 2026 terms.
  - Neither academic-prototype status nor an in-app disclosure modal can be assumed to grant legal exemption or compliance approval.

- **`UNRESOLVED QUESTION` (Deferred Unless Public Distribution Is Pursued):**
  1. Whether DaiDai's end-user BYOK mobile language-learning model is eligible under *"professional or business purposes, not for consumer use."*
  2. Whether a limited university capstone demonstration with invited adult testers differs materially from public consumer distribution.
  3. Whether client-side BYOK keys are acceptable and how Paid vs. Unpaid billing status would need to be handled.
  4. What constraints apply if any future release could be accessed by users under 18.
  5. What additional consent, retention, regional, or data-processing requirements apply to user voice recordings.
