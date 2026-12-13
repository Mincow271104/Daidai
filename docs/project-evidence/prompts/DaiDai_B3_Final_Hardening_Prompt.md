# DaiDai 2.0 — B3 Final Hardening & Academic Evidence Preparation

**Execution target:** Antigravity Agent (Gemini Hydrogen 4)  
**Project repository:** `https://github.com/Mincow271104/Daidai`  
**Project owner / Product Owner:** Student owner of DaiDai 2.0  
**Academic submission deadline:** **December 21, 2026, 23:59 (Asia/Taipei, UTC+08:00)**  
**Submission language:** **English**  
**Current task gate:** Resolve only B3 follow-up defects H1 and H2. Do not start B4.

---

## 0. Non-negotiable execution protocol

You are implementing a narrowly scoped hardening task in an existing application. This is not permission to redesign DaiDai, reopen accepted packages, perform broad refactoring, change the database schema, or start native builds.

The work MUST follow a two-phase, independently reviewed Git workflow:

1. **Phase A — Code implementation only:** Implement H1/H2 on a dedicated code branch, run the required checks, commit and push the code branch, and provide a complete handoff. Do not modify or push the evidence branch in this phase. Then **STOP**.
2. **Independent Product Owner review:** The Product Owner / ChatGPT will inspect the pushed code commit, diffs, tests, and CI independently. Do not claim this review has happened.
3. **Phase B — Evidence update:** Only after receiving the exact authorization phrase **`PO REVIEW PASSED — PROCEED TO EVIDENCE UPDATE`**, update the dedicated evidence branch, commit and push the documentation, and provide a second handoff. Then **STOP** again for independent evidence review.

**Do not combine Phase A and Phase B in one uninterrupted run.** Phase A must contain code and tests only; do not push documentation or modify the evidence branch. In Phase B, after independent code review, archive this exact prompt and update the evidence documents. Do not write final implementation/test reports that assert the code has been accepted before the independent code review has occurred. Draft technical notes may be kept locally, but the final evidence branch update is gated.

Every Git change must be committed and pushed to the appropriate remote branch. Never leave the only copy of a change on the local machine. Never force-push, rewrite shared history, or merge into `master`, `main`, or `develop`.

If a command fails, report the exact command, exit code, and relevant output. Do not silently skip checks, fabricate results, or describe a pending check as passed. Preserve user changes and unknown working-tree state.

---

## 1. Verified project context and baselines

The repository has been checked directly. The following references are the required starting context; verify them against the live remote before acting and report any mismatch rather than silently substituting another baseline.

### 1.1 Code baseline

- Repository: `Mincow271104/Daidai`
- B3 code branch: `feature/bilingual-b3-ai-localization`
- B3 code commit: `6259b61437356c16d62c4fc4da9789fe077d6bb8`
- B3 parent / accepted B2 Final Hardening baseline: `3969932ba18c9badd497e24bd10942c8ce3bcc3e`
- B3 implementation commit parent was verified as the B2 Final Hardening commit above.
- B3 GitHub Actions run previously reported successful: `49078767260`.
- B3 focused test suite previously reported: `8/8 PASS`.
- B3 full regression, TypeScript, Python GPU suites, Expo Doctor and Expo config checks were previously reported as passing. Re-run the relevant checks for the new hardening commit; old results do not prove the new commit is correct.

### 1.2 Evidence baseline

- Evidence branch: `docs/bilingual-readiness-audit`
- Evidence branch commit at the time of this prompt: `ec99aa832a036244abbf4e841ebdd3bf8ee7bf33`
- Existing evidence root: `docs/project-evidence/`
- Existing bilingual evidence directory: `docs/project-evidence/bilingual-audit/`
- Existing prompt directory: `docs/project-evidence/prompts/`
- Existing final-submission directory: `docs/project-evidence/final-submission/`
- The evidence branch is separate from application code. Preserve that separation.

Existing B3 evidence already includes, among other files:

