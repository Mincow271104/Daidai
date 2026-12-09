# DaiDai 2.0 — Package 3 Dependency Vulnerability Audit Report

**Date:** 2026-12-10  
**Code Branch:** `feature/package-3-database-learning` @ [`e4363ceb0976838d9c8307afd659691ee64cebb8`](https://github.com/Mincow271104/Daidai/commit/e4363ceb0976838d9c8307afd659691ee64cebb8)  
**Raw Sanitized Output:** [Package_3_npm_audit.json](./Package_3_npm_audit.json)  
**Commands Executed:** `npm audit` (exit `1`), `npm audit --json` (exit `1`)

---

## 1. Summary

- **Pre-fix baseline (before `ff55094`):** 9 advisories (2 critical, 1 high, 6 moderate).
- **Safe `npm audit fix` (without `--force`) applied in `ff55094`:** Resolved all critical and high advisories (`cross-spawn`, `shell-quote`, `ws`, `terser`).
- **Current status on `e4363ce`:** **5 moderate vulnerabilities**, **0 high**, **0 critical** (`npm audit` exits `1` because moderate advisories remain).

---

## 2. Residual Moderate Advisories

| Advisory ID(s) | Affected Package & Version | Dependency Path | Dependency Type & Exposure | Severity | Fix Availability | Decision & Accepted-Risk Rationale |
|---|---|---|---|---|---|---|
| `GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4` | `minimatch` `7.0.0 - 11.0.7` | `expo` -> `@expo/fingerprint` -> `minimatch` | Build/CLI tooling (`@expo/fingerprint`, not mobile runtime user input) | Moderate | `npm audit fix --force` only (downgrades `expo` to `52.0.49`) | **Accepted residual risk:** Running `--force` would downgrade `expo` from SDK 57 (`~57.0.34`) to SDK 52 and break the project. Not exploitable via untrusted user globs in the mobile runtime. |
| `GHSA-w5hq-g745-h8pq` | `uuid` `<11.1.1` | `@expo/ngrok` -> `uuid` | Dev-only tunneling CLI (`@expo/ngrok`, not bundled in production APK/IPA) | Moderate | No upstream fix available | **Accepted residual risk:** `@expo/ngrok` is development-only tooling; runtime app code uses `uuid` directly at a separate non-vulnerable version. |

---

## 3. Policy Compliance

- `npm audit fix --force` was **not** executed.
- Expo SDK 57 (`~57.0.34`) was preserved without breaking downgrades.
- No arbitrary major dependency upgrades were introduced.
