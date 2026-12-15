# DaiDai 2.0 — Course Project Evidence Update (AI Latency & Field Reliability Remediation)

- **Date:** `2026-12-15` (Asia/Taipei)
- **Project Framing:** Academic Course Prototype *(submitted for university project evaluation before Dec 21, 2026; not publicly released)*
- **Verified Code Branch & SHA:** `fix/ai-latency-field-suggestions-reliability` @ [`bbe91095b837626d1a3a1f9a72cda1995efeff8f`](https://github.com/Mincow271104/Daidai/commit/bbe91095b837626d1a3a1f9a72cda1995efeff8f)
- **Ubuntu CI Run:** [`49566190039`](https://github.com/Mincow271104/Daidai/actions/runs/49566190039) (`completed / success`, `1m08s`)
- **iOS Unsigned IPA Run:** [`49566475877`](https://github.com/Mincow271104/Daidai/actions/runs/49566475877) (`completed / success`, `7m49s`, `daidai.ipa` SHA-256 `0BB8E9E76B1914F20DF19CA890CBA77331475B532E711B1130229570AD944BFB`)

---

## 1. Academic Development & Problem-Solving Narrative (Usable in Course PDF Reflection)

1. **Empirical Root-Cause Isolation Before Coding:** Real physical-iPhone testing on cellular 4G uncovered a `"Loading..."` spinner hang in **Daily Life** and a validation failure (`"All returned term suggestions failed validation."`) in **Information Technology** on baseline commit `0bf3b16`. Rather than guessing, controlled probes isolated the root causes (`AI-AUD-01`..`11`): primary model `gemini-3.5-flash-lite` 503 volatility coupled with omitted `thinkingConfig` hangs (`14,002–14,012 ms`) on non-lite fallback models, an unexpanded `1024`-token ceiling for 14-item structured JSON, uncleaned parenthetical Hanzi in Pinyin, blind diagnostics stripping validation metrics, missing `AbortController`/cache lifecycle in `FieldScreen`, and un-profiled sibling lookups.
2. **Evidence-Grounded Engineering Fix (`bbe9109`):** Implemented 11 targeted remediations spanning `GEMINI_TASK_PROFILES`, `gemini-3.1-flash-lite` prioritization, `2048`-token field ceiling + deterministic Pinyin sanitization + single bounded retry, allowlisted structured validation telemetry, `FieldSuggestionRequestManager` + 15-min locale cache + domain-scoped exclusions, SHA-256 persisted capability discovery, shared Reasoning deadline with partial Pass 1 preservation, and cross-screen `AbortController` cleanup.
3. **Rigorous Verification & Artifact Integrity:** Verified `143/143` unique automated assertions (`132` JS/Node across 15 suites + `11` Python GPU tests), `tsc`, `21/21` `expo-doctor`, secret scan (`0` hits), Ubuntu CI `49566190039`, and unsigned iOS IPA build `49566475877`—all **without fabricating device results or mutating historical audit records**.

---

## 2. Updated Evidence Index & Outstanding Product Owner Gates

All 12 detailed engineering documents reside in `docs/project-evidence/ai-latency-field-fixes/`:
- [AI_LATENCY_AND_FIELD_FIX_IMPLEMENTATION_REPORT.md](./AI_LATENCY_AND_FIELD_FIX_IMPLEMENTATION_REPORT.md)
- [FIELD_TERM_SUGGESTIONS_VALIDATION_FIX.md](./FIELD_TERM_SUGGESTIONS_VALIDATION_FIX.md)
- [FIELD_LOADING_CANCELLATION_CACHE_FIX.md](./FIELD_LOADING_CANCELLATION_CACHE_FIX.md)
- [GEMINI_MODEL_ROUTING_AND_FALLBACK_POLICY.md](./GEMINI_MODEL_ROUTING_AND_FALLBACK_POLICY.md)
- [AI_WORKFLOW_LATENCY_BEFORE_AFTER.md](./AI_WORKFLOW_LATENCY_BEFORE_AFTER.md)
- [AI_CANCELLATION_AND_SESSION_LIFECYCLE_REVIEW.md](./AI_CANCELLATION_AND_SESSION_LIFECYCLE_REVIEW.md)
- [AI_DIAGNOSTICS_PRIVACY_AND_FAILURE_CODES.md](./AI_DIAGNOSTICS_PRIVACY_AND_FAILURE_CODES.md)
- [AI_REMEDIATION_TEST_PLAN_AND_RESULTS.md](./AI_REMEDIATION_TEST_PLAN_AND_RESULTS.md)
- [IOS_IPA_BUILD_AND_INSTALLATION_EVIDENCE.md](./IOS_IPA_BUILD_AND_INSTALLATION_EVIDENCE.md)
- [PRODUCT_OWNER_AI_RETEST_CHECKLIST.md](./PRODUCT_OWNER_AI_RETEST_CHECKLIST.md)
- [AI_AUDIT_ISSUE_REGISTER.md](./AI_AUDIT_ISSUE_REGISTER.md)
- [COURSE_EVIDENCE_UPDATE.md](./COURSE_EVIDENCE_UPDATE.md)

**Pending Product Owner Actions Before Dec 21, 2026 PDF Submission:**
1. Sideload `daidai.ipa` (`49566475877`) onto iPhone and sign off **`PO-AI-FIX-01..13`** on 4G/LTE & Wi-Fi.
2. Capture genuine, key-redacted screenshots (`SHOT-01..10`) and record the `<= 3 min` YouTube demo video.
3. Assemble and submit the English Project Presentation PDF citing [`bbe9109`](https://github.com/Mincow271104/Daidai/commit/bbe91095b837626d1a3a1f9a72cda1995efeff8f), CI [`49566190039`](https://github.com/Mincow271104/Daidai/actions/runs/49566190039), IPA [`49566475877`](https://github.com/Mincow271104/Daidai/actions/runs/49566475877), and honest course-prototype boundaries.
