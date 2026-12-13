# DaiDai 2.0 — Gemini API Terms & Product Eligibility Assessment

- **Official Sources Reviewed:**
  - `https://ai.google.dev/gemini-api/terms` (Effective **March 23, 2026**)
  - `https://ai.google.dev/gemini-api/docs/available-regions`
- **Release Gate Decision:** **`BLOCKED — GOOGLE TERMS / PRODUCT ELIGIBILITY CLARIFICATION REQUIRED`**

## 1. Official Terms Findings (Effective March 23, 2026)

1. **Age Requirement (`>= 18`):** Users of Gemini API / AI Studio must be at least 18 years old, and API Clients must not be directed toward or likely to be accessed by individuals under 18.
2. **Developer / Professional Purpose vs. Consumer Use:** The terms explicitly state that use of Google AI Studio and the Gemini API is for developers building with Google AI models for professional or business purposes, **not for consumer use**.
3. **Regional Paid Services Mandate:** Only **Paid Services** may be used when making API Clients available to users in the **European Economic Area (EEA), Switzerland, or the United Kingdom (UK)**. (`available-regions` lists Taiwan, UK, Switzerland, and EEA member states.)
4. **Unpaid vs. Paid Data Handling:**
   - **Unpaid Services:** Google uses submitted prompts, audio/files, and generated responses to improve Google products and train/improve ML models; human reviewers may read, annotate, and process API input/output. The terms explicitly state: *"Do not submit sensitive, confidential, or personal information to the Unpaid Services."*
   - **Paid Services:** Google does not use prompts, files, or responses to improve Google products (Data Processing Addendum applies), though limited logging occurs for Prohibited Use Policy enforcement, safety, and legal compliance.
   - **Billing Definition:** Access qualifies as a "Paid Service" only when accessing the API through a Google Cloud Project with an active billing account.

## 2. Gap Analysis Against DaiDai's Current Architecture

- **Consumer-Facing Language Learning App:** DaiDai is a student/consumer mobile app for learning Taiwanese Mandarin (`app.json` has no 18+ age gate or enterprise/professional-only restriction).
- **BYOK (Bring Your Own Key) Model:** Users paste their own Gemini API key into `ApiKeySettingsModal`. The mobile client calling `generativelanguage.googleapis.com` cannot reliably verify whether a user-supplied key is backed by an Unpaid free-tier project or an active Cloud Billing Paid project.
- **Voice Data Sensitivity:** Voice recordings uploaded to Gemini Cloud for STT/translation may contain personal or identifiable information, which is incompatible with Unpaid Services terms if users do not have Paid billing or fail to avoid sensitive speech.
- **UI Disclosure Is Necessary but Insufficient:** Showing a transparent bilingual disclosure modal (`CloudAudioDisclosureModal.tsx`) improves user transparency, **but does not clear the Google Terms eligibility gate** for consumer BYOK distribution or regional EEA/UK/Switzerland rules.

## 3. Clarification Questions for Google / Legal Review

1. Does a BYOK mobile learning application where each user supplies their own Google AI Studio / Gemini API key comply with the March 23, 2026 "professional or business purposes, not for consumer use" clause?
2. For an academic/university capstone demonstration distributed to a limited set of testers (e.g., in Taiwan/Vietnam) without public App Store / Play Store distribution, what licensing or Google Cloud project arrangement is permitted?
3. If public distribution were ever pursued, would DaiDai be required to migrate from client-side BYOK to a developer-owned backend proxy backed by a Paid Cloud Billing account (and enforce 18+ / regional controls)?
4. How should a client application handle users located in EEA/Switzerland/UK if it cannot programmatically distinguish Unpaid vs. Paid BYOK keys?
5. Are there specific consent/retention notices Google requires beyond linking to `https://ai.google.dev/gemini-api/terms` when processing end-user audio?

## 4. Implemented In-App Privacy Disclosure (Commit `fc11800`)

- **First-Upload Gate:** `useCloudAudioDisclosure` + `CloudAudioDisclosureModal` (`src/components/CloudAudioDisclosureModal.tsx`) intercepts all 5 voice recording surfaces (`VoiceButton`/`HomeScreen`, `ConversationScreen`, `AiChatScreen`, `SpeakPractice`, `NativeFeedbackModal`) before first recording/upload, persisted via `app_settings` (`cloud_audio_disclosure_accepted`).
- **Settings Review:** Accessible anytime in `ApiKeySettingsModal.tsx`.
- **Honest Wording:** States that audio is uploaded to Google Gemini Cloud using the user's personal API key, explains the Unpaid vs. Paid distinction from the March 23, 2026 terms, warns against recording sensitive/personal/third-party speech without permission, links directly to `https://ai.google.dev/gemini-api/terms`, and explicitly notes that DaiDai cannot automatically verify whether a user's key uses Unpaid or Paid billing.
