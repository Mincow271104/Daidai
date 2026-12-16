# DaiDai 2.0 — iOS Unsigned IPA Build & Installation Evidence (`fbc30f3`)

- **Gate Enforcement:** Triggered strictly **after** all local gates (`156/156` unique automated assertions, `tsc`, `expo-doctor`, `expo install --check`, `expo config`, `git diff --check`, secret scan) and GitHub Ubuntu CI Run [`49696281963`](https://github.com/Mincow271104/Daidai/actions/runs/49696281963) passed on exact commit `fbc30f3bae85e19a590c702c534aa58d9c3050a7`.

| Field | Verified Observed Value |
|---|---|
| **Workflow Name & ID** | `Build iOS IPA (Free Sideload)` (`.github/workflows/build-ios.yml`, Workflow ID `380696933`) |
| **Workflow Run ID & URL** | [`49696529889`](https://github.com/Mincow271104/Daidai/actions/runs/49696529889) |
| **Job ID & Runner** | `153083071809` on `macos-26` (ARM64) |
| **Branch & Exact Checked-Out SHA** | `fix/ai-chat-reasoning-output-regression` @ `fbc30f3bae85e19a590c702c534aa58d9c3050a7` |
| **Xcode & Swift Toolchain** | `Xcode 26.6`, `Apple Swift version 6.3.3 (swiftlang-6.3.3.1.3 clang-2100.1.1.101)` |
| **Status & Duration** | **`completed / success`** in **`7m52s`** (`2026-12-16T01:52:29Z` -> `02:00:21Z`) |
| **Artifact Name & ID** | `daidai-ipa` (`16953318299`, expires `2026-12-30T02:00:09Z`) |
| **GitHub Archive (`daidai-ipa.zip`)** | `13,699,470` bytes; digest `sha256:db9f8da09a064686976046f15d064697f9c77d38d4329535094667d5b2643630` |
| **Extracted `daidai.ipa` Size** | **`13,828,541` bytes** (~`13.19 MiB`) |
| **Extracted `daidai.ipa` SHA-256** | **`544D9A360E644B887E6F07EAAF142C0209BA71A9630D3CDF5CCF77D8CF7E5C59`** |
| **Signing Status (`CODESIG_COUNT=0`)** | **UNSIGNED IPA** — contains `Payload/DaiDai.app/` with zero `_CodeSignature`; **cannot be installed raw on stock iOS** without signing via Sideloadly / AltStore. |

## Sideloadly / AltStore Installation Steps

1. Download **`daidai-ipa`** from GitHub Actions Run [`49696529889`](https://github.com/Mincow271104/Daidai/actions/runs/49696529889) and extract `daidai.ipa` (verify SHA-256 `544D9A360E644B887E6F07EAAF142C0209BA71A9630D3CDF5CCF77D8CF7E5C59`).
2. Connect your physical iPhone via USB, open **Sideloadly** (or **AltStore**), drag `daidai.ipa` in, enter your Apple ID, and install.
3. On iPhone: **Settings -> General -> VPN & Device Management** -> trust your Apple ID certificate (and keep **Developer Mode** enabled).
4. **Free Apple ID caveats:** Certificate expires every **7 days** and omits paid remote APNs push entitlements; local notifications, SQLite, Expo Audio, and direct Gemini BYOK calls run normally.
5. Note: Historical `bbe9109` IPA (`49566475877`) does **not** contain this Reasoning fix; install `49696529889` (`fbc30f3`) for `PO-RSN-01..08` and `PO-AI-FIX-01..13`.
