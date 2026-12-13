# DaiDai 2.0 — Human Translation Quality Review Rubric

- **Review Status:** `NOT REVIEWED` *(do not mark reviewed until a human reviewer scores real live outputs)*
- **Acceptance Threshold (for One-Call Promotion Gate):**
  - Zero critical semantic errors on `highRiskTags` (negation, numbers, prices, dates, times, names, speaker direction).
  - Chinese character CER within `+1.0` percentage point of baseline.
  - Mean Human Rubric score within `0.2` points of baseline on the 1–5 scale.

## 1. Per-Sample Scoring Dimensions (1–5 Scale)

| Dimension | 1 (Unacceptable) | 3 (Acceptable w/ minor flaw) | 5 (Native / Accurate) |
|---|---|---|---|
| **1. Meaning & Intent Preservation** | Core intent lost or reversed | Main intent clear, minor nuance lost | Exact meaning and pragmatic intent |
| **2. Negation / Modality Preservation** | Negation/modal flipped or dropped | Slight hedging difference | Exact polarity and modality |
| **3. Numbers, Prices, Dates, Times, Entities** | Wrong digit, currency, time, or entity | Minor formatting difference only | All quantities/entities exact |
| **4. Natural Taiwanese Traditional Chinese** | Simplified chars or awkward Mainland phrasing | Valid Traditional, slightly stiff | Natural Taiwan Mandarin (`zh-TW`) |
| **5. Pinyin Correctness & Alignment** | Missing, CJK inside Pinyin, or wrong tones | Minor spacing/tone-sandhi issue | Accurate syllable-aligned Pinyin |
| **6. VI / EN Gloss Quality & Completeness** | Missing or misleading gloss | Understandable with minor awkwardness | Clear, complete VI/EN gloss |
| **7. Speaker-Direction (`me` vs `partner`)** | Wrong speaker perspective | Slight ambiguity | Exact speaker direction |

## 2. High-Risk Fact Checklist (Zero-Tolerance Critical Errors)

| Sample ID | Variant (`A` / `B`) | High-Risk Tag | Expected Fact | Model Output Fact | Pass / Critical Fail | Reviewer Notes |
|---|---|---|---|---|---|---|
| `<sample_id>` | `<A/B>` | `<numbers/negation/...>` | `<expected>` | `<observed>` | `NOT REVIEWED` | |