- `B3_IMPLEMENTATION_REPORT.md`
- `B3_TEST_REPORT.md`
- `B3_DESIGN_RATIONALE_AND_ACADEMIC_EVIDENCE.md`
- `B3_DEMO_AND_EVIDENCE_CHECKLIST.md`
- `B3_AI_WORKFLOW_TRACEABILITY_MATRIX.md`
- `B3_CACHE_LOCALIZATION_MATRIX.md`
- `AI_PROMPT_INVENTORY.md`
- `LANGUAGE_DEPENDENCY_MAP.md`
- `BILINGUAL_TEST_PLAN.md`
- `Bilingual_Implementation_Roadmap.md`
- `AUDIT_EXECUTION_LOG.md`
- `Project_Evidence_Index.md`

Read the current versions on the evidence branch before updating them. Do not assume that an old local copy is current.

### 1.3 Existing accepted / pending package state

- B1 Foundation: accepted.
- B2 UI Localization: accepted.
- B2 Final Hardening: accepted.
- B3 AI Localization: implemented and CI-verified, but **not fully closed** because the independent review identified H1 and H2 below.
- B4 Native & Device QA: **not started / not authorized in this task**.

The code branch and evidence branch have different histories. Do not cherry-pick application code into the evidence branch or documentation into the code branch unless a later explicit instruction requires it.

---

## 2. Product objective and invariants

DaiDai 2.0 is a context-aware Taiwanese Mandarin learning application for international learners living in Taiwan. The bilingual work must make user-facing explanations and learning workflows consistent in Vietnamese (`vi`) and English (`en`) while preserving the target language that the app teaches: Taiwanese Traditional Chinese (`zh-TW`) and Hanyu Pinyin.

The engineering goal is not merely translating UI labels. AI prompts, generated output contracts, parsing, cache behavior, asynchronous multi-pass flows, vocabulary data, quizzes, and user-facing fallback messages must agree with the selected App Language.

The following invariants remain mandatory:

1. Traditional Chinese (`zh-TW`) content must remain Traditional Chinese. Do not introduce Simplified Chinese.
2. Pinyin must remain aligned with the corresponding Traditional Chinese text.
3. `vocabulary.vi` remains Vietnamese data. Never write English into it, reinterpret it as English, or overwrite it.
4. Keep the existing SQLite schema at `PRAGMA user_version = 3`. No schema migration, new column, destructive conversion, or migration experiment is allowed in this task.
5. Preserve legacy vocabulary rows, backup/restore compatibility, FSRS scheduling and ratings, and existing user learning history.
6. Locale-sensitive AI cache entries remain isolated using the existing B3 scheme `b3:v1:<lang>:*`. Do not reintroduce unscoped legacy fallbacks.
7. Keep `topic_clf:*` locale-neutral unless code inspection proves a defect directly related to H1/H2; do not change it gratuitously.
8. Do not change Gemini retry, rate-limit, quota, key rotation, or API-key security behavior.
9. Do not add a new npm dependency or external language-detection service.
10. Do not make real Gemini API calls in automated tests.
11. Do not run native Android/iOS builds or physical-device QA; those are B4 activities.
12. Do not merge any branch into `master`, `main`, or `develop`.

---

## 3. Authorized implementation scope: H1 and H2 only

The independent B3 review found two data-quality edge cases. Fix them with the smallest reliable changes and tests. Do not expand the task beyond these issues.

### H1 — Local-first Word Context must never present Vietnamese or Chinese as an English meaning

**Known area to inspect:** `src/services/api.ts`, especially `explainWordInContext()`, its SQLite/local-first lookup path, its result types, and the UI consumer (including `src/components/WordContextModal.tsx`). Inspect the current code before choosing exact implementation points.

#### Failure scenario

When App Language is English, the local-first SQLite path may populate an English-labeled field using a value that is not an English gloss. The previously identified example is:

```text
original_term = "Băng thông"
tw_traditional = "頻寬"
vi = "Băng thông"
```

