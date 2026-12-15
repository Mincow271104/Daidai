# DaiDai 2.0 — iOS Unsigned IPA Build & Sideload Installation Evidence

- **Build Trigger Policy:** Built strictly **after** all local gates (`143/143`, `tsc`, `expo-doctor`, `expo install --check`, `expo config`, secret scan) and GitHub Ubuntu CI Run [`49566190039`](https://github.com/Mincow271104/Daidai/actions/runs/49566190039) passed on the exact tested SHA. Zero code changes occurred between CI and IPA packaging.

---

## 1. Exact Build & Artifact Metadata

| Field | Verified Observed Value |
|---|---|
| **Workflow Name & ID** | `Build iOS IPA (Free Sideload)` (`.github/workflows/build-ios.yml`, Workflow ID `380696933`) |
| **GitHub Actions Run ID & URL** | [`49566475877`](https://github.com/Mincow271104/Daidai/actions/runs/49566475877) |
| **Job ID & Runner** | Job `152619996652` on `macos-26` (ARM64 hosted runner) |
| **Branch & Checked-Out Commit SHA** | `fix/ai-latency-field-suggestions-reliability` @ `bbe91095b837626d1a3a1f9a72cda1995efeff8f` |
| **Xcode & Swift Toolchain** | `Xcode 26.6`, `Apple Swift version 6.3.3 (swiftlang-6.3.3.1.3 clang-2100.1.1.101)` |
| **Build Status & Duration** | **`completed / success`** in **`7m49s`** (`2026-12-15T14:48:41Z` -> `14:56:30Z`) |
| **Artifact Name & ID** | `daidai-ipa` (Artifact ID `16894612298`, retention expires `2026-12-29T14:56:17Z`) |
| **GitHub Artifact Archive (`daidai-ipa.zip`)** | `13,697,464` bytes; GitHub digest `sha256:4ccbf42b92049076ffab141c8b60e648c09b5f94c14d28f2ab762a88a1357343` |
| **Extracted `daidai.ipa` Size** | **`13,825,833` bytes** (~`13.19 MiB`) |
| **Extracted `daidai.ipa` SHA-256 Checksum** | **`0BB8E9E76B1914F20DF19CA890CBA77331475B532E711B1130229570AD944BFB`** |
| **IPA Archive Verification** | Contains `Payload/DaiDai.app/` + Expo splash/bundle resources; **`_CodeSignature` count = `0`** *(unsigned build)* |
| **Signing Model & Limitation** | Compiled with `CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY=""`. Cannot be installed directly as a raw unsigned file on stock iOS; must be re-signed onto an Apple ID during sideloading. |

---

## 2. Verified Workflow Steps (`49566475877`)

All build steps completed with `conclusion: "success"`:
1. `Set up job`
2. `Verify Xcode and Swift` (`Xcode 26.6` + `Swift 6.3.3 >= 6.2`)
3. `Checkout repository` (`bbe91095b837626d1a3a1f9a72cda1995efeff8f`)
4. `Setup Node.js 20` & `Install dependencies`
5. `Expo Prebuild` (`npx expo prebuild --platform ios`)
6. `Setup Node Binary for Xcode` & `CocoaPods Install`
7. `Build Unsigned iOS App` (`** BUILD SUCCEEDED **`)
8. `Package into IPA` (`zip -qr daidai.ipa Payload` -> `13M`)
9. `Upload IPA Artifact` (`daidai-ipa`)

*(Note: The downloaded verification copy in the temporary OS temp directory was removed immediately after verifying `daidai.ipa` checksum and structure; no binary IPA files were committed to Git.)*

---

## 3. Product Owner Sideloadly / AltStore Installation Instructions

1. Download **`daidai-ipa`** from GitHub Actions Run [`49566475877`](https://github.com/Mincow271104/Daidai/actions/runs/49566475877) and extract `daidai.ipa` (optional verification: `certutil -hashfile daidai.ipa SHA256` matches `0BB8E9E76B1914F20DF19CA890CBA77331475B532E711B1130229570AD944BFB`).
2. Connect the physical iPhone to Windows/macOS via USB and open **Sideloadly** (or **AltStore**).
3. Drag `daidai.ipa` into Sideloadly, enter your Apple ID, keep default Apple ID signing options, and install onto the iPhone.
4. On iPhone: **Settings -> General -> VPN & Device Management** -> trust your Apple ID developer certificate (and ensure **Developer Mode** is ON under **Settings -> Privacy & Security** on iOS 16+).
5. **Known free-tier sideload caveats:**
   - Standard free Apple ID signatures expire after **7 days** (re-sign/refresh via Sideloadly if testing spans multiple weeks).
   - Free personal provisioning profiles generally omit paid-account entitlements (such as remote APNs push tokens), whereas **local scheduled reminders**, SQLite storage, Expo Audio recording, and direct Gemini BYOK calls operate normally.
6. After installing, execute **`PO-AI-FIX-01` through `PO-AI-FIX-13`** in [PRODUCT_OWNER_AI_RETEST_CHECKLIST.md](./PRODUCT_OWNER_AI_RETEST_CHECKLIST.md).
