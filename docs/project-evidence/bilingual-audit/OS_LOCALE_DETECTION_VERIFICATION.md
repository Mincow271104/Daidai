# DaiDai 2.0 — OS Locale Detection Verification *(Historical Reference — Excluded Under Option D)*

> **Superseded by PO Option D Decision:** Automatic OS-locale detection is **NOT part of the current approved bilingual implementation plan**. Under Option D, missing/invalid `app_language` always defaults to `'vi'`, and OS locale never selects or overrides `app_language`. This file is retained solely as historical preflight documentation from `e6e7558`.

---

## 1. Exact Installed Stack Versions (Verified in `package.json` & `node_modules/`)

- **Expo SDK:** `57.0.34` (`node_modules/expo/package.json`)
- **React Native:** `0.86.3` (`node_modules/react-native/package.json`)
- **React:** `19.2.3`
- **JS Engine:** Hermes (default in Expo SDK 57 / RN 0.86; no custom `jsEngine` override in `app.json`)
- **`expo-localization`:** **Not installed** (absent from `package.json` and `package-lock.json`).

---

## 2. Zero-Dependency Locale APIs Available & Platform Behavior

1. **`Intl.DateTimeFormat().resolvedOptions().locale` (ECMA-402 built into Hermes):**
   - **Synchronous:** Returns immediately without async bridge overhead, allowing resolution inside `App.tsx` startup before UI renders.
   - **Verified behavior vs. caveat:** Hermes includes ECMA-402 `Intl.DateTimeFormat`, which resolves the host default locale when constructed without arguments (`new Intl.DateTimeFormat().resolvedOptions().locale`). **Caveat (requires native verification):** On iOS, the host locale exposed to JS/Foundation can follow the app bundle's matched `CFBundleLocalizations` rather than the raw OS preferred language unless `CFBundleAllowMixedLocalizations: true` and `expo.locales` (`vi`, `en`) are configured in `app.json`.
2. **React Native Built-in Native Constants (Synchronous fallbacks, zero new dependencies):**
   - **iOS:** `NativeModules.SettingsManager?.settings?.AppleLocale || NativeModules.SettingsManager?.settings?.AppleLanguages?.[0]`
   - **Android:** `I18nManager.getConstants?.()?.localeIdentifier`
   - **Comparison:** Reading `Intl.DateTimeFormat().resolvedOptions().locale` first, and falling back to `AppleLanguages[0]` / `AppleLocale` (iOS) or `I18nManager.getConstants().localeIdentifier` (Android) if `Intl` returns empty or uninformative, stays 100% dependency-free and resilient.

> **Honest Verification Boundary:** Exact return values on physical iOS and Android devices running Hermes `RN 0.86.3` / `Expo 57.0.34` **cannot be verified on a Windows host**. Device/simulator verification is mandatory in B1/B4.

---

## 3. Recommended Normalization Algorithm (`vi` / `en`, Safe Fallback `'vi'`)

```ts
export function normalizeOsLocaleToAppLanguage(rawTag: unknown): 'vi' | 'en' {
  if (typeof rawTag !== 'string') return 'vi';
  const cleaned = rawTag.trim().replace(/_/g, '-').toLowerCase();
  if (!cleaned) return 'vi';
  const primarySubtag = cleaned.split('-')[0];
  if (primarySubtag === 'en') return 'en';
  if (primarySubtag === 'vi') return 'vi';
  return 'vi';
}
```

- **Verified Edge Cases (BCP-47 / POSIX tags):**
  - `'en-US'`, `'en-GB'`, `'en_AU'`, `'EN-Latn-US'` -> `'en'`
  - `'vi-VN'`, `'vi_VN'`, `'vi'` -> `'vi'`
  - `'zh-TW'`, `'zh-Hant-TW'`, `'ja-JP'`, `''`, `null`, `undefined`, `'invalid!!'` -> `'vi'`

---

## 4. Startup Timing & Native Verification Plan

- Because both `Intl.DateTimeFormat().resolvedOptions().locale` and `I18nManager`/`SettingsManager` are **synchronous**, OS locale detection executes in <1 ms during `useLocaleStore.getState().hydrate()` *before* `App.tsx` sets `isReady = true`.
- **Native Device/Simulator Tests Needed (B1/B4):**
  1. Fresh install on iOS device set to English (`en-US` / `en-GB`) -> starts in `'en'`.
  2. Fresh install on Android device set to English (`en-US`) -> starts in `'en'`.
  3. Fresh install on iOS/Android set to Traditional Chinese (`zh-TW`) -> starts in `'vi'`.
  4. Fresh install on iOS/Android set to Vietnamese (`vi-VN`) -> starts in `'vi'`.
  5. Switch OS language to English *after* user manually set `'vi'` -> app remains `'vi'`.
- **Escalation Trigger:** If B1 device testing reveals that neither `Intl` nor RN `SettingsManager`/`I18nManager` reliably returns `'en'` on iOS/Android 15+, escalate to PO to approve adding `expo-localization` (SDK 57 compatible).
