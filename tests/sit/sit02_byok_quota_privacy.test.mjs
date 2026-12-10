import assert from 'node:assert/strict';
import test from 'node:test';
import {
  compileSitModules,
  loadCompiled,
  resetTestDatabase,
  mockState,
} from './helpers.mjs';

compileSitModules();

const TEST_KEY_1 = 'SYNTHETIC_GEMINI_TEST_KEY_1';
const TEST_KEY_2 = 'SYNTHETIC_GEMINI_TEST_KEY_2';

test('SIT-02: BYOK SecureStore migration, x-goog-api-key header, 429 cooldown rotation, empty /models & diagnostics privacy', async () => {
  const { db } = await resetTestDatabase();
  const secureKeys = loadCompiled('src/services/secureKeys.js');
  const quotaTracker = loadCompiled('src/services/quotaTracker.js');
  const geminiTransport = loadCompiled('src/services/geminiTransport.js');
  const modelCap = loadCompiled('src/services/modelCapabilities.js');
  const diag = loadCompiled('src/services/diagnostics.js');
  const api = loadCompiled('src/services/api.js');

  diag.clearDiagnostics();
  modelCap.invalidateModelCapabilitiesCache();
  geminiTransport.resetGeminiHttpDiagnostics();
  quotaTracker.resetQuotaTrackerMemoryForTest();

  // 1. Seed legacy SQLite keys -> migrate to SecureStore -> verify SQLite cleared & SecureStore holds keys
  await db.runAsync(
    `INSERT OR REPLACE INTO app_settings (key, value) VALUES ('gemini_keys', ?)`,
    [`${TEST_KEY_1},${TEST_KEY_2}`]
  );

  await api.ensureGeminiKeysInitialized();
  const activeKeys = api.getGeminiKeys();
  assert.deepEqual(activeKeys, [TEST_KEY_1, TEST_KEY_2]);

  const legacyRow = await db.getFirstAsync(`SELECT value FROM app_settings WHERE key = 'gemini_keys'`);
  assert.equal(legacyRow, null, 'Legacy SQLite gemini_keys must be removed after verified migration');

  // 2. Empty /models capability intersection safely rejects without blind fallback
  const emptyCap = await modelCap.getAvailableModelsForKey(
    TEST_KEY_1,
    ['gemini-3.5-flash-lite', 'gemini-3.5-flash'],
    {
      fetchImpl: async (url, init) => {
        assert.equal(init.headers['x-goog-api-key'], TEST_KEY_1);
        assert.equal(String(url).includes('?key='), false);
        return new Response(
          JSON.stringify({ models: [{ name: 'models/embedding-001', supportedGenerationMethods: ['embedContent'] }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      },
    }
  );
  assert.equal(emptyCap.compatible, false);
  assert.deepEqual(emptyCap.models, []);

  // 3. Transport: x-goog-api-key header only, 429 cooldown rotates from KEY_1 to KEY_2
  const seenHeaders = [];
  const seenUrls = [];
  await geminiTransport.executeGeminiJsonPost(
    { model: 'gemini-3.5-flash', apiKey: TEST_KEY_1, body: { contents: [] } },
    {
      recordAttempt: (k) => quotaTracker.recordGeminiRequest(k),
      recordRateLimit: (k, body) => quotaTracker.recordGemini429(k, body),
      fetchImpl: async (url, init) => {
        seenUrls.push(String(url));
        seenHeaders.push(init.headers);
        return new Response(JSON.stringify({ error: { message: 'Resource has been exhausted per minute' } }), { status: 429 });
      },
    }
  );

  // Confirm exhausted state recorded on KEY_1 & KEY_2 remains ready
  assert.equal(quotaTracker.getKeyQuotaInfo(TEST_KEY_1).status, 'exhausted_rpm');
  assert.equal(quotaTracker.getKeyQuotaInfo(TEST_KEY_2).status, 'ready');
  assert.equal(quotaTracker.isLastAvailableKey(TEST_KEY_2, [TEST_KEY_1, TEST_KEY_2]), true);

  // Real api.ts end-to-end 429 rotation check:
  // Reset quota state & re-set key index so TEST_KEY_1 starts active -> 429 triggers live rotation to TEST_KEY_2
  quotaTracker.resetQuotaTrackerMemoryForTest();
  await api.setCustomUserKeys([TEST_KEY_1, TEST_KEY_2]);
  const apiRotationHeaders = [];
  mockState.fetchHandler = async (url, init) => {
    const u = String(url);
    assert.equal(u.includes('key='), false, 'URL must never carry API key query parameter');
    const hdrKey = init?.headers?.['x-goog-api-key'] || '';
    if (!u.includes(':generateContent') && u.includes('/models')) {
      return new Response(
        JSON.stringify({
          models: [{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }],
        }),
        { status: 200 }
      );
    }
    apiRotationHeaders.push(hdrKey);
    if (hdrKey === TEST_KEY_1) {
      return new Response(JSON.stringify({ error: { message: 'Per minute quota exceeded' } }), { status: 429 });
    }
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    terms: [{ original_term: 'Cache', tw_traditional: '快取', pinyin: 'kuài qǔ', vi: 'Bộ nhớ đệm' }],
                  }),
                },
              ],
            },
          },
        ],
      }),
      { status: 200 }
    );
  };
  const rotatedTerms = await api.suggestTerms('it', [], 1);
  assert.equal(rotatedTerms.length, 1);
  assert.equal(rotatedTerms[0].tw_traditional, '快取');
  assert.ok(
    apiRotationHeaders.includes(TEST_KEY_1) && apiRotationHeaders.includes(TEST_KEY_2),
    `Expected rotation from TEST_KEY_1 to TEST_KEY_2, saw ${JSON.stringify(apiRotationHeaders)}`
  );

  for (const u of seenUrls) {
    assert.equal(u.includes('key='), false, 'URL must never carry API key query parameter');
    assert.equal(u.includes(TEST_KEY_1), false);
  }
  assert.equal(seenHeaders[0]['x-goog-api-key'], TEST_KEY_1);

  await quotaTracker.flushAndClearQuotaTimerForTest();

  // 4. Privacy invariant: neither SQLite quota ledger nor diagnostics contains raw key values
  const ledgerRow = await db.getFirstAsync(`SELECT value FROM app_settings WHERE key = 'gemini_quota_ledger'`);
  assert.ok(ledgerRow && ledgerRow.value);
  assert.equal(ledgerRow.value.includes(TEST_KEY_1), false);
  assert.equal(ledgerRow.value.includes(TEST_KEY_2), false);

  for (let i = 0; i < diag.MAX_DIAGNOSTIC_ENTRIES + 5; i++) {
    diag.appendDiagnostic({
      timestamp: Date.now() + i,
      logicalCallCount: i + 1,
      httpAttemptCount: 1,
      retryCount: 0,
      model: 'gemini-3.5-flash',
      status: 200,
      latencyMs: 120,
      cacheHit: false,
      errorCategory: `err_${i}\nline2`,
    });
  }
  const snap = diag.getDiagnostics();
  assert.equal(snap.length, diag.MAX_DIAGNOSTIC_ENTRIES);
  assert.equal(JSON.stringify(snap).includes(TEST_KEY_1), false);
  assert.equal(JSON.stringify(snap).includes(TEST_KEY_2), false);
  assert.equal(snap[snap.length - 1].errorCategory.includes('\n'), false, 'Control characters stripped in diagnostics');
});