In English mode, the UI may show `Băng thông` under a heading such as `General Meaning`, or may place Vietnamese / Chinese text in an English-context field. This is a user-visible correctness defect even if the Gemini prompt and cache behavior are correct.

#### Required behavior

1. In `en` mode, only populate an English meaning field from a value that is demonstrably an English gloss under the actual data contract. Do not assume that an ASCII-only string is English.
2. Never use `localVocab.vi` as `general_meaning_en`, `en_in_context`, or any other English-labeled field.
3. Never use Traditional Chinese (`tw_traditional`), Pinyin, or an unverified `original_term` as an English gloss merely because the field is populated.
4. Inspect the real schema, types, and existing source-of-truth semantics before defining what counts as a trusted English gloss. Do not invent a field that the database does not contain.
5. If no trusted English gloss exists, prefer an explicit unavailable state / omit the English meaning section rather than showing misleading content. A concise localized explanation such as “No English gloss is stored for this legacy entry yet” is acceptable if it fits the existing UX. Do not imply that translation has happened when it has not.
6. Keep the Chinese headword, Traditional Chinese form, Pinyin, examples and other valid learning content available where appropriate. The fix must not hide or corrupt the target-language content.
7. If the existing UI offers Deep AI Analysis or an equivalent action, preserve it. Do not make a new network request automatically just to conceal the missing local gloss.
8. Vietnamese mode must preserve its existing correct local-first behavior.
9. The fix must not write back to SQLite or mutate any vocabulary row.
10. Respect the existing structured output contract and B3 cache isolation. Do not add a broad cache redesign.

#### H1 test requirements

Create or extend tests using controlled legacy SQLite fixtures / repository test fixtures that accurately represent the existing v3 schema. Test the actual production data path or production helper, not a duplicated approximation written only for the test.

At minimum cover:

- Vietnamese phrase with diacritics in `original_term` and `.vi`.
- Vietnamese phrase without diacritics in `original_term` while `.vi` contains the accented version.
- Traditional Chinese `original_term` / `tw_traditional` data.
- A row with no English gloss available.
- A row with a genuine English gloss only if the actual persisted data model has a trustworthy supported source for it; do not invent a database field.
- English mode never renders `.vi` or a Chinese string as an English meaning.
- Vietnamese mode still renders its Vietnamese meaning correctly.
- The stored row is unchanged after lookup.
- The result remains backward-compatible with old v3 rows and optional B3 fields.

If a real SQLite-backed test harness is not available, inspect existing repository test conventions and create the narrowest fixture-compatible test. Document the limitation honestly; do not claim a real SQLite integration test if the test only mocks a function.

### H2 — English Quiz must reject Vietnamese written without diacritics

**Known area to inspect:** `src/services/offlineQuiz.ts`, especially `isUsableEnglishPrompt()` and its callers / tests. Inspect the current implementation and its assumptions before editing.

#### Failure scenario

The current filter can reject accented Vietnamese and CJK text yet still accept an unaccented Vietnamese transliteration as an English prompt. Previously identified example:

```text
original_term = "Xin chao"
vi = "Xin chào"
```

The English quiz may treat `Xin chao` as a valid English prompt, although it is Vietnamese without tone marks.

#### Required behavior

1. Improve the filter conservatively so an unaccented Vietnamese `original_term` that corresponds to the accented `.vi` value is not treated as English.
2. Normalize case, whitespace and punctuation consistently for comparisons. Handle Unicode normalization correctly.
3. Account for Vietnamese `đ` / `Đ` when comparing accent-stripped forms; naïvely removing combining marks alone is insufficient for this letter.
4. Do not rely on “ASCII means English”.
5. Do not add a new dependency, call Gemini, use an online translation API, or silently translate old vocabulary.
6. Do not modify the stored `original_term`, `tw_traditional`, or `vocabulary.vi` values.
7. Avoid overly broad heuristics that reject valid English words solely because they are short or happen to overlap with a Vietnamese syllable. Explain the trade-off in the design rationale and use positive and negative test cases.
8. Preserve current fallback behavior for unusable legacy entries (for example, use an existing safe quiz type such as `listen_to_tw` or `self_check` where the present design requires it). Do not introduce `tw_to_vi` or `listen_to_vi` in English mode.
9. Preserve FSRS rating semantics and quiz scheduling.
10. Preserve Vietnamese-mode quiz behavior.

