# DaiDai 2.0 — Gemini API Terms & Product Eligibility Assessment (Re-Verified 2026-12-13)

- **Access Date:** `2026-12-13` (Asia/Taipei)
- **Release Gate Decision:** **`BLOCKED — AUTHORITATIVE GOOGLE / LEGAL PRODUCT-ELIGIBILITY CLARIFICATION REQUIRED`**
- **Authoritative Google Sources Re-Verified:**
  1. **Gemini API Additional Terms of Service:** `https://ai.google.dev/gemini-api/terms` *(Effective Date: March 23, 2026)*
  2. **Gemini API Available Regions:** `https://ai.google.dev/gemini-api/docs/available-regions`
  3. **Google APIs Terms of Service:** `https://developers.google.com/terms`
  4. **Google Generative AI Prohibited Use Policy:** `https://policies.google.com/terms/generative-ai/use-policy`

## 1. Authoritative Terms Summary & Comparison with DaiDai

1. **Age Requirement (`>= 18`):** Users must be 18+, and API Clients must not be directed toward or likely to be accessed by under-18 users. *(DaiDai `app.json` has no age-restriction enforcement.)*
2. **Professional / Business Purpose vs. Consumer Use:** Gemini API / AI Studio terms state use is for developers building with Google AI models for professional or business purposes, **not for consumer use**. *(DaiDai is a consumer-facing language learning mobile app.)*
3. **Regional Availability & EEA/UK/Switzerland Paid Mandate:** Taiwan and Vietnam are supported regions; EEA, Switzerland, and the UK require **Paid Services** only (Cloud Project with active Cloud Billing). *(Client-side BYOK calls to `generativelanguage.googleapis.com` cannot reliably distinguish Unpaid vs. Paid user keys or enforce user region.)*
4. **Unpaid vs. Paid Data Use & Prohibited Use Policy:** Unpaid Services use prompts/audio/responses to improve Google products and allow human review, and explicitly prohibit submitting sensitive, confidential, or personal information. Paid Services exclude prompts/responses from product improvement (with limited safety/Prohibited Use Policy logging). Voice recordings may contain personal/third-party speech.

## 2. Clarification Questions for Google / Legal Counsel (Draft Only)

1. Is DaiDai's end-user BYOK mobile language-learning model eligible under the "professional or business purposes, not for consumer use" clause?
2. Does a limited university capstone demonstration with invited adult testers differ materially from public consumer distribution?
3. Are client-side BYOK keys acceptable, and if so, how should Paid vs. Unpaid billing status be determined?
4. What constraints apply if a future public release could be accessed by users under 18?
5. What additional consent, retention, regional, or data-processing requirements apply to user voice recordings?
