> **Public Archival Copy:** Derived from the original FINAL_PROJECT_PROPOSAL.md with personal identity/contact fields (Student Name, Student Email) redacted for public GitHub archival. The unredacted original copy is retained separately by the project owner for official academic submission.

# 期末專案發想 (Final Project Proposal)
**Course:** Software Engineering / Mobile Application Development / Human-Computer Interaction Capstone  
**Submission Title Format:** `[學號 / Student ID] [系級 / Department] [姓名 / Name] DaiDai (呆呆) — Context-Aware Taiwanese Mandarin AI Learning Ecosystem`  
**Student Name:** [REDACTED IN PUBLIC ARCHIVE]
**Student Email:** [REDACTED IN PUBLIC ARCHIVE]
**Repository:** [https://github.com/Mincow271104/Daidai.git](https://github.com/Mincow271104/Daidai.git)  
**Target Platform:** iOS (Sideload / AltStore) & Android (APK / Expo)

---

## 1. Executive Summary & Problem Motivation

### 1.1. Project Overview
**DaiDai (呆呆)** is a cross-platform, local-first mobile learning application specifically designed to bridge the pragmatic, linguistic, and cultural gap for foreign students, expatriates, and immigrant professionals living in Taiwan. By orchestrating a **Dual-Pass Generative AI Reasoning Pipeline** (Google Gemini Flash & Reasoning) with the modern **Free Spaced Repetition Scheduler (FSRS-5)** algorithm and an offline-first SQLite database, DaiDai delivers authentic, context-aware Taiwanese Traditional Chinese (繁體中文) acquisition that mainstream language apps fail to address.

```mermaid
flowchart LR
    A["Mainstream Language Apps\n(Duolingo, HelloChinese)"] -->|Drawback| B["PRC-Centric Mandarin\nSimplified (简体字)\nGeneric Vocabulary"]
    C["Real Living Experience\nin Taiwan"] -->|Friction & Misunderstandings| D["High-Context Pragmatics\nTraditional (繁體字)\nTaiwanese Idioms & Tone"]
    
    style A fill:#fee2e2,stroke:#ef4444,stroke-width:2px;
    style B fill:#fef2f2,stroke:#f87171,stroke-width:1px;
    style C fill:#dcfce7,stroke:#22c55e,stroke-width:2px;
    style D fill:#f0fdf4,stroke:#4ade80,stroke-width:1px;
    
    subgraph Solution["The DaiDai Solution"]
        E["DaiDai Mobile App\nDual-Engine AI + FSRS-5"]
    end
    B -.->|Displaced by| E
    D ==>|Directly Solved by| E
```

### 1.2. Problem Statement & Market Gap
Despite Mandarin being one of the most studied languages globally, over **90% of existing commercial language learning platforms** (Duolingo, SuperChinese, HelloChinese, LingoDeer) cater exclusively to standard Beijing-accented Mainland Chinese (Putonghua / 普通話) written in Simplified characters (簡體字). 

When foreign students and professionals arrive in Taiwan, they face immediate linguistic disorientation:
1. **Script & Phonetic Barrier:** Taiwan officially and universally uses Traditional Chinese characters (繁體中文) alongside Zhuyin Fuhao (Bopomofo) and Taiwan-specific tone sandhi, whereas standard apps teach Simplified characters.
2. **Lexical Disconnect:** Fundamental everyday terminology diverges drastically:
   - Mobile power bank: Taiwan says `行動電源` (xíngdòng diànyuán), whereas mainland apps teach `充電寶` (chōngdiànbǎo).
   - Ride-hailing / Taxi: Taiwan uses `計程車` / `多元化計程車`, whereas mainland apps teach `打車` / `網約車`.
   - Business tax invoice: Essential for all Taiwanese retail purchases is `統一編號` / `統編` (tǒngbiān), a concept nonexistent in foreign curricula.
3. **High-Context Pragmatic Ambiguity:** Taiwanese communication relies heavily on polite, face-saving indirectness (Epistemic Humility). Phrases such as:
   - *"這件事再看看好了"* (*"Let's look into this again later."*)
   - *"這個想法滿特別的，我們先記下來。"* (*"This idea is quite unique, let's take note of it first."*)  
   Standard AI chatbots often misinterpret these as definite rejections or absolute approvals. In reality, they are diplomatic stalling mechanisms (*"tín hiệu hoãn binh"*) designed to maintain interpersonal harmony (`以和為貴`).

DaiDai is engineered from the ground up to solve these exact friction points.

---

## 2. Core System Architecture & Conceptual Diagrams

### 2.1. End-to-End System Architecture

DaiDai utilizes a modern decoupled, offline-first mobile architecture. The client handles all rendering, local spaced repetition scheduling, and audio processing locally, communicating with cloud AI services via a resilient API management layer.

```mermaid
flowchart TD
    subgraph Client["DaiDai Mobile Client (React Native + Expo SDK 57)"]
        UI["UI Layer\n- AiChatScreen\n- ConversationScreen\n- VocabScreen (FSRS)\n- QuestScreen (Gamified)"]
        State["State Management\n(Zustand Store)"]
        LocalDB[("Local SQLite Database\n(WAL Mode)\n- Vocabulary & Chunks\n- FSRS-5 Stability/Difficulty\n- Chat History & Quota Logs")]
        ClickSentence["Interactive Parser\n(ClickableSentence Component)"]
    end

    subgraph AudioEngine["Audio & Speech Processing Engine"]
        TTS["Expo Speech TTS\n(Taiwanese Mandarin voice)"]
        LocalGPU["Local GPU Server (Optional)\nFastAPI + Faster-Whisper\nCloudflare Tunnel (0 Quota)"]
    end

    subgraph AIRuntime["Intelligent Cloud AI Engine (Google Gemini API)"]
        KeyRotator["Resilient Key Rotator\n& Quota Tracker (RPM/RPD)"]
        FlashEngine["Flash Engine (Single-Pass)\ngemini-3.5-flash-lite\n(Latency: ~1.4s, Low Token)"]
        ReasoningPipeline["Reasoning Engine (2-Pass Pipeline)\nPass 1: Context Drafter\nPass 2: Quality Auditor & Refiner"]
        LocalSanitizer["0ms Programmatic Sanitizer\n- Regex Traditional Cleaner\n- 1-to-1 Pinyin Validator"]
    end

    UI --> State
    State <--> LocalDB
    UI --> ClickSentence
    ClickSentence --> LocalDB
    UI <--> AudioEngine

    State --> KeyRotator
    KeyRotator --> FlashEngine
    KeyRotator --> ReasoningPipeline
    ReasoningPipeline --> LocalSanitizer
    FlashEngine --> LocalSanitizer
    LocalSanitizer --> UI
```

---

### 2.2. Dual-Engine AI Chatbot Workflow (Flash vs. 2-Pass Reasoning)

To balance **speed (for rapid daily lookups)** and **deep cultural discernment (for office politics and idioms)**, DaiDai implements a dual-mode AI pipeline:

```mermaid
sequenceDiagram
    autonumber
    actor Learner as Foreign Learner
    participant App as DaiDai App (UI & State)
    participant Pass1 as Pass 1: Context Drafter (Medium Thinking)
    participant Pass2 as Pass 2: Quality Auditor (High Thinking)
    participant Sanitizer as Programmatic Sanitizer (0ms)

    alt Flash Mode (Speed & Simplicity)
        Learner->>App: Submits quick question (e.g., "What is 統編?")
        App->>Pass1: Single call (gemini-3.5-flash-lite, minimal thinking)
        Pass1-->>Sanitizer: Structured JSON (role='vocab'/'recommended')
        Sanitizer-->>App: Validated Traditional Chinese & 1-to-1 Pinyin
        App-->>Learner: Instant response in < 1.5 seconds
    else Reasoning Mode (Deep Cultural & Pragmatic Scrutiny)
        Learner->>App: "My Taiwanese boss said: 這件事再看看好了. Is he rejecting me?"
        App->>Pass1: Generate Draft (Analyze literal meaning vs social etiquette)
        Pass1-->>Pass2: Raw Draft + Pragmatic Context
        Note over Pass2: Independent Quality Audit<br/>1. Enforce Epistemic Humility (no extreme assumptions)<br/>2. Guarantee 1-to-1 Pinyin alignment<br/>3. Verify 100% Traditional Characters<br/>4. Tag role: 'quote' and preserve original text
        Pass2-->>Sanitizer: Audited JSON + Pedagogy Notes (audit_notes logged in __DEV__)
        Sanitizer->>Sanitizer: Strip accidental spaces, enforce Traditional Chinese
        Sanitizer-->>App: Final payload (Content + Primary Phrase + Variations + Keywords)
        App-->>Learner: Dynamic Badge: "Câu trích dẫn (Đối tác nói)" + Balanced Interpretation
    end
```

---

### 2.3. Cognitive Learning & Memory Loop (FSRS-5 Spaced Repetition)

DaiDai does not treat chat as disposable text. Every phrase, word, or error discovered in chat directly feeds into the **Free Spaced Repetition Scheduler (FSRS-5)** loop:

```mermaid
stateDiagram-v2
    [*] --> NewWord: Discovered via AI Chat or Situational Quest
    NewWord --> Learning: User taps word via ClickableSentence
    Learning --> ReviewState: Saved to SQLite (State: New, Stability: 0, Difficulty: 0)
    
    state ReviewState {
        CardPrompt: Flashcard Display (Pinyin + Context Sentence)
        Evaluate: User Self-Evaluation (Again, Hard, Good, Easy)
        CardPrompt --> Evaluate
    }

    Evaluate --> FSRSCalculator: Input Rating & Elapsed Days
    
    state FSRSCalculator {
        ComputeStability: Recalculate Stability S'
        ComputeDifficulty: Recalculate Difficulty D'
        ComputeInterval: Compute Optimal Interval (I = S * Factor)
    }

    FSRSCalculator --> ScheduledReview: Updated Next Review Timestamp
    ScheduledReview --> ReviewState: Due Date Reached (Local Notification)
    Evaluate --> Lapsed: Rating == "Again" (Forget)
    Lapsed --> Learning
```

---

## 3. Detailed Feature Breakdown

### 3.1. Dual-Mode AI Tutor (Flash & 2-Pass Reasoning)
- **Flash Mode:**
  - Powered by Google Gemini 3.5 Flash-Lite with minimal thinking tokens.
  - Generates answers within **1,200ms – 1,800ms**, ideal for live conversational situations (e.g., standing in front of a convenience store cashier asking how to request a hot beverage).
- **Reasoning Mode (2-Pass Quality Audit):**
  - **Pass 1 (Drafting):** Explores colloquial idioms, cultural customs, and polite speech registers.
  - **Pass 2 (Auditing):** An independent auditor agent checks for:
    - *Orthographic Purity:* Purges any Simplified Chinese characters (e.g., changing `过` to `過`, `线` to `線`).
    - *Epistemic Humility:* Forbids definitive conclusions on ambiguous statements without explicit context (e.g., refraining from claiming a boss *"definitely rejects"* a proposal).
    - *Zero Bloat:* Hides unnecessary grammatical breakdown cards when the user merely asks theoretical cultural questions (e.g., red envelope etiquette `紅包行情`).
- **Dynamic Role Badging (`phrase_role`):**
  Classifies primary phrases into 4 semantically distinct badges with customized styling:
  1. `recommended` (Purple Badge): Recommended expression for the learner to speak.
  2. `quote` (Blue Badge): Quote spoken by a Taiwanese local/partner for analysis.
  3. `analysis` (Amber Badge): User-submitted sentence undergoing grammatical diagnosis.
  4. `vocab` (Green Badge): Single terminology or isolated vocabulary.

### 3.2. Interactive Sentence Deconstruction (`ClickableSentence`)
- Traditional chat UIs treat AI output as static markdown strings. DaiDai parses all Chinese sentences into **interactive character/word tokens**.
- Users can tap or drag across any Chinese token inside the chat bubble to trigger the `WordContextModal`.
- Instantly renders:
  - Exact Taiwanese Pinyin with tone markers.
  - Literal meaning vs. colloquial contextual meaning.
  - One-tap audio speech synthesis (`expo-speech`).
  - One-tap bookmarking into the user’s personal SQLite vocabulary database.

### 3.3. Scientific Spaced Repetition (FSRS-5 Algorithm)
- Replaces outdated algorithms like SM-2 (1987) with the state-of-the-art **FSRS v5** (Free Spaced Repetition Schedule).
- Mathematically tracks memory retention through three continuous variables:
  $$\text{Retrievability } R(t, S) = \left(1 + \text{factor} \cdot \frac{t}{S}\right)^{-1}$$
  $$\text{Stability } S \quad \text{and} \quad \text{Difficulty } D$$
- Automatically schedules future review sessions in SQLite based on whether the learner taps `Again` (1), `Hard` (2), `Good` (3), or `Easy` (4).

### 3.4. Branching Situational Roleplay & Domain Quests
- **Situational Dialogues:** Real-life simulation scenarios tailored for Taiwan:
  - Convenient Store (7-Eleven / FamilyMart): Requesting microwave heating (`微波`), carrier bags (`提袋`), and store pickup (`取貨`).
  - Rental & Housing: Communicating with landlords (`房東`), discussing utility bills (`水電費`), garbage sorting (`垃圾分類`).
  - Office & Professional Communication: Following up with clients, asking for tax IDs (`打統編`), and handling meeting banter.
- **Quest Card Engine:** Gamified challenges including sentence rearrangement, listen-and-choose, fill-in-the-blank, and tone recognition.

### 3.5. Local GPU Speech Recognition & Privacy Option
- While DaiDai runs smoothly on edge devices using cloud APIs, it also includes a **local GPU acceleration server** (`server/gpu_server.py`).
- Built with Python FastAPI + Faster-Whisper, running on a local NVIDIA GPU (RTX 3050 laptop) with Cloudflare Tunnel connectivity.
- Allows zero-cost, unlimited-quota, privacy-preserving voice transcription during intensive speech shadowing practice.

### 3.6. Automated Free iOS Sideload CI/CD
- Most student developers cannot afford Apple's \$99/year Developer Program fee.
- DaiDai features a production-ready **GitHub Actions CI/CD workflow** (`.github/workflows/build-ios.yml`) running on Apple Silicon (`macos-26` runner, Swift 6.2+, CocoaPods).
- Automatically builds an unsigned Release iOS `.ipa` package, enabling students to sideload the app directly onto their physical iPhones using AltStore, Sideloadly, or TrollStore for free.

---

## 4. Technology Stack & Implementation Specifications

| Architectural Tier | Technology / Library | Version / Spec | Purpose & Justification |
| :--- | :--- | :--- | :--- |
| **Mobile Core** | React Native | `0.86.3` | Native cross-platform performance on modern architecture. |
| **App Framework** | Expo SDK | `57.0.27` | Native API bindings, Expo Prebuild for clean Xcode iOS build. |
| **Language** | TypeScript | `6.0.3` (Strict) | 100% type safety, zero compile errors (`tsc --noEmit` verified). |
| **State Management**| Zustand | `5.0.15` | Lightweight, fast reactive store without Redux boilerplate. |
| **Navigation** | React Navigation | `v7` | Bottom tabs + native stack transitions with smooth gestures. |
| **Local Database** | Expo SQLite | `57.0.4` | Offline-first relational storage with Write-Ahead Logging (WAL). |
| **Memory Engine** | ts-fsrs | `5.4.2` | Implementation of modern FSRS-5 memory model. |
| **Cloud AI Models** | Google Gemini Generative AI | `gemini-3.5-flash-lite`<br/>`gemini-flash-lite-latest` | Dual-mode reasoning, sub-second latency, structured JSON schema. |
| **Speech & Audio** | Expo Speech & Expo Audio | `57.0.3` | High-quality Taiwanese text-to-speech and microphone capture. |
| **Local AI Server** | Python + FastAPI + Faster-Whisper | Python 3.11, CUDA 12 | Zero-quota private speech transcription option on local GPU. |
| **DevOps / CI/CD** | GitHub Actions | `macos-26`, Xcode 16.2 | Automated compilation of unsigned iOS `.ipa` artifacts. |

---

## 5. Feasibility Analysis & Verification Proof

### 5.1. Current Project Status (Working Codebase)
Unlike purely theoretical proposals, **DaiDai is already an active, working codebase with comprehensive end-to-end functionality implemented and verified.**

- **Source Code Repository:** [https://github.com/Mincow271104/Daidai.git](https://github.com/Mincow271104/Daidai.git)
- **Lines of Code:** > 15,000 lines of production TypeScript and Python.
- **Type Safety Verification:**
  ```powershell
  npx tsc --noEmit
  # Exit Code: 0 (Zero errors)
  ```

### 5.2. Live Empirical Benchmark Results (TC1–TC13 & NEW-1–NEW-5)
The AI reasoning engine has undergone rigorous automated QA regression testing against 18 challenging linguistic edge cases:

| Test Case | Scenario / Query | Flash Mode (Latency / Output) | Reasoning Mode (Latency / Output) | Verification Result |
| :--- | :--- | :--- | :--- | :--- |
| **TC9** | Invoice Tax ID inquiry (`請問可以打統編嗎？`) | **1,584ms** / `recommended` badge, 100% Latin Pinyin. | **11,385ms** / Added cultural note on Taiwan lottery receipt (`發票抽獎`). | **PASSED (9.8/10)** |
| **TC12** | Workplace ambiguity (`這件事再看看好了`) | **1,448ms** / `quote` badge, identified as face-saving delay. | **14,011ms** / Evaluated literal vs. diplomatic nuance without extreme claims. | **PASSED (9.7/10)** |
| **NEW-1**| Boss's comment (`這個想法滿特別的，我們先記下來`) | **1,685ms** / Correctly tagged as `quote`, noted diplomatic register. | **17,122ms** / Detailed breakdown of `"特別"` as neutral euphemism. | **PASSED (9.5/10)** |
| **NEW-2**| Grammar redundancy (`雖然他很忙，可是他還是有幫我了`) | **5,118ms** / Tagged as `analysis`, original text preserved in `tw`. | **24,855ms** / Clarified redundancy of `有...了`, proposed natural alternatives. | **PASSED (9.4/10)** |
| **NEW-3**| Defective clothing refund (Strict voucher refusal) | **9,514ms** / Fulfilled both refund demand and voucher rejection. | **18,903ms** / Provided polite yet assertive customer assertion phrasing. | **PASSED (9.8/10)** |
| **NEW-5**| Wedding red envelope inquiry (`紅包行情`) | **1,944ms** / Zero Bloat active (`tw: ""` card hidden). | **14,102ms** / Comprehensive etiquette explanation in `content`. | **PASSED (9.6/10)** |

*All raw execution logs and structured benchmarks are preserved in `reports/generalized_benchmark_results.json`.*

---

## 6. Project Roadmap & Milestone Timeline

```mermaid
gantt
    title DaiDai Project Milestone Roadmap
    dateFormat  YYYY-MM-DD
    section Phase 1: Core System
    Problem Analysis & Requirements      :done, p1, 2026-09-20, 2026-09-30
    SQLite Schema & FSRS-5 Integration   :done, p2, 2026-10-01, 2026-10-08
    section Phase 2: AI Pipeline
    Dual-Pass Gemini Prompt Architecture :done, p3, 2026-10-08, 2026-10-12
    Empirical Benchmark & Pinyin Guard   :done, p4, 2026-10-12, 2026-10-14
    section Phase 3: Integration & Testing
    GitHub Actions iOS IPA Build Pipeline:done, p5, 2026-10-14, 2026-10-15
    User Acceptance Testing (Foreigners) :active, p6, 2026-10-16, 2026-10-31
    section Phase 4: Final Presentation
    Demonstration Video & Slides         :p7, 2026-11-01, 2026-11-08
    Final Project Defense & Exhibition   :p8, 2026-11-09, 2026-11-10
```

- **Milestone 1: Foundations (Completed)** — Local database architecture, FSRS card scheduling, responsive UI.
- **Milestone 2: Intelligent Engine (Completed)** — Gemini Flash-Lite & Reasoning Pass 1 + Pass 2 implementation with dynamic badge styling and zero-bloat filters.
- **Milestone 3: Distribution & Sideloading (Completed)** — CI/CD automation compiling IPA files for free sideloading onto physical iPhones.
- **Milestone 4: Usability Evaluation (In Progress)** — Testing with 10 international university students in Taiwan, measuring retention rate improvements and conversational confidence.
- **Milestone 5: Final Capstone Defense (Upcoming)** — Presentation slide deck, live real-device demo, and empirical report submission.

---

## 7. Potential Risks & Mitigation Strategies

1. **Risk 1: Cloud LLM Rate Limiting (Gemini 429 / RPM Quota Exceeded)**
   - *Mitigation:* Implemented a proactive `KeyQuotaTracker` and multi-key rotation mechanism in `src/services/quotaTracker.ts`. If key 1 hits the rate limit, the system rotates instantly to key 2/3 and caches offline fallback phrases in SQLite.
2. **Risk 2: AI Phonetic & Character Hallucination**
   - *Mitigation:* A multi-layer safety guard:
     - Strict prompt instructions enforcing 1-to-1 Pinyin character correspondence.
     - Pass 2 Quality Auditor reviewing draft orthography.
     - 0ms local Programmatic Sanitizer removing Simplified characters and checking regex bounds before rendering.
3. **Risk 3: iOS Free Sideload Expiration (7-Day Limit on Non-Developer Apple IDs)**
   - *Mitigation:* The GitHub Actions pipeline builds standalone IPAs compatible with AltStore / SideStore, which automatically refresh certificates over local Wi-Fi without tethering to a computer.

---

## 8. Expected Contributions & Academic Value

1. **Pedagogical Impact:** Provides international students in Taiwan with an authentic survival tool that teaches how Taiwanese people *actually speak*, dramatically reducing social anxiety in local convenience stores, restaurants, and workplaces.
2. **Technical Novelty:** Demonstrates an effective, low-cost architectural pattern for mobile AI applications: combining a **lightweight high-speed model (Flash)** with an **orchestrated multi-pass auditor (Reasoning)** and an **offline-first cognitive database (FSRS-5)**.
3. **Feasibility:** Unlike speculative project ideas, DaiDai has verified its feasibility with real benchmark data, clean code, and working builds, ensuring a successful, high-impact final capstone presentation.