#### H2 test requirements

At minimum test:

- `original_term = "Xin chao"`, `vi = "Xin chào"` -> reject as an English prompt.
- Other unaccented Vietnamese / accented Vietnamese pairs, including a case involving `đ` / `d` where applicable.
- Case, repeated whitespace and punctuation variants.
- A valid English prompt paired with a distinct Vietnamese gloss (for example, `bandwidth` with `băng thông`) -> accept when the real field semantics support it.
- A valid common short English word should not be rejected solely because it is short.
- Traditional Chinese / CJK source text -> reject as an English prompt.
- Empty, null, malformed or whitespace-only values -> preserve safe existing behavior.
- English-mode quiz generation does not emit `tw_to_vi` / `listen_to_vi` and never uses `.vi` as an English question.
- Vietnamese-mode quiz generation remains unchanged.
- Existing FSRS rating behavior is unchanged.

Use deterministic local tests only. If an ambiguity cannot be reliably classified without a language model or dictionary, choose the safe behavior for quiz generation and document the limitation. Do not claim perfect language identification.

---

## 4. Required audit before editing

Before modifying code:

1. Confirm the repository root and active remote.
2. Run `git status --short --branch` and inspect all existing changes. Do not reset, discard, stash, clean, or overwrite user work.
3. Fetch remote refs and verify the exact code and evidence branch heads.
4. Confirm that `6259b61437356c16d62c4fc4da9789fe077d6bb8` is still the intended B3 code baseline and that it descends from `3969932ba18c9badd497e24bd10942c8ce3bcc3e`.
5. Read the applicable code, types, components, tests, `AGENTS.md`, relevant package scripts, and existing B3 evidence before changing anything.
6. Search every caller of `explainWordInContext()` and `isUsableEnglishPrompt()` so no caller's contract is broken.
7. Record the current test commands and baseline outcomes before making changes.
8. If the remote branch has advanced or the baseline does not match, STOP and report the discrepancy. Do not rebase onto `master` or choose a different baseline without approval.

Prepare a compact implementation plan internally and then execute only H1/H2. Do not ask the Product Owner to repeat facts already present in this prompt.

---

## 5. Code branch, commit, and push protocol (Phase A)

### 5.1 Create a dedicated branch

Create the code hardening branch from the exact B3 code commit:

```text
fix/bilingual-b3-final-hardening
```

Expected base:

```text
6259b61437356c16d62c4fc4da9789fe077d6bb8
```

If the branch already exists, inspect its complete history and working tree first. Never overwrite it or force-push it. If it contains unrelated or uncertain work, stop and report; do not silently create a replacement branch with a different base.

### 5.2 Keep changes narrow

- Modify only the production files and tests necessary for H1/H2.
- Avoid formatting unrelated files or performing unrelated refactors.
- Do not update final evidence reports in this phase.
- Do not change the approved B3 code branch or B2 baseline.
- Do not merge or cherry-pick into `master`.

### 5.3 Minimum verification before commit

Run checks appropriate to the changed code and the repository's established test scripts. At minimum, attempt and report:

1. Focused H1 tests.
2. Focused H2 tests.
3. `node --test tests/bilingual_b3_ai_localization_test.mjs` (if the B3 suite remains in use; adjust only if a clearly justified test reorganization is required).
4. `node --test tests/bilingual_b2_final_hardening_test.mjs`.
5. `node --test tests/bilingual_b2_ui_test.mjs`.
6. `node --test tests/bilingual_b1_foundation_test.mjs`.
7. `npm test` (full existing regression runner).
8. `npx tsc --noEmit`.
9. `python tests/test_gpu_auth.py` and `python tests/test_gpu_server_concurrency.py` if the existing project environment supports them and they are part of the project's standard verification protocol.
10. `npx expo-doctor` and `npx expo config --type public` if the existing project environment supports them.
11. `git diff --check`.
12. A focused secret scan of the final diff and changed files. Never print secrets into logs or reports.

