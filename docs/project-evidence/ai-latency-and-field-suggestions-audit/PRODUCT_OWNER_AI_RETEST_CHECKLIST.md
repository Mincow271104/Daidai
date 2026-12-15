# DaiDai 2.0 — Product Owner Physical-Device AI Retest & Diagnostics Checklist

- **Target Baseline:** `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994` (and post-fix verification once a future fix branch is approved)
- **Purpose:** Structured manual checklist for physical **iPhone (cellular 4G/LTE & Wi-Fi)** and **Android** verification, capturing non-sensitive diagnostics directly from the built-in Settings screen.

---

## 1. Preconditions

1. Install the IPA/APK under test on a physical device.
2. Open **Settings (⚙️)** -> verify the Gemini API key tests **Valid** (`testGeminiApiKey` green checkmark). Do **NOT** screenshot or paste the raw API key string anywhere.
3. Open **Settings (⚙️) -> AI Diagnostics -> Clear** before starting each test round so the 50-entry allowlisted ring buffer isolates the test run.
4. Ensure language toggle (`VI` or `EN`) matches the test row, and record network mode (**4G/LTE** vs **Wi-Fi**).

---

## 2. Manual Verification Scenarios

| Test ID | Screen / Workflow | Network | Exact Steps | Observe & Record | Current Status (`0bf3b16`) |
|---|---|---|---|---|---|
| **PO-AI-01** | **Fields — Initial Cold Load (`Daily Life`)** | 4G/LTE | Cold-launch app -> tap **Fields** tab -> tap **Daily Life & Conversation** (if not active). Start timer until list renders OR error alert appears. | Wall-clock seconds; spinner exits cleanly?; error dialog text (if any); check Diagnostics entry `latencyMs` & `model`. | **FAILED IN PO SCREENSHOT** *(stuck spinner on 4G; requires fix verification)* |
| **PO-AI-02** | **Fields — `Information Technology`** | 4G/LTE | From **Fields**, tap **Information Technology**. Observe result. If Alert appears, record exact Alert title & message. | Wall-clock seconds; valid term cards rendered (`0`..`14`)?; check if `"All returned term suggestions failed validation."` recurs. | **FAILED IN PO SCREENSHOT** *(validation alert on IT; requires fix verification)* |
| **PO-AI-03** | **Fields — Rapid Switch Race (`Daily -> IT -> Daily`)** | 4G/LTE | Tap **Daily**, wait 0.5s while spinner runs, tap **IT**, wait 0.5s, tap **Daily** again. | Does spinner ever stop prematurely or display IT terms under Daily header? Does Diagnostics show multiple overlapping attempts or 429s? | **NOT RUN ON DEVICE** *(source audit confirmed race)* |
| **PO-AI-04** | **Fields — Refresh After Failure** | Airplane -> 4G | Trigger a load error, re-enable 4G, switch away to **Home** and back to **Fields** (and also tap **Refresh**). | Does Refresh recover cleanly and clear stale error? | **NOT RUN ON DEVICE** |
| **PO-AI-05** | **Fields — Saved Vocabulary Exclude Check** | Wi-Fi / 4G | Save 5 IT terms -> tap **Refresh** twice -> verify new terms appear and saved terms stay excluded. | Any duplicate terms? Check latency. | **NOT RUN ON DEVICE** |
| **PO-AI-06** | **Home — Voice Recording (Default 2-Step)** | 4G/LTE | Record 3–5s spoken sentence -> tap Done -> measure stop-to-card latency. | Wall-clock seconds; Diagnostics `task`, `model`, `stages`. | **NOT RUN ON DEVICE** |
| **PO-AI-07** | **Conversation — 2-Step Turn + Pass 2** | 4G/LTE | Record `"Me"` turn -> measure bubble render latency + subsequent background chunks/terms enrichment. | Pass 1 seconds; Pass 2 enrichment arrives without error? | **NOT RUN ON DEVICE** |
| **PO-AI-08** | **AI Chat — Flash vs Reasoning** | 4G/LTE | Send one question in **Flash** mode (time it), then one in **Reasoning** mode (time it). | Flash seconds (`~2–10s`); Reasoning seconds (`~15–50s` expected on `0bf3b16`). | **NOT RUN ON DEVICE** |
| **PO-AI-09** | **Word Context Lookup (`WordContextModal`)** | 4G/LTE | Tap an **uncached** Chinese word in a sentence -> time spinner; repeat while tapping word A -> close -> tap word B fast. | Latency on uncached word; verify word A result never overwrites word B. | **NOT RUN ON DEVICE** |
| **PO-AI-10** | **Roleplay Custom Scenario Generation** | 4G/LTE | Open **Quests -> Open Roleplay -> Custom scenario** -> generate scenario -> time spinner. | Latency & valid turn cards; verify modal closes cleanly. | **NOT RUN ON DEVICE** |
| **PO-AI-11** | **Quests Review Session (Offline Check)** | Airplane Mode | Enable Airplane mode -> tap **Quests -> Start Quiz**. | Confirm instant offline start (`0` network calls). | **NOT RUN ON DEVICE** |

---

## 3. Exporting Allowlisted Diagnostics Safely

After completing **PO-AI-01..PO-AI-10**:
1. Open **Settings (⚙️) -> AI Diagnostics -> Copy Report**.
2. The copied report (`formatDiagnosticsReport`) contains ONLY allowlisted fields (`turnId`, `model`, `status`, `latencyMs`, `stages`, `usageMetadata`, `errorCategory`, `guardrailWarnings`)—no API keys, no speech transcripts, no user vocabulary.
3. Attach that Diagnostics output + screen timings to the retest record so engineers can match any failure directly to exact model IDs, 503/429 codes, and stage latencies.
