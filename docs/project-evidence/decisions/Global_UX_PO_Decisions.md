# DaiDai 2.0 — Approved Global UX Polish Product Owner Decisions

**Recorded Date:** 2026-12-10
**Audit Origin:** [`UX_Findings_Register.md`](../ux-audit/UX_Findings_Register.md) (`docs/global-ux-audit-planning` @ [`b6c0099645f97d6d656755abedf6aaf39ebb4477`](https://github.com/Mincow271104/Daidai/commit/b6c0099645f97d6d656755abedf6aaf39ebb4477))
**Current Implementation Checkpoint:** `feature/global-ux-polish-p1` @ [`e16ab086fa5005af625ccc2ecb60dd2a749d4a4a`](https://github.com/Mincow271104/Daidai/commit/e16ab086fa5005af625ccc2ecb60dd2a749d4a4a)

All seven open UX policy questions (`PO-UX-01` through `PO-UX-07`) have been explicitly decided and approved by the Product Owner. Engineering packages must follow these bindings strictly without reinterpretation.

| Decision ID | Topic | Approved PO Direction | Target Package | Current Status (`2026-12-10`) |
|---|---|---|---|---|
| `PO-UX-01` | Default cold-start tab (`App.tsx`) | Keep `Conversation` (`Hội thoại`) as the initial/cold-start tab. Do **not** set `initialRouteName="Home"`. | Preserved globally (checked in `UX-P1`) | **`PRESERVED — AUTOMATED VERIFIED`** *(static/source check `UX-P1-B`; physical cold launch deferred post-polish)* |
| `PO-UX-02` | Tab/Header naming & `Home` tab icon | Standardize inconsistent tab/header wording using concise consistent Vietnamese labels. Change `Home` (`Học tập`) tab icon from `mic` to `home`. Preserve all six tabs and their order. | `UX-P4` *(not `UX-P1`)* | **`APPROVED — PENDING UX-P4`** |
| `PO-UX-03` | Destructive confirmation standard | Require explicit confirmation before all five permanent delete actions: vocabulary item (`VocabScreen`), `Conversation` clear/delete session, `AiChat` session delete, API key delete (`ApiKeySettingsModal`), and custom roleplay scenario delete (`DialogueModal`). | `UX-P2` *(not `UX-P1`)* | **`APPROVED — PENDING UX-P2`** |
| `PO-UX-04` | Evening notification time (`quest_time`) in Settings | Read and display the current stored `quest_time` dynamically in `ApiKeySettingsModal`. **Do not add a time editor or new setting control in this polish phase.** | `UX-P1` | **`IMPLEMENTED — AUTOMATED VERIFIED`** *(physical-device rendering deferred post-polish; verified in `e16ab08` & CI `48524772712`)* |
| `PO-UX-05` | Primary vs. Capture CTA color roles | Keep emerald `#10B981` for the `Home` voice-capture CTA (`VoiceButton`) and `Quests` start-practice CTA. Use indigo `#6366F1` as the standard primary action color for other primary buttons. Do not recolor the capture CTA as part of tokenization. | `UX-P1` token foundation + `UX-P4` harmonization | **`UX-P1 IMPLEMENTED — P4 HARMONIZATION PENDING`** *(tokens created & capture CTAs verified `#10B981` in `UX-P1-A`)* |
| `PO-UX-06` | Custom field deletion | Do **not** add custom-field deletion. Keep it outside Global UX Polish to avoid scope expansion and data-management risk. | Explicitly Excluded | **`EXCLUDED BY PO`** *(must remain absent from `UX-P1`–`UX-P4`)* |
| `PO-UX-07` | Favorites bookmark filter in `VocabScreen` | Expose the existing `filter === 'favorites'` behavior with a compact bookmark filter control in `VocabScreen`. | `UX-P3` *(not `UX-P1`)* | **`APPROVED — PENDING UX-P3`** |
