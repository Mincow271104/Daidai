import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  compileSitModules,
  loadCompiled,
  mockState,
  projectRoot,
} from './helpers.mjs';

compileSitModules();

test('SIT-08: AI Evaluation CLI offline contract, fixture counts (9 cases), token/mode assertions & live gating', async () => {
  const { runAiEvaluation } = loadCompiled('scripts/run-ai-eval.js');
  const fixturePath = path.join(projectRoot, 'eval', 'taiwan_cases.json');
  const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));

  // 1. Verify exact preserved fixture counts: 3 context, 2 flash, 1 reasoning, 1 roleplay, 2 guardrail (total = 9)
  assert.equal(fixture.cases.length, 3);
  assert.equal(fixture.flash_cases.length, 2);
  assert.equal(fixture.reasoning_cases.length, 1);
  assert.equal(fixture.roleplay_cases.length, 1);
  assert.equal(fixture.guardrail_cases.length, 2);

  // 2. Assert --dry-run --no-write makes 0 outbound HTTP calls and reports honest dry-run semantics
  let httpCalls = 0;
  const offlineFetch = async () => {
    httpCalls += 1;
    throw new Error('Dry-run must not make outbound requests');
  };

  const drySummary = await runAiEvaluation(
    {
      live: false,
      writeReport: false,
      fixturePath,
      outDir: mockState.tempFsRoot,
    },
    {},
    offlineFetch
  );
  assert.equal(httpCalls, 0);
  assert.equal(drySummary.mode, 'dry-run');
  assert.equal(drySummary.tokenMetadataSource, 'unavailable_dry_run');
  assert.equal(drySummary.attempted, 9);
  assert.equal(drySummary.passed, 9);
  assert.equal(drySummary.failed, 0);
  assert.ok(drySummary.limitations.some((l) => /does NOT exercise production prompts|dry-run/i.test(l)));

  // 3. Negative assertions: missing must_preserve_tokens or mismatched expected_mode must fail case cleanly
  const negFixturePath = path.join(mockState.tempFsRoot, 'sit08_neg_fixture.json');
  fs.writeFileSync(
    negFixturePath,
    JSON.stringify({
      cases: [],
      guardrail_cases: [],
      flash_cases: [
        { id: 'f_missing_token', query: 'LINE Pay?', expected_mode: 'flash', must_preserve_tokens: ['NONEXISTENT_XYZ'] },
        { id: 'f_wrong_mode', query: 'Valid optional token', expected_mode: 'reasoning' },
        { id: 'f_optional_omitted', query: 'No optional fields provided' },
      ],
      reasoning_cases: [
        { id: 'r_wrong_mode', query: 'Test reasoning Slack API', expected_mode: 'flash', must_preserve_tokens: ['Slack', 'API'] },
      ],
      roleplay_cases: [],
    }),
    'utf8'
  );

  const negSummary = await runAiEvaluation(
    { live: false, writeReport: false, fixturePath: negFixturePath, outDir: mockState.tempFsRoot },
    {},
    offlineFetch
  );
  assert.equal(negSummary.cases.find((c) => c.id === 'f_missing_token').passed, false);
  assert.equal(negSummary.cases.find((c) => c.id === 'f_wrong_mode').passed, false);
  assert.equal(negSummary.cases.find((c) => c.id === 'f_optional_omitted').passed, true, 'Missing optional metadata must succeed cleanly');
  assert.equal(negSummary.cases.find((c) => c.id === 'r_wrong_mode').passed, false);

  // 4. --live without GEMINI_API_KEY fails fast before any network request
  await assert.rejects(
    () =>
      runAiEvaluation(
        { live: true, writeReport: false, fixturePath, outDir: mockState.tempFsRoot },
        { GEMINI_API_KEY: '' },
        offlineFetch
      ),
    /GEMINI_API_KEY/
  );
  assert.equal(httpCalls, 0);
});