Do not claim all checks passed if one was not run. Distinguish:

- local developer-machine checks;
- GitHub Actions checks;
- checks not run / blocked by environment;
- checks intentionally excluded (live Gemini, native build, physical-device QA).

### 5.4 Commit and push code

After the focused tests and required regression checks have run:

1. Inspect the complete diff and staged diff.
2. Verify no `.env`, API key, token, personal credential, local database, private user data, generated binary, or unrelated file is staged.
3. Stage explicit file paths only; do not blindly stage the entire working tree.
4. Commit with a clear message, for example:

```text
fix(i18n): harden legacy English word context and quiz filtering
```

5. Push the dedicated branch to `origin`.
6. Confirm the remote branch points to the exact pushed SHA.
7. Check GitHub Actions for the exact pushed code SHA. If CI is still running, report it as `IN_PROGRESS`; do not call it successful. If CI fails, inspect and fix only failures related to this scope, push a new commit, and repeat the code review handoff with the new final SHA.
8. Never force-push.

### 5.5 Phase A handoff — STOP after code push

Provide a factual handoff containing:

- code branch name;
- exact base SHA;
- final pushed code SHA and commit URL;
- changed files with a one-line reason for each;
- H1 implementation behavior;
- H2 implementation behavior;
- exact focused test commands and results;
- full regression / TypeScript / Python / Expo checks and results;
- GitHub Actions run URL, exact tested SHA, and status;
- `git diff --check` and secret scan results;
- known limitations and anything not run;
- explicit statement that B4 was not started and no branch was merged.

Then write exactly:

```text
PHASE A COMPLETE — CODE PUSHED — AWAITING INDEPENDENT PRODUCT OWNER REVIEW.
NO FINAL EVIDENCE UPDATE HAS BEEN PUSHED.
```

**STOP. Do not proceed to Phase B in this run.**

---

## 6. Evidence branch update protocol (Phase B — locked until authorized)

This phase is deliberately gated. Run it only after the Product Owner / ChatGPT has inspected the pushed code and then sends:

```text
PO REVIEW PASSED — PROCEED TO EVIDENCE UPDATE
```

A code push or green CI does not itself authorize Phase B.

### 6.1 Evidence branch preflight

1. Fetch and inspect the latest `docs/bilingual-readiness-audit` remote head. Do not assume it is still `ec99aa832a036244abbf4e841ebdd3bf8ee7bf33` after the code review period.
2. Preserve all intervening commits. Never force-push or reset the evidence branch.
3. Confirm the evidence branch still contains the current structure under `docs/project-evidence/`.
4. Keep application source code off this branch.
5. Make documentation claims only from the final code commit that passed independent review and the corresponding verified CI run.

### 6.2 Evidence files to create or update

Create dedicated hardening evidence files under `docs/project-evidence/bilingual-audit/`:

- `B3_FINAL_HARDENING_IMPLEMENTATION_REPORT.md`
- `B3_FINAL_HARDENING_TEST_REPORT.md`
- `B3_FINAL_HARDENING_DESIGN_RATIONALE.md`
- `B3_FINAL_HARDENING_DEMO_AND_EVIDENCE_CHECKLIST.md`

Store the verbatim prompt in:

- `docs/project-evidence/prompts/DaiDai_B3_Final_Hardening_Prompt.md`

Prepare a submission-oriented English evidence map at:

- `docs/project-evidence/final-submission/ENGLISH_PRESENTATION_EVIDENCE_PLAN.md`

Update existing documents only where they need a factual reference to the accepted hardening result:

