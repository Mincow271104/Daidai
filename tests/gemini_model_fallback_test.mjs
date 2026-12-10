import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compileSitModules,
  createIsolatedDb,
  loadCompiled,
  mockState,
  resetTestDatabase,
} from './sit/helpers.mjs';

compileSitModules();
const api = loadCompiled('src/services/api.js');
const modelCap = loadCompiled('src/services/modelCapabilities.js');
const transport = loadCompiled('src/services/geminiTransport.js');
const repo = loadCompiled('src/database/repository.js');
const secureKeys = loadCompiled('src/services/secureKeys.js');

function createFetchResponse(status, body, headersMap = {}) {
  const textBody = typeof body === 'string' ? body : JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name) => headersMap[String(name).toLowerCase()] ?? null,
    },
    text: async () => textBody,
    json: async () => (typeof body === 'string' ? JSON.parse(body) : body),
  };
}

async function setupSingleByokKey(keyValue) {
  await resetTestDatabase();
  mockState.secureStore.clear();
  process.env.GEMINI_API_KEY = 'DIAGNOSTIC_ENV_KEY_MUST_NOT_BE_USED';
  await secureKeys.saveSecureGeminiKeys([keyValue]);
  await api.ensureGeminiKeysInitialized();
  api.setCustomUserKeys([keyValue]);
  modelCap.invalidateModelCapabilitiesCache();
  api.clearModelCooldownsForTest();
  transport.resetGeminiHttpDiagnostics();
}

function makeAiChatPayload(text = 'Xin chào!') {
  return JSON.stringify({
    candidates: [
      {
        content: {
          parts: [
            {
              text: JSON.stringify({
                content: text,
                tw: '你好',
                pinyin: 'Nǐ hǎo',
                vi: 'Xin chào',
                explanation: '',
                phrase_role: 'vocab',
              }),
            },
          ],
        },
      },
    ],
  });
}

