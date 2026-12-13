# DaiDai 2.0 — B3 `ai_cache` & Context Localization Matrix

Exact audit of all SQLite `ai_cache` keys across `src/services/api.ts` and `src/services/conversationContext.ts` on `feature/bilingual-b3-ai-localization` (`6259b61437356c16d62c4fc4da9789fe077d6bb8`).

---

## 1. Cache Key Inventory & Isolation Rules

| Workflow / Function | Source Location | Cache Key Pattern (`b3:v1:<lang>:*` or Neutral) | Locale Isolation Strategy | Legacy Cache Fallback Allowed? | Verification |
|---|---|---|---|---|---|
| `analyzeText()` | `src/services/api.ts:1588-1589` | `b3:v1:${reqLang}:analyze2:${fieldKey}:${normalized}:${spokenPinyin}` / `b3:v1:${reqLang}:analyze2:${fieldKey}:${normalized}` | Scoped by `reqLang`, `fieldKey`, normalized input, and optional Pinyin | **No** — prevents `'vi'` glosses/explanations leaking in `'en'` mode | `B3-04` PASS |
| `analyzeChunks()` | `src/services/api.ts:1815` | `b3:v1:${reqLang}:chunks:${normSentence}` | Scoped by `reqLang` and normalized Chinese sentence | **No** | `B3-04` PASS |
| `explainWordInContext()` | `src/services/api.ts:1868` | `b3:v1:${reqLang}:wordctx:${normWord}:${normSentence}` | Scoped by `reqLang`, normalized word, and sentence *(also verified in `H1-03` @ `d27d47a` across local-first + Deep AI analysis)* | **No** — prevents Vietnamese `general_meaning`/`example_vi` leaking in `'en'` | `B3-04`, `H1-03` PASS |
| `classifyTopicForContent()` | `src/services/api.ts:1991` | `topic_clf:${normalizeSearchText(trimmed).slice(0, 40)}` | **Intentionally locale-neutral** (output is canonical key `topic_key` e.g. `work`, `daily`) | Shared safely across `'vi'` and `'en'` | `B3-04` PASS |
| `analyzeBackgroundSecondPass()` | `src/services/api.ts:2638` | `b3:v1:${reqLang}:bg_analysis_${sender}_${fieldKey}_${spokenText.trim()}` | Scoped by Pass 1's `reqLang`, `sender`, `fieldKey`, and trimmed text | **No** — prevents mixed-locale Pass 2 chunks/notes | `B3-03`, `B3-04` PASS |
| `translateConversationTurn()` | `src/services/api.ts:2794` | `b3:v1:${reqLang}:conv_turn_exact:${sender}:${fieldKey}:${normSpoken}` | Scoped by `reqLang`, `sender`, `fieldKey`, normalized text | **No** | `B3-04` PASS |
| `translateInstantFirstPass()` (context-dependent) | `src/services/conversationContext.ts:117` | `b3:v1:${effLang}:conv_ctx:${sender}:${fieldKey}:${reg}:${ctx}:${normalizedText}` | Scoped by `effLang`, `sender`, `fieldKey`, register, context fingerprint, and text | **No** | `B3-03`, `B3-04` PASS |
| `translateInstantFirstPass()` (standalone exact) | `src/services/conversationContext.ts:119` | `b3:v1:${effLang}:conv_exact:${sender}:${fieldKey}:${reg}:${normalizedText}` | Scoped by `effLang`, `sender`, `fieldKey`, register, and text | **No** | `B3-03`, `B3-04` PASS |

---

## 2. Design Guarantees

1. **Zero Unscoped Legacy Reads:** Pre-B3 keys (`analyze2:*`, `chunks:*`, `wordctx:*`, `bg_analysis_*`, `conv_turn_exact:*`, `conv_ctx:*`, `conv_exact:*`) are never read or migrated as fallbacks, avoiding cross-locale leakage when existing users toggle to English.
2. **Version Prefixing (`b3:v1:<lang>:`):** Future additive prompt/schema revisions can bump `b3:v2:<lang>:` cleanly without touching SQLite table schemas (`PRAGMA user_version = 3`).
3. **Neutral Classification Optimization:** `topic_clf:*` avoids redundant Gemini quota calls across language toggles because canonical topic keys (`TopicKey`) are already rendered through UI dictionaries (`src/constants/topics.ts`).
