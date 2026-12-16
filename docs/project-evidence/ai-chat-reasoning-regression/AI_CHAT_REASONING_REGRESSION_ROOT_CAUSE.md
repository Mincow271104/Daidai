# DaiDai 2.0 — AI Chat Reasoning Regression Root-Cause Verification

- **Investigation Date:** `2026-12-16`
- **Pre-Remediation Baseline:** `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994`
- **AI Latency Remediation Commit (Where Regression Occurred):** `bbe91095b837626d1a3a1f9a72cda1995efeff8f` (`fix/ai-latency-field-suggestions-reliability`)
- **Verified Verdict:** **`HYPOTHESIS CONFIRMED`**

---

## 1. Reported User Symptom (Physical iPhone, Vietnamese, `Reasoning` Mode)

- **User Query:** *"Tôi muốn kêu họ tránh đường thì nói sao, ngoài ra còn có thể nói bao nhiêu cách"*
- **Observed UI Behavior on `bbe9109`:**
  1. Assistant rendered **one long Vietnamese prose block** containing inline Chinese phrases, Pinyin, and glosses.
  2. No structured primary Traditional Chinese phrase card, Pinyin, gloss, `variations` accordion, `key_words` accordion, or `thought_summary` appeared.
  3. UI displayed a grey italic notice: *"Đã hiển thị bản nháp Lượt 1 (bước kiểm định Lượt 2 vượt ngân sách thời gian)."*

---

## 2. Old (`0bf3b16`) vs. Remediated (`bbe9109`) Comparison

| Aspect | Old Baseline (`0bf3b16`) | Latency Remediation (`bbe9109`) | Verification Classification |
|---|---|---|---|
| **Pass 1 Output Contract** | `{ draft: STRING }` prose, `thinkingLevel: 'medium'`, `25,000 ms` generic budget | Same prose `{ draft: STRING }`, `thinkingLevel: 'medium'`, capped at `min(14,000, floor(32,000 * 0.45)) = 14,000 ms` | `VERIFIED` (source inspection) |
| **Pass 2 Budget & Thinking** | Separate fresh `25,000 ms` budget (`up to 50s` total), `thinkingLevel: 'high'` | Shared `32,000 ms` deadline (`remainingForPass2`), still `thinkingLevel: 'high'` on large 7-field `pass2Schema`, `maxAttempts: 6` | `VERIFIED` (source inspection) |
| **Pass 2 Failure Behavior** | Threw error -> UI showed error alert; **zero partial fallback** (when Pass 2 succeeded, UI always got full `pass2Schema`) | Any non-abort Pass 2 error (`DEADLINE_EXCEEDED`, `503`, `429`, `400`, JSON error) OR `remainingForPass2 <= 1500` returned `{ content: pass1Draft, tw: '', pinyin: '', vi: '', en: '', explanation: '', phrase_role: 'vocab', metadata: { partial_reasoning: true, pass2_fallback_reason } }` | `VERIFIED` & `REPRODUCED` |
| **UI Notice Accuracy** | N/A (no partial notice existed) | `AiChatScreen.tsx:620-624` unconditionally rendered `t('aiChat.partialReasoningNote')` (*"...vượt ngân sách thời gian"*) regardless of `pass2_fallback_reason` | `VERIFIED` |
| **Diagnostic Telemetry on Partial Fallback** | N/A | `api.ts:3030, 3164` hardcoded `model: 'gemini-3.5-flash-lite'`, `status: 200`, and dropped non-deadline `errorCategory` | `VERIFIED` |
| **Pass 1 Failure Guard** | Continued to Pass 2 with empty `pass1Draft` | Still continued to Pass 2 with empty `pass1Draft` if Pass 1 threw non-abort error | `VERIFIED` |
| **`T-REL-09` Assertion Strength** | N/A | Only checked `partialReply.content.includes('不好意思')` and `partial_reasoning === true`, never asserting `tw`, `pinyin`, `vi`, `variations`, `phrase_role`, or error-notice accuracy | `VERIFIED` |

---

## 3. Confirmed Root Cause & Retrospective Scope Note

1. **Direct Code Cause of Raw Prose Output:** `sendAiChatMessage()` (`bbe9109`) added a partial fallback when Pass 2 failed or ran out of time, returning `pass1Draft` (pure prose from `{ draft: STRING }`) while zeroing out `tw`, `pinyin`, `vi`, `en`, `explanation`, `variations`, `key_words`, `thought_summary`, and hardcoding `phrase_role: 'vocab'`. Because `AiChatScreen.tsx` keys all structured cards and accordions off `hasTw`, `hasThought`, `hasVariations`, and `hasVocab`, the screen collapsed into a single long prose paragraph.
2. **Direct Cause of Higher Pass 2 Failure Rate + Misleading Notice:** Keeping `thinkingLevel: 'high'` for Pass 2 on the large 7-field `pass2Schema` inside the tightened `32s` shared budget (after a `'medium'` Pass 1 up to `14s`) left limited latency headroom on 4G/LTE; furthermore, the catch block caught *all* non-abort errors (503, 429, 400, JSON error) while `AiChatScreen.tsx` unconditionally displayed *"vượt ngân sách thời gian"*.
3. **Retrospective Diagnostic Limitation:** Because no device diagnostics report from that exact iPhone session was archived, the **exact wire failure** on that specific 4G run (deadline expiry vs `high`-thinking `AbortError` vs transient `503`/`429`) is classified as **`NOT RETROSPECTIVELY RECONSTRUCTABLE`** from the screenshot alone; however, **all failure paths produce the exact observed symptom in `bbe9109`**, which was deterministically reproduced in code and tests.