test('Authoritative model catalog excludes deprecated/incompatible defaults & paginates models.list', async () => {
  assert.ok(api.AI_CHAT_MODELS.includes('gemini-3.5-flash-lite'));
  assert.ok(api.AI_CHAT_MODELS.includes('gemini-flash-lite-latest'));
  assert.ok(api.AI_CHAT_MODELS.includes('gemini-3.6-flash'));
  assert.ok(api.AI_CHAT_MODELS.includes('gemini-4-hydrogen'));
  assert.equal(api.isEligibleDefaultGeminiModel('gemini-2.5-flash-lite'), false);
  assert.equal(api.isEligibleDefaultGeminiModel('gemini-2.5-flash'), false);
  assert.equal(api.isEligibleDefaultGeminiModel('gemma-4-31b-it'), false);

  const filtered = api.selectAuthoritativeModelPool([
    'gemini-2.5-flash-lite',
    'gemma-4-31b-it',
    'gemini-3.5-flash-lite',
    'gemini-4-hydrogen',
  ]);
  assert.deepEqual(filtered, ['gemini-3.5-flash-lite', 'gemini-4-hydrogen']);

  // Separate Free-Tier metadata vs runtime models.list pagination
  const catalogIds = new Set(api.GEMINI_FREE_TIER_MODEL_CATALOG.map((m) => m.id));
  assert.ok(catalogIds.has('gemini-3.1-flash-lite'));

  let pageCalls = 0;
  modelCap.invalidateModelCapabilitiesCache('PAGINATE_KEY');
  const res = await modelCap.getAvailableModelsForKey(
    'PAGINATE_KEY',
    ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'],
    {
      fetchImpl: async (url) => {
        pageCalls += 1;
        if (!String(url).includes('pageToken=')) {
          return createFetchResponse(200, {
            models: [
              { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
            ],
            nextPageToken: 'page-2',
          });
        }
        return createFetchResponse(200, {
          models: [
            { name: 'models/gemini-4-hydrogen', supportedGenerationMethods: ['generateContent'] },
          ],
        });
      },
    }
  );
  assert.equal(pageCalls, 2);
  assert.equal(res.compatible, true);
  assert.deepEqual(res.models, ['gemini-3.5-flash-lite', 'gemini-4-hydrogen']);
});

test('503 on primary triggers bounded fallback + temporary cooldown; BYOK key used instead of env key', async () => {
  await setupSingleByokKey('BYOK_TEST_KEY_503');
  const seenModels = [];
  const seenHeaders = [];

  api.setGeminiFetchOverrideForTest(async (url, init) => {
    const u = String(url);
    if (u.includes('/v1beta/models?')) {
      return createFetchResponse(200, {
        models: [
          { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
          { name: 'models/gemini-3.6-flash', supportedGenerationMethods: ['generateContent'] },
        ],
      });
    }
    seenHeaders.push(init?.headers?.['x-goog-api-key']);
    const model = u.split('/models/')[1].split(':')[0];
    seenModels.push(model);
    if (model === 'gemini-3.5-flash-lite') {
      return createFetchResponse(503, { error: { code: 503, status: 'UNAVAILABLE', message: 'High demand' } });
    }
    return createFetchResponse(200, makeAiChatPayload('Fallback OK'));
  });

  try {
    const reply = await api.sendAiChatMessage('你好 nghĩa là gì?', [], [], 'flash');
    assert.equal(reply.content, 'Fallback OK');
    assert.deepEqual(seenModels, ['gemini-3.5-flash-lite', 'gemini-3.6-flash']);
    assert.ok(seenHeaders.every((h) => h === 'BYOK_TEST_KEY_503'));
    assert.equal(await repo.getSetting('gemini_api_key'), null);

    // Next call prefers healthy model first due to temporary cooldown on 3.5-flash-lite
    seenModels.length = 0;
    const reply2 = await api.sendAiChatMessage('再見 nghĩa là gì?', [], [], 'flash');
    assert.equal(reply2.content, 'Fallback OK');
    assert.deepEqual(seenModels, ['gemini-3.6-flash']);
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
    delete process.env.GEMINI_API_KEY;
  }
});

test('500 and network timeout fall back boundedly; all-fail hides raw provider JSON', async () => {
  await setupSingleByokKey('BYOK_TEST_KEY_500');
  const attempts = [];

  api.setGeminiFetchOverrideForTest(async (url) => {
    const u = String(url);
    if (u.includes('/v1beta/models?')) {
      return createFetchResponse(200, {
        models: [
          { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
          { name: 'models/gemini-3.6-flash', supportedGenerationMethods: ['generateContent'] },
        ],
      });
    }
    const model = u.split('/models/')[1].split(':')[0];
    attempts.push(model);
    if (model === 'gemini-3.5-flash-lite') {
      const err = new Error('The operation was aborted');
      err.name = 'AbortError';
      throw err;
    }
    return createFetchResponse(500, { error: { code: 500, status: 'INTERNAL', message: 'RAW_SECRET_TRACE' } });
  });

  try {
    await assert.rejects(
      () => api.sendAiChatMessage('Test', [], [], 'flash'),
      (err) => {
        assert.ok(!err.message.includes('RAW_SECRET_TRACE'));
        assert.ok(!err.message.includes('"error"'));
        return true;
      }
    );
    assert.deepEqual(attempts, ['gemini-3.5-flash-lite', 'gemini-3.6-flash']);
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
    delete process.env.GEMINI_API_KEY;
  }
});

test('429 project-wide quota stops rapid model cycling and respects Retry-After', async () => {
  await setupSingleByokKey('BYOK_TEST_KEY_429');
  const attempts = [];

  api.setGeminiFetchOverrideForTest(async (url) => {
    const u = String(url);
    if (u.includes('/v1beta/models?')) {
      return createFetchResponse(200, {
        models: [
          { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
          { name: 'models/gemini-3.6-flash', supportedGenerationMethods: ['generateContent'] },
          { name: 'models/gemini-4-hydrogen', supportedGenerationMethods: ['generateContent'] },
        ],
      });
    }
    attempts.push(u.split('/models/')[1].split(':')[0]);
    return {
      ok: false,
      status: 429,
      headers: { get: (name) => (name.toLowerCase() === 'retry-after' ? '30' : null) },
      text: async () =>
        JSON.stringify({
          error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'Quota exceeded for per_project' },
        }),
    };
  });

  try {
    await assert.rejects(
      () => api.sendAiChatMessage('Test 429', [], [], 'flash'),
      (err) => {
        assert.ok(err.message.includes('429'));
        assert.ok(err.message.includes('30 giây'));
        assert.ok(!err.message.includes('RESOURCE_EXHAUSTED'));
        return true;
      }
    );
    // Must stop on first model instead of cycling all 3 models
    assert.deepEqual(attempts, ['gemini-3.5-flash-lite']);
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
    delete process.env.GEMINI_API_KEY;
  }
});

test('401/403 and non-thinkingConfig 400 stop immediately without alternate-model attempts', async () => {
  for (const status of [401, 403, 400]) {
    await setupSingleByokKey(`BYOK_TEST_KEY_${status}`);
    const attempts = [];

    api.setGeminiFetchOverrideForTest(async (url) => {
      const u = String(url);
      if (u.includes('/v1beta/models?')) {
        return createFetchResponse(200, {
          models: [
            { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
            { name: 'models/gemini-3.6-flash', supportedGenerationMethods: ['generateContent'] },
          ],
        });
      }
      attempts.push(u.split('/models/')[1].split(':')[0]);
      return createFetchResponse(status, {
        error: { code: status, message: 'RAW_PROVIDER_DETAIL_DO_NOT_LEAK' },
      });
    });

    try {
      await assert.rejects(
        () => api.sendAiChatMessage('Test non-retryable', [], [], 'flash'),
        (err) => {
          assert.ok(!err.message.includes('RAW_PROVIDER_DETAIL_DO_NOT_LEAK'));
          assert.ok(err.message.includes(String(status)));
          return true;
        }
      );
      assert.deepEqual(attempts, ['gemini-3.5-flash-lite']);
    } finally {
      api.setGeminiFetchOverrideForTest(undefined);
      delete process.env.GEMINI_API_KEY;
    }
  }
});

test('Task A: project-wide & ambiguous 429 stop multi-key rotation; model-specific 429 falls back; billing stops', async () => {
  // 1. Project-wide 429 with 2 BYOK keys -> must NOT rotate to key 2 or cycle models
  await resetTestDatabase();
  mockState.secureStore.clear();
  await secureKeys.saveSecureGeminiKeys(['KEY_PROJ_1', 'KEY_PROJ_2']);
  await api.ensureGeminiKeysInitialized();
  api.setCustomUserKeys(['KEY_PROJ_1', 'KEY_PROJ_2']);
  modelCap.invalidateModelCapabilitiesCache();
  api.clearModelCooldownsForTest();

  const seenKeysProj = [];
  const seenModelsProj = [];
  api.setGeminiFetchOverrideForTest(async (url, init) => {
    const u = String(url);
    if (u.includes('/v1beta/models?')) {
      return createFetchResponse(200, {
        models: [
          { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
          { name: 'models/gemini-3.6-flash', supportedGenerationMethods: ['generateContent'] },
        ],
      });
    }
    seenKeysProj.push(init?.headers?.['x-goog-api-key']);
    seenModelsProj.push(u.split('/models/')[1].split(':')[0]);
    return createFetchResponse(429, {
      error: {
        code: 429,
        status: 'RESOURCE_EXHAUSTED',
        message: 'Quota exceeded',
        details: [
          {
            '@type': 'type.googleapis.com/google.rpc.QuotaFailure',
            violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier', quotaMetric: 'generativelanguage.googleapis.com/generate_content_free_tier_requests' }],
          },
          { '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '45s' },
        ],
      },
    });
  });

  try {
    await assert.rejects(
      () => api.sendAiChatMessage('Project quota test', [], [], 'flash'),
      (err) => err.message.includes('429') && err.message.includes('45 giây')
    );
    assert.deepEqual(seenKeysProj, ['KEY_PROJ_1']);
    assert.deepEqual(seenModelsProj, ['gemini-3.5-flash-lite']);
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
  }

  // 2. Ambiguous 429 -> conservative stop (no key rotation, no model cycling)
  await resetTestDatabase();
  mockState.secureStore.clear();
  await secureKeys.saveSecureGeminiKeys(['KEY_AMB_1', 'KEY_AMB_2']);
  await api.ensureGeminiKeysInitialized();
  api.setCustomUserKeys(['KEY_AMB_1', 'KEY_AMB_2']);
  modelCap.invalidateModelCapabilitiesCache();
  api.clearModelCooldownsForTest();
  const seenKeysAmb = [];
  api.setGeminiFetchOverrideForTest(async (url, init) => {
    const u = String(url);
    if (u.includes('/v1beta/models?')) {
      return createFetchResponse(200, {
        models: [
          { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
          { name: 'models/gemini-3.6-flash', supportedGenerationMethods: ['generateContent'] },
        ],
      });
    }
    seenKeysAmb.push(init?.headers?.['x-goog-api-key']);
    return createFetchResponse(429, { error: { code: 429, message: 'Too many requests' } });
  });
  try {
    await assert.rejects(() => api.sendAiChatMessage('Ambiguous 429', [], [], 'flash'));
    assert.deepEqual(seenKeysAmb, ['KEY_AMB_1']);
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
  }

  // 3. Model-specific 429 -> bounded fallback to next eligible model
  await setupSingleByokKey('KEY_MODEL_429');
  const seenModelsSpec = [];
  api.setGeminiFetchOverrideForTest(async (url) => {
    const u = String(url);
    if (u.includes('/v1beta/models?')) {
      return createFetchResponse(200, {
        models: [
          { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
          { name: 'models/gemini-3.6-flash', supportedGenerationMethods: ['generateContent'] },
        ],
      });
    }
    const model = u.split('/models/')[1].split(':')[0];
    seenModelsSpec.push(model);
    if (model === 'gemini-3.5-flash-lite') {
      return createFetchResponse(429, {
        error: {
          code: 429,
          details: [
            {
              '@type': 'type.googleapis.com/google.rpc.QuotaFailure',
              violations: [{ quotaId: 'PerModelLimit', quotaDimensions: { model: 'gemini-3.5-flash-lite' } }],
            },
          ],
        },
      });
    }
    return createFetchResponse(200, makeAiChatPayload('Model-429 Fallback OK'));
  });
  try {
    const reply = await api.sendAiChatMessage('Model specific 429', [], [], 'flash');
    assert.equal(reply.content, 'Model-429 Fallback OK');
    assert.deepEqual(seenModelsSpec, ['gemini-3.5-flash-lite', 'gemini-3.6-flash']);
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
    delete process.env.GEMINI_API_KEY;
  }

  // 4. Billing / tier restriction -> stops immediately
  const billingClass = api.classifyGemini429(
    JSON.stringify({ error: { code: 429, details: [{ reason: 'BILLING_DISABLED' }] } }),
    null
  );
  assert.equal(billingClass.scope, 'billing_or_tier');
});

test('Task B & C: deduplicated snapshot, single attempt per model, cooldown expiry & strict eligibility', async () => {
  // Task C: preview, paid-only, deprecated, and unlisted models excluded from defaults
  assert.equal(api.isEligibleDefaultGeminiModel('gemini-3-flash-preview'), false);
  assert.equal(api.isEligibleDefaultGeminiModel('gemini-4-carbon'), false);
  assert.equal(api.isEligibleDefaultGeminiModel('gemini-2.5-flash-lite'), false);
  assert.equal(api.isEligibleDefaultGeminiModel('unlisted-random-model'), false);
  assert.deepEqual(
    api.selectAuthoritativeModelPool([
      'gemini-3-flash-preview',
      'gemini-4-carbon',
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash-lite',
      'gemini-3.6-flash',
    ]),
    ['gemini-3.5-flash-lite', 'gemini-3.6-flash']
  );

  // Task B: deduplicated snapshot & cooldown expiry
  await setupSingleByokKey('KEY_COOLDOWN_TEST');
  const attempts = [];
  api.setGeminiFetchOverrideForTest(async (url) => {
    const u = String(url);
    if (u.includes('/v1beta/models?')) {
      return createFetchResponse(200, {
        models: [
          { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
          { name: 'models/gemini-3.6-flash', supportedGenerationMethods: ['generateContent'] },
        ],
      });
    }
    const model = u.split('/models/')[1].split(':')[0];
    attempts.push(model);
    return createFetchResponse(503, { error: { code: 503, status: 'UNAVAILABLE' } });
  });

  try {
    // Even if duplicate models exist in pool, each model is attempted at most once
    await assert.rejects(() => api.sendAiChatMessage('Cooldown check', [], [], 'flash'));
    assert.deepEqual(attempts, ['gemini-3.5-flash-lite', 'gemini-3.6-flash']);
    assert.ok(api.getModelCooldownRemainingMs('gemini-3.5-flash-lite') > 0);

    // During cooldown, orderModelsByCooldown keeps deduplicated order and after expiry restores primary
    const now = Date.now();
    const afterExpiry = api.orderModelsByCooldown(
      ['gemini-3.5-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.6-flash'],
      now + 65_000
    );
    assert.deepEqual(afterExpiry, ['gemini-3.5-flash-lite', 'gemini-3.6-flash']);
    assert.equal(api.getModelCooldownRemainingMs('gemini-3.5-flash-lite', now + 65_000), 0);
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
    delete process.env.GEMINI_API_KEY;
  }
});
