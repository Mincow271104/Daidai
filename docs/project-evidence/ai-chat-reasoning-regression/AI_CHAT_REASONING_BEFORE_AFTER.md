# DaiDai 2.0 — AI Chat Reasoning: Before vs. After Comparison

| Dimension | `0bf3b16` (Pre-Remediation) | `bbe9109` (Latency Remediation) | `fbc30f3` (Reasoning Regression Fix) |
|---|---|---|---|
| **Pass 1 Schema & Thinking** | Prose `{ draft: STRING }`, `'medium'`, `25s` generic budget | Prose `{ draft: STRING }`, `'medium'`, `<= 14s` cap | **Structured learner-safe JSON** (`primary_phrase`, `variations`, `key_words`, `thought_summary`, `cultural_insight`, no `audit_notes`), `'low'` |
| **Pass 2 Schema & Thinking** | `pass2Schema`, `'high'`, fresh `25s` (`up to 50s` total) | `pass2Schema`, `'high'`, shared `32s` (`remainingForPass2`), `maxAttempts: 6` | `pass2Schema`, `'medium'`, shared **`36s`**, `MIN_PASS2_REMAINING_MS = 4_000`, `maxAttempts: 2..4` |
| **If Pass 1 Fails** | Still ran Pass 2 with empty `pass1Draft` | Still ran Pass 2 with empty `pass1Draft` | **Stops cleanly**; never calls Pass 2 on an empty draft (`R-11`) |
| **If Pass 2 Fails (Non-Abort)** | Threw error alert (no partial output) | Returned raw prose `pass1Draft` with empty `tw`/`pinyin`/`vi`/`variations` (`phrase_role: 'vocab'`) | Returns **validated structured Pass 1 result** preserving `tw`, `pinyin`, `vi`/`en`, `phrase_role`, `variations`, `key_words`, `thought_summary`, tagged `partial_reasoning: true` |
| **Partial Warning Copy** | None | Always claimed *"exceeded time budget"* regardless of error | **Accurately distinguishes** Time/Timeout vs Service/Rate-Limit/Network vs Billing/Auth vs Structural/Bad-Request (`resolvePartialReasoningNoticeKey`) |
| **Diagnostics on Partial Fallback** | None | Hardcoded `model: 'gemini-3.5-flash-lite'`, `status: 200` | Logs real `pass1Model`, classified HTTP `status`, `errorCategory`, and `pass2_reason:<CODE>` |
| **Caller Abort (`Signal`)** | Not wired in `AiChatScreen` | Wired, propagated `REQUEST_ABORTED` | Preserved across both passes (`R-09`, `R-10`) |
| **Automated Coverage** | Basic structural check | `T-REL-09` checked prose substring only | **`R-01..R-16` (`13/13` blocks)** + upgraded `T-REL-09` (`156/156` total) |

*Note: Live network timings on physical iPhone 4G/LTE are NOT claimed here and remain pending Product Owner execution of [AI_CHAT_REASONING_DEVICE_RETEST_CHECKLIST.md](./AI_CHAT_REASONING_DEVICE_RETEST_CHECKLIST.md).*