- `B3_IMPLEMENTATION_REPORT.md`
- `B3_TEST_REPORT.md`
- `B3_DESIGN_RATIONALE_AND_ACADEMIC_EVIDENCE.md`
- `B3_DEMO_AND_EVIDENCE_CHECKLIST.md`
- `Bilingual_Implementation_Roadmap.md`
- `AUDIT_EXECUTION_LOG.md`
- `Project_Evidence_Index.md`
- `docs/project-evidence/README.md` only if a cross-branch or evidence-navigation note is necessary.

Do not rewrite the historical B1/B2/B3 records to make it appear that the work was always complete. Add a clearly dated follow-up / hardening entry and preserve the original B3 implementation commit and initial test result as historical evidence.

### 6.3 Required content of the hardening evidence

The reports must be understandable to an academic reviewer and written in professional English. Include:

**Implementation report**
- problem statement for H1 and H2;
- legacy data scenarios and why the original behavior was unsafe;
- files/functions changed;
- before/after behavior;
- compatibility decisions;
- exact code branch, base SHA, final SHA and commit link;
- link to the exact CI run.

**Test report**
- test IDs and exact commands;
- representative input fixtures (synthetic fixtures only; never expose private learner data);
- expected and actual behavior;
- pass/fail counts and exit codes;
- full regression results;
- local-only vs CI-verified checks;
- explicit tests not performed (live Gemini, native builds, device QA).

**Design rationale**
- why an English-labeled field must not silently show Vietnamese or Chinese;
- why legacy unaccented Vietnamese needs conservative filtering;
- how normalization works, including `đ` / `d` handling if implemented;
- false-positive / false-negative trade-offs;
- why no schema v4 migration or vocabulary rewrite is safer;
- remaining limitations and future work.

**Demo / evidence checklist**
- actual evidence already captured;
- evidence still pending B4 or a real-device walkthrough;
- exact screen / flow needed to demonstrate H1 and H2;
- screenshots must be genuine captures from the real application or test interface;
- never create mock screenshots, synthetic device frames, fake logs, or fabricated AI conversation screenshots.

### 6.4 Required academic submission evidence plan

The course submission brief supplied by the Product Owner is in Traditional Chinese, but the Product Owner is an international student and has explicitly chosen **English for the submission**. Therefore, the presentation plan and all new submission-facing documentation must be in English. Do not translate the final submission into Chinese unless separately requested. Keep Traditional Chinese only where it is actual app content, terminology, or source evidence.

The brief requires **one Project Presentation PDF**, due **December 21, 2026, before 23:59 (Taiwan time)**. It must include:

1. A YouTube project-introduction video link of **no more than three minutes** on the first / cover page.
2. If implemented with Colab: a Colab link and key screenshots.
3. If not implemented with Colab but an accessible implementation link exists: the link and key screenshots.
4. If a generative model cannot provide a runnable implementation link: written explanation and screenshots of the model's actual operation process.
5. The presentation must explain:
   - the model(s) used;
   - the project's objective;
   - key project stages using text and screenshots, including adjustments and prompting / guidance steps;
   - the final result.
6. The scoring rubric is:
   - Project completeness: 35% (3.5 points).
   - Creativity and usefulness: 35% (3.5 points).
   - Project reflection and demo: 30% (3.0 points).
   - Missing a demo video incurs a one-point deduction.
7. All access-controlled links must be opened to the instructor / evaluator. Verify permissions; do not assume a private link is accessible.
8. AI assistance must be clearly disclosed. Explain what AI helped with, what the student understood and decided, and include screenshots showing the actual prompt(s) and generated result(s). Do not present AI-generated content as unaided original work.
9. For text-generation components, include both the generated text and screenshots of the actual interface in which the text was generated / displayed. For DaiDai, capture real app screens and the relevant model / prompt workflow evidence where available.
10. Do not fabricate screenshots, model names, run links, demos, usage metrics, feature-completion claims, or test results.

The presentation-plan document must translate these requirements into a practical DaiDai evidence checklist and slide outline. It must map the criteria to evidence that actually exists in the repository or is still pending.

#### Project-specific academic framing to preserve

