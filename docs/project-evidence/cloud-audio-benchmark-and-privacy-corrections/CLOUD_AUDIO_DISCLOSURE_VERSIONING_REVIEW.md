# DaiDai 2.0 — Cloud Audio Disclosure Versioning Review

- **Code Commit SHA:** `0bf3b16efbf4c7ede0ccc3307bfea6b65bb20994`
- **Primary Files:** `src/database/repository.ts`, `src/utils/cloudAudioDisclosureController.ts`, `src/hooks/useCloudAudioDisclosure.ts`, `src/components/CloudAudioDisclosureModal.tsx`
- **Verification Status:** **`AUTOMATED TEST PASS`** (repository migration + controller lifecycle tests)

## 1. Versioned Acknowledgement & Migration

- **Current Constant:** `CLOUD_AUDIO_DISCLOSURE_VERSION = '2026-12-13.v1'`.
- **Stored Settings (`app_settings`):** `cloud_audio_disclosure_accepted`, `cloud_audio_disclosure_version`, `cloud_audio_disclosure_accepted_at`.
- **Migration Rule:** Legacy boolean `cloud_audio_disclosure_accepted === '1'` migrates to `'2026-12-13.v1'` **only** when `expectedVersion === CLOUD_AUDIO_LEGACY_EQUIVALENT_VERSION`. Any future version bump (e.g. `'2026-12-20.v2'`) automatically requires fresh user acknowledgement without erasing user data.

## 2. Promise Lifecycle & Coverage

- **Gated Surfaces (all 5):** `HomeScreen`/`VoiceButton`, `ConversationScreen`, `AiChatScreen`, `SpeakPractice`, `NativeFeedbackModal`, plus non-recording review in `ApiKeySettingsModal`.
- **Controller Invariants (`createCloudAudioDisclosureController`):**
  - Storage read error fails closed (modal is presented).
  - Concurrent `ensureAccepted()` calls share one pending modal promise.
  - `cancel()` resolves pending callers as `false` and prevents recording/upload.
  - `openReview()` from Settings opens the modal without creating a pending start-recording promise.
  - `dispose()` on screen unmount resolves any pending prompt as `false` (zero hanging promises).
- **Legal Boundary:** Transparency acknowledgement only; does NOT verify billing status or clear Google Terms product eligibility.
