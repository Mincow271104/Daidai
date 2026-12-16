# DaiDai 2.0 — Feature Inventory Methodology, Counting Rules & Limitations

- **Audited Code Baseline:** `fix/ai-chat-reasoning-output-regression` @ [`fbc30f3bae85e19a590c702c534aa58d9c3050a7`](https://github.com/Mincow271104/Daidai/commit/fbc30f3bae85e19a590c702c534aa58d9c3050a7)
- **Canonical Machine-Readable Export:** [`feature_inventory.csv`](./feature_inventory.csv)

---

## 1. Four-Level Counting Hierarchy & Reconciliation Rules

To avoid both under-reporting ("only 6 bottom tabs") and artificial inflation ("counting 128 buttons or 5x repeated Settings icons as separate features"), this audit applies a strict 4-level taxonomy:

1. **`L1` — Capability Area (`9`):** Broad product domains (`HOME`, `CONV`, `CHAT`, `VOCAB`, `QUEST`, `FIELD`, `SET`, `ANLYT`, `SYS`).
2. **`L2` — Distinct User-Facing Feature (`42`, Headline Count):** Independent capabilities a learner or user recognizes as accomplishing a distinct goal.
   - **Deduplication across entry points:** `WordContextModal` is reachable from 5 components (`HomeScreen`, `ConversationScreen`, `AiChatScreen`, `ConfirmCard`, `FlashCard`), yet counts as **1** L2 feature (`VOCAB-05`). Similarly, `ApiKeySettingsModal` is opened from 5 headers (`SET-01..07`), `FieldPickerModal` from 2 headers (`FIELD-02`), and `CloudAudioDisclosureModal` from 5 mics + Settings (`SET-05`).
   - **Exclusion of non-user & dormant code (`8` `EXCLUDED` groups):** Developer CLIs (`run-ai-eval.ts`, `benchmark-audio-pipeline.ts`), CI/build workflows, retired `server/` GPU server, dormant `cloudflare-worker/`, `5` unused exported AI functions in `api.ts` (`analyzeChunks`, `generateSituationalPhrases`, `generateDialogueTurn`, `generateQuests`, `generateSentenceQuests`), dormant `local_gpu_url` / `model_tier` storage, and unimplemented future UX-P2/P3/P4 proposals are excluded from `42`.
3. **`L3` — Sub-Feature / Behavior / Mode (`115`):** Meaningful variants sharing an L2 goal (e.g., `Flash` vs `Reasoning`, `Me` vs `Partner`, `Polite` vs `Casual`, `Hard`/`Good`/`Easy` vs `Again`, `15m Cache` vs `Refresh`, `VI` vs `EN`, plus partial/disabled/unwired sub-states).
4. **`L4` — Interactive Control (`128` deduplicated control roles):** Meaningful UI controls (`Pressable`, `Switch`, `TextInput`, `PanResponder`, `Alert` actions) mapped to L2 parents in [`UI_CONTROL_AND_INTERACTION_CATALOG.md`](./UI_CONTROL_AND_INTERACTION_CATALOG.md).

All counts in the summary and coverage reports were reconciled programmatically via Node script parsing `feature_inventory.csv`.

---

## 2. Source Scan Completeness

Exhaustively scanned at `fbc30f3`:
- `App.tsx`, `app.json`, `package.json`, `src/types/index.ts`, `src/theme/tokens.ts`
- All **6** screens (`src/screens/*`)
- All **17** reusable components (`src/components/*`)
- All **17** services (`src/services/*`), **6** database modules (`src/database/*`), **2** hooks (`src/hooks/*`), **6** Zustand stores (`src/store/*` + `src/services/network.ts`), **14** utilities (`src/utils/*`), **5** constant catalogs (`src/constants/*`), and all **7** i18n files (`src/i18n/*`, confirming **692/692** symmetric EN/VI keys)
- Developer/dormant directories (`scripts/*`, `server/*`, `cloudflare-worker/*`) and `docs/project-evidence/screenshots/` on `docs/ai-chat-reasoning-regression-fix-evidence` (`4ffd564`).

---

## 3. Honest Limitations & Disclosed Defects

1. **Zero Physical-Device QA on `fbc30f3` (`0 / 42`):** Automated tests (`156/156` in CI `49696281963`) mock Gemini HTTP transport, fake clocks, and SQLite (`node:sqlite`); they do not prove physical iPhone 4G/LTE latency, audio quality, or OS permission dialogs.
2. **Live Gemini API Probe Not Run on `fbc30f3`:** `$env:GEMINI_API_KEY` was absent locally (`LIVE PROBE NOT RUN`). Prior workstation broadband probes (`bbe9109` / `0bf3b16`) are historical references only.
3. **Zero Genuine Screenshots in Repo (`0 / 42`):** All 5 `screenshots/Package_*/README.md` files contain zero `.png` images. All submission screenshots and the `<= 3 min` YouTube video must be captured by the Product Owner on the installed IPA (`49696529889`).
4. **Known Partial / Experimental / Unwired Items Found in Source:**
   - `CONV-03c`: Split-Screen mode renders plain `<Text>` (no `ClickableSentence` word lookup) and contains 3 hardcoded Chinese strings (`'點擊說話...'`, `'點擊說話'`, `'結束 (Xs)'`).
   - `VOCAB-01d`: `VocabScreen` has `'favorites'` filter state/logic with no reachable UI toggle.
   - `QUEST-03d`: All 4 Roleplay quick chips in `QuestScreen` open the same `DialogueModal` hub without preselecting a scenario.
   - `SET-06`: Experimental `One-Call` audio flag stays OFF by default (mocked only; never present as default).
   - `CHAT-02`: `AiChatScreen`'s `hasAnyCollapsible` omits `thought`-only messages from showing the Expand/Collapse All button.
   - Destructive deletes without confirmation dialog: `VocabScreen` card delete and `DialogueModal` custom scenario delete execute immediately.