Use the existing project proposal, architecture blueprint, and evidence records as the source of truth. A suitable working framing is:

- **Project:** DaiDai 2.0 — a context-aware Taiwanese Mandarin AI learning application / ecosystem.
- **Target users:** international learners, foreign students, expatriate learners, and immigrant professionals living in Taiwan.
- **Problem:** generic Mandarin learning tools may not sufficiently address Taiwanese Traditional Chinese, Taiwan-specific vocabulary, contextual usage, pragmatic nuance, or the real communication needs of people living in Taiwan.
- **Objective:** help learners understand and use Taiwanese Mandarin in context through AI-supported explanations and conversations, Traditional Chinese and Pinyin support, vocabulary capture, local-first learning data, and spaced repetition.
- **Core technical elements documented in the repository:** React Native / Expo mobile application; Google Gemini-based AI workflows (verify exact model IDs from the actual current code before naming versions); SQLite local-first storage; FSRS spaced-repetition scheduling; speech-related components such as Whisper / local GPU processing and Expo Speech where supported by implementation evidence.
- **Bilingual engineering contribution:** Vietnamese / English app and AI workflow localization while preserving Taiwanese Traditional Chinese and Pinyin; consistent locale handling across prompts, structured outputs, caches, quizzes, and legacy data.

Do not claim every architecture proposal item is already implemented. Separate:

- implemented and automatically verified;
- implemented but pending live / device verification;
- proposed or deferred;
- future work.

For all model descriptions, inspect the actual current source configuration and record exact provider / model identifiers only when verified. Do not copy outdated model names from older proposal text without checking the current implementation.

#### Suggested slide outline for the eventual English PDF

Prepare an outline in `ENGLISH_PRESENTATION_EVIDENCE_PLAN.md`; do not create a final PDF or invent missing assets in this task.

1. Cover: project title, student/course metadata placeholders, repository/demo links, and the YouTube introduction link (maximum three minutes).
2. Problem and target users: real Taiwanese Mandarin learning difficulties and the intended user group.
3. Project objective and value proposition: what DaiDai solves and why it is useful.
4. System overview: verified architecture and actual models / services used.
5. Main user workflow / features: only features with implementation evidence.
6. Generative AI workflow: actual prompts, model input/output, app display, and the student's own design / validation decisions.
7. Bilingual engineering challenge: locale snapshots, cache isolation, safe English output, legacy data protection, and H1/H2 hardening after verified completion.
8. Development process: key iterations, prompt guidance, debugging, test evidence, and design adjustments.
9. Results and validation: real application screenshots, repository links, exact commit/CI evidence, and known verification boundaries.
10. Reflection: design trade-offs, limitations, problems encountered, solutions, and next steps.
11. Demo / final result: concise real workflow walkthrough and YouTube demo reference.
12. References / AI assistance disclosure: model/provider documentation and explicit description of AI-assisted work.

The final PDF may be shorter if a more concise structure better fits the final verified project, but it must cover every required rubric item.

### 6.5 Screenshot and video handling

- Maintain screenshot folders already used by the project; inspect their README conventions before adding files.
- Prefer genuine captures with source context, date, build / commit reference, and a brief caption.
- For each AI text-generation example, capture both the generated text and the real interface / prompt context required by the course brief.
- The B3 hardening task may be verifiable through automated fixtures and source-level tests. Do not pretend this alone is a live UI demonstration.
- If the real app / model UI is not available during this task, create a **pending capture checklist** with exact shot descriptions. Do not create placeholder images.
- Do not invent the YouTube URL. Mark it `PENDING — TO BE PROVIDED AFTER RECORDING` until the owner supplies a real public / unlisted link and access is verified.
- Do not claim that a public runnable app or Colab exists unless you have actually verified the URL and permissions.

---

## 7. Phase B commit and push protocol

After the independent code review authorization is received:

