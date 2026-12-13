# DaiDai 2.0 — Package B3 Final Hardening Test & Verification Report

- **Hardening Code Branch & Commit SHA:** `fix/bilingual-b3-final-hardening` @ [`d27d47ad9cecb9d8209dff7cab937058d4866849`](https://github.com/Mincow271104/Daidai/commit/d27d47ad9cecb9d8209dff7cab937058d4866849)
- **Base B3 Commit SHA:** `feature/bilingual-b3-ai-localization` @ [`6259b61437356c16d62c4fc4da9789fe077d6bb8`](https://github.com/Mincow271104/Daidai/commit/6259b61437356c16d62c4fc4da9789fe077d6bb8)
- **GitHub Actions CI Run:** [`49082709519`](https://github.com/Mincow271104/Daidai/actions/runs/49082709519) (`completed / success` on exact commit `d27d47ad9cecb9d8209dff7cab937058d4866849`)
- **Verification Scope:** Automated unit and SQLite-backed (`node:sqlite` in-memory `DatabaseSync` running production `migrations.ts` v3 schema and `repository.ts`) integration tests, mocked Gemini transport, TypeScript, Python GPU suites, Expo Doctor, Expo public config, whitespace, and secret hygiene. Live Gemini calls, native Android/iOS builds, and physical-device QA were **not performed**.

---

## 1. Focused H1 & H2 Synthetic Fixtures & Verification (`tests/bilingual_b3_final_hardening_test.mjs`)

| Test ID | Synthetic Fixtures & Assertions | Expected & Actual Result |
|---|---|---|
| `H1-01` | Inserts 5 synthetic v3 legacy/untrusted rows via `repo.insertVocabulary()`: `"Băng thông"`/`"頻寬"` (`voice`), `"Duong pho"`/`"Đường phố"` (`conversation`), `"電腦"`/`"電腦"` (`ai_chat`), `"Deploy xong"`/`"Deploy thành công"` (`conversation`), `"mǎ lù"`/`"馬路"` (`selection_lookup`). Queries `api.explainWordInContext(..., false, 'en'/'vi')` with `fetch` throwing on any outbound network call and passes result to `wordContextUi.resolveWordContextDisplay()`. | **PASS:** In `'en'`, `is_local: true`, zero network calls, `word`/`pinyin` intact, `en_in_context === ''`, `general_meaning === ''`, `general_meaning_en === undefined`, `example_en === undefined`; `displayEn.isMissingEnglishGloss === true` and zero Vietnamese/CJK strings inside English display fields. In `'vi'`, `vi_in_context` & `general_meaning` remain `row.vi`. `repo.getAllVocabulary()` unchanged byte-for-byte. |
| `H1-02` | Inserts 3 trusted-contract English rows (`source: 'suggestion'`, `source: 'dialogue'`, `source: 'voice'` + `kind: 'sentence'`) plus 1 corrupted `suggestion` row (`original_term: 'Duong pho'`, `vi: 'Đường phố'`). | **PASS:** Trusted rows populate `en_in_context` / `general_meaning_en` & render cleanly without `unavailableMessage`; corrupted `suggestion` row is still rejected (`en_in_context === ''`, `isMissingEnglishGloss === true`). |
| `H1-03` | Calls `api.explainWordInContext('頻寬', ..., 'it', true, 'en')` (Deep AI Analysis) with mocked Gemini JSON, then repeats with `forceAI = false` to verify cache isolation. | **PASS:** Calls mocked Gemini once (`is_local: false`), displays `'Network bandwidth capacity'`, hits `b3:v1:en:wordctx:*` cache on repeat lookup (`geminiCalled === 1`), and leaves underlying SQLite row untouched. |
| `H2-01` | Evaluates 16 negative synthetic cases (`"Xin chao"`/`"Xin chào"`, `"Duong pho"`/`"Đường phố"`, `"Di dau day?"`/`"Đi đâu đấy?"`, `"  XIN,   chao!! "`/`"Xin chào."`, NFD `"Xin cha\u0300o"`, slash clauses `"Khong sao dau"` & `"Duoc roi"`, accented VI, CJK `"頻寬"`, tonal & untonal Pinyin, `"(Offline) 頻寬"`, empty/whitespace/punctuation/`null`) and 8 positive cases (`"bandwidth"`/`"băng thông"`, `"Go"`/`"Đi"`, `"Tea"`/`"Trà"`, `"Can"`/`"Có thể"`, `"Ban"`/`"Cấm"`, `"IT"`, `"Email"`, `"Server"`/`"Máy chủ (Server)"`). | **PASS:** All 16 negative fixtures return `false`; all 8 genuine English fixtures return `true`. |
| `H2-02` | Exercises `buildOfflineDomainQuests`, `buildOfflineCommunicationQuests`, mocked `api.generateQuests`, `api.generateSentenceQuests`, `'vi'` domain quiz generation, and `fsrs.scheduleFsrsCard` (ratings `again`, `hard`, `good`, `easy`). | **PASS:** `'en'` quizzes emit zero `tw_to_vi`/`listen_to_vi` and zero unaccented/accented Vietnamese prompts (`"Duong pho"` -> `listen_to_tw`, `"Xin chao"` -> `listen_to_tw` or `self_check` with no VI question), valid `'bandwidth'`/`'Go'` stay eligible for `en_to_tw`, `'vi'` quizzes preserve `tw_to_vi`, FSRS interval ordering (`Again < Hard <= Good < Easy`) holds, and SQLite rows remain unchanged. |

---

## 2. Full Verification Matrix (Local Windows Host + Ubuntu CI)

| Check ID | Exact Command / Check | Scope | Exit Code | Result |
|---|---|---|---|---|
| `T-B3H-01` | `node --test tests/bilingual_b3_final_hardening_test.mjs` | Local + `npm test` (CI) | `0` | **`5/5` PASS** (`H1-01`–`H1-03`, `H2-01`–`H2-02`) |
| `T-B3H-02` | `node --test tests/bilingual_b3_ai_localization_test.mjs` | Local + `npm test` (CI) | `0` | **`8/8` PASS** (`B3-01`–`B3-08`) |
| `T-B3H-03` | `node --test tests/bilingual_b2_final_hardening_test.mjs` | Local + `npm test` (CI) | `0` | **`5/5` PASS** (`H1.1`–`H1.3`, `H2`, `H3`) |
| `T-B3H-04` | `node --test tests/bilingual_b2_ui_test.mjs` | Local + `npm test` (CI) | `0` | **`9/9` PASS** (`BL-01`–`BL-09`) |
| `T-B3H-05` | `node --test tests/bilingual_b1_foundation_test.mjs` | Local + `npm test` (CI) | `0` | **`7/7` PASS** (Option D persistence, startup isolation, restore sync) |
| `T-B3H-06` | `npm test` (`tests/run_all_tests.mjs`) | Local + CI Run `49082709519` | `0` | **ALL PASS** (Package 2 `8/8`, Package 3 `7/7`, Package 4 `4/4`, Package 5 `4/4`, Stage E SIT `9/9`, UX-P1 `3/3`, Gemini Fallback `7/7`, B1 `7/7`, B2 `9/9`, B2 Hardening `5/5`, B3 `8/8`, B3 Hardening `5/5`) |
| `T-B3H-07` | `npx tsc --noEmit` | Local + CI Run `49082709519` | `0` | **PASS (`0` errors)** |
| `T-B3H-08` | `python tests/test_gpu_auth.py` | Local + CI Run `49082709519` | `0` | **`7/7` PASS** |
| `T-B3H-09` | `python tests/test_gpu_server_concurrency.py` | Local + CI Run `49082709519` | `0` | **`4/4` PASS** |
| `T-B3H-10` | `npx expo-doctor` | Local + CI Run `49082709519` | `0` | **`21/21` PASS** |
| `T-B3H-11` | `npx expo config --type public` | Local + CI Run `49082709519` | `0` | **PASS** |
| `T-B3H-12` | `git diff --check` | Local | `0` | **PASS** (clean diff whitespace) |
| `T-B3H-13` | `Select-String` secret scan across changed/new files | Local | `0` | **PASS** (`0` secrets; existing `console.log('[processAudio]... 0 token:')` matched `token:`) |
| `T-B3H-14` | Ubuntu GitHub Actions Run [`49082709519`](https://github.com/Mincow271104/Daidai/actions/runs/49082709519) | GitHub Hosted CI | `0` | **`completed / success`** on exact SHA `d27d47ad9cecb9d8209dff7cab937058d4866849` |

---

## 3. Explicitly Not Executed (`NOT PERFORMED`)

- **Live Gemini Integration:** Zero real Gemini API calls were executed during hardening (`run-ai-eval.ts --live` deferred to B4/PO).
- **Native Builds & Physical-Device QA:** Android `preview` APK, iOS IPA, on-device `expo-sqlite`, and visual UI walkthroughs were **not run** and remain deferred to Package B4.
