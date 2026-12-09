# DaiDai 2.0 — Project Evidence Index

Central traceability directory linking the public archival proposal, architecture blueprints, prompts, code commits, implementation reports, test reports, and screenshots across all DaiDai 2.0 implementation packages.

- **Public Academic Baseline:** [FINAL_PROJECT_PROPOSAL_PUBLIC.md](./FINAL_PROJECT_PROPOSAL_PUBLIC.md) *(public-safe archival copy of `FINAL_PROJECT_PROPOSAL.md`, whose unredacted copy is retained separately by the owner)*
- **Proposal Traceability Matrix:** [Proposal_Traceability.md](./Proposal_Traceability.md)

| Package ID | Prompt Document | Architecture Reference | Implementation Report | Testing Report | Screenshots | Code Branch | Code Commit SHA | Review Status | Outstanding Work |
|---|---|---|---|---|---|---|---|---|---|
| **Package 1** | [Package_1_Prompt.md](../prompts/Package_1_Prompt.md) *(exact verbatim)* | [DaiDai_2.0_Final_Blueprint.md](../architecture/DaiDai_2.0_Final_Blueprint.md) & [WP_to_Package_Mapping.md](../architecture/WP_to_Package_Mapping.md) | [Package_1_Report.md](../implementation/Package_1_Report.md) | [Package_1_Test_Report.md](../testing/Package_1_Test_Report.md) | [Package_1/](../screenshots/Package_1/README.md) | `feature/package-1-app-foundation` | [`0362adc81f8895ffbf9e2cbbc38215ed2095c251`](https://github.com/Mincow271104/Daidai/commit/0362adc81f8895ffbf9e2cbbc38215ed2095c251) | `FUNCTIONAL IPHONE TESTS PASSED — POLISH & FINAL ANDROID APK DEFERRED` | Consolidated UX polish after Packages 1–5, then final Android APK build |
| **Package 2** | [Package_2_Prompt.md](../prompts/Package_2_Prompt.md) *(scope summary)* | [DaiDai_2.0_Final_Blueprint.md](../architecture/DaiDai_2.0_Final_Blueprint.md) & [WP_to_Package_Mapping.md](../architecture/WP_to_Package_Mapping.md) | [Package_2_Report.md](../implementation/Package_2_Report.md) | [Package_2_Test_Report.md](../testing/Package_2_Test_Report.md) | [Package_2/](../screenshots/Package_2/README.md) | `feature/package-2-ai-security` | [`b9a9b331e27a8d05bb35de19ca3f6b2a550a9c69`](https://github.com/Mincow271104/Daidai/commit/b9a9b331e27a8d05bb35de19ca3f6b2a550a9c69) | `REVIEW CORRECTIONS IMPLEMENTED — AWAITING OWNER DEVICE VERIFICATION` | iOS IPA [`48338194124`](https://github.com/Mincow271104/Daidai/actions/runs/48338194124) completion, `T-P2-07` device check & historical `.env` key rotation |
| **Package 3** | [Package_3_Prompt.md](../prompts/Package_3_Prompt.md) | [DaiDai_2.0_Final_Blueprint.md](../architecture/DaiDai_2.0_Final_Blueprint.md) | [Package_3_Report.md](../implementation/Package_3_Report.md) | [Package_3_Test_Report.md](../testing/Package_3_Test_Report.md) | [Package_3/](../screenshots/Package_3/README.md) | `PLANNED` | `PLANNED` | `PLANNED — NOT YET IMPLEMENTED` | SQLite Migrations, Automated Tests, FSRS & Offline Quiz |
| **Package 4** | [Package_4_Prompt.md](../prompts/Package_4_Prompt.md) | [DaiDai_2.0_Final_Blueprint.md](../architecture/DaiDai_2.0_Final_Blueprint.md) | [Package_4_Report.md](../implementation/Package_4_Report.md) | [Package_4_Test_Report.md](../testing/Package_4_Test_Report.md) | [Package_4/](../screenshots/Package_4/README.md) | `PLANNED` | `PLANNED` | `PLANNED — NOT YET IMPLEMENTED` | Speech Reliability, Context-Aware Conversation & Roleplay |
| **Package 5** | [Package_5_Prompt.md](../prompts/Package_5_Prompt.md) | [DaiDai_2.0_Final_Blueprint.md](../architecture/DaiDai_2.0_Final_Blueprint.md) | [Package_5_Report.md](../implementation/Package_5_Report.md) | [Package_5_Test_Report.md](../testing/Package_5_Test_Report.md) | [Package_5/](../screenshots/Package_5/README.md) | `PLANNED` | `PLANNED` | `PLANNED — NOT YET IMPLEMENTED` | Learning Analytics, Backup, Pronunciation History & Final Eval |

## Branch Traceability

- **Evidence Branch:** `docs/daidai-development-evidence`
- **Package 1 Code Branch:** `feature/package-1-app-foundation`
  - Initial implementation commit: [`3f17d47863966525941994e2098b9271938dffb8`](https://github.com/Mincow271104/Daidai/commit/3f17d47863966525941994e2098b9271938dffb8)
  - Review corrections commit: [`4cee4f708c010545de86f3014242cd4405723ad0`](https://github.com/Mincow271104/Daidai/commit/4cee4f708c010545de86f3014242cd4405723ad0)
  - EAS linkage commit (`mincow`): [`55d3c8c75b16c4664b58c9c01fcdfdcb7536c5e8`](https://github.com/Mincow271104/Daidai/commit/55d3c8c75b16c4664b58c9c01fcdfdcb7536c5e8)
  - iOS CI runner update (`macos-26`): [`0362adc81f8895ffbf9e2cbbc38215ed2095c251`](https://github.com/Mincow271104/Daidai/commit/0362adc81f8895ffbf9e2cbbc38215ed2095c251)
- **Package 2 Code Branch:** `feature/package-2-ai-security`
  - Security, BYOK, SecureStore, GPU Auth & Retry Instrumentation commit: [`57601e0929d07f1a76d8370fc7d319689e040bb8`](https://github.com/Mincow271104/Daidai/commit/57601e0929d07f1a76d8370fc7d319689e040bb8)
  - Independent review security corrections (SHA-256 quota ledger, fail-safe GPU token, committed tests): [`b9a9b331e27a8d05bb35de19ca3f6b2a550a9c69`](https://github.com/Mincow271104/Daidai/commit/b9a9b331e27a8d05bb35de19ca3f6b2a550a9c69)