1. Update the latest evidence branch without rewriting history.
2. Add the prompt and hardening evidence files described above.
3. Ensure every claim references the exact reviewed code SHA and exact CI run. Use links to GitHub commits and Actions runs.
4. Confirm terminology and status are consistent across all updated reports and the evidence index.
5. Preserve public-safe handling of student identity and contact details. Do not add private contact details, API keys, local databases, access tokens, or private learner records.
6. Run documentation checks: Markdown link / relative-path verification where tooling exists, `git diff --check`, duplicate-heading / stale-status review, and a consistency pass against the actual code and CI evidence.
7. Stage explicit documentation paths only.
8. Commit with a clear message, for example:

```text
docs(bilingual-b3): add final hardening and English submission evidence
```

9. Push `docs/bilingual-readiness-audit` to `origin`.
10. Confirm the remote evidence branch SHA and verify all new / updated files are accessible from GitHub.
11. Do not modify application code in this evidence commit.

### 7.1 Phase B handoff — STOP for independent evidence review

Provide:

- evidence branch name;
- previous evidence SHA and new pushed evidence SHA;
- evidence commit URL;
- exact code SHA referenced by the documents;
- list of created / updated evidence files;
- confirmation that all links resolve;
- confirmation that no fabricated screenshots / claims / URLs were added;
- submission requirements mapped to the English plan;
- outstanding items needed from the Product Owner (for example, YouTube video URL, real device screenshots, any presentation metadata);
- confirmation that B4 remains unstarted unless separately authorized.

Then write exactly:

```text
PHASE B COMPLETE — EVIDENCE PUSHED — AWAITING INDEPENDENT EVIDENCE REVIEW.
NO MERGE OR B4 EXECUTION PERFORMED.
```

Stop. Do not merge or start B4.

---

## 8. Final acceptance criteria for this task

The hardening code is ready for independent Product Owner review only when:

- H1 is fixed: English mode cannot display Vietnamese or Chinese data as an English gloss in the local-first Word Context path.
- H2 is fixed: Vietnamese written without diacritics is not incorrectly accepted as an English quiz prompt in the specified legacy scenario.
- Genuine English prompts are not indiscriminately rejected by an overbroad filter.
- Vietnamese mode remains correct.
- Traditional Chinese and Pinyin remain intact.
- No vocabulary data was rewritten; `vocabulary.vi` remains Vietnamese.
- SQLite remains `user_version = 3`.
- FSRS and backup compatibility remain intact.
- Focused tests and the agreed regression checks have been run and honestly reported.
- The pushed code commit is the exact commit tested by GitHub Actions, with CI status reported accurately.
- The code is on the dedicated hardening branch, not merged into `master`.
- Phase A handoff is complete and the Agent has stopped before evidence finalization.

The evidence update is ready for independent review only when:

- Phase B was explicitly authorized;
- hardening reports describe the actual reviewed code and test evidence;
- historical B3 evidence is preserved rather than rewritten;
- the English academic presentation evidence plan maps every course requirement to existing or clearly pending evidence;
- the evidence branch is pushed and the new files are verified on GitHub.

---

## 9. Explicitly prohibited actions

Do not:

- start B4, build Android APK / iOS IPA, install on physical devices, or run device QA;
- call live Gemini from automated tests or expose API keys;
- migrate SQLite to v4 or change any persisted vocabulary schema;
- overwrite, translate, delete, or “repair” historical `vocabulary.vi` values;
- change FSRS algorithms, ratings, intervals, or backup format;
- add dependencies or online language detection;
- perform unrelated UI, architecture, performance, or refactoring work;
- update `master`, `main`, or `develop`, open an automatic merge, or force-push;
- fabricate model usage, screenshots, screen recordings, demo URLs, Colab notebooks, metrics, or test results;
- claim that CI tested a different SHA than the one being reported;
- claim independent Product Owner acceptance on the Agent's own authority;
- complete Phase B before the exact authorization phrase is received.

**Priority order:** data integrity → correctness of English/Vietnamese learning content → regression safety → traceable Git history → academically honest evidence → delivery speed.

**End of prompt.**
