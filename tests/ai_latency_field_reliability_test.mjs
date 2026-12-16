import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Module from 'node:module';
import { execFileSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';

const projectRoot = path.resolve(import.meta.dirname, '..');
const outDir = path.join(os.tmpdir(), 'daidai-ai-latency-field-rel-test');
fs.rmSync(outDir, { recursive: true, force: true });

execFileSync(
  process.execPath,
  [
    path.join(projectRoot, 'node_modules', 'typescript', 'bin', 'tsc'),
    '--ignoreConfig',
    '--outDir',
    outDir,
    '--module',
    'commonjs',
    '--target',
    'es2022',
    '--esModuleInterop',
    '--skipLibCheck',
    'src/types/index.ts',
    'src/constants/topics.ts',
    'src/constants/fields.ts',
    'src/i18n/types.ts',
    'src/i18n/locale.ts',
    'src/i18n/runtime.ts',
    'src/i18n/en.ts',
    'src/i18n/vi.ts',
    'src/i18n/index.ts',
    'src/utils/keyFingerprint.ts',
    'src/utils/similarity.ts',
    'src/utils/shuffle.ts',
    'src/utils/vocabNormalize.ts',
    'src/utils/aiChatUi.ts',
    'src/database/migrations.ts',
    'src/database/dueQueries.ts',
    'src/database/repository.ts',
    'src/services/offlineQuiz.ts',
    'src/services/validators.ts',
    'src/services/guardrails.ts',
    'src/services/diagnostics.ts',
    'src/services/geminiTransport.ts',
    'src/services/modelCapabilities.ts',
    'src/services/secureKeys.ts',
    'src/services/quotaTracker.ts',
    'src/services/conversationContext.ts',
    'src/services/feedbackRelevance.ts',
    'src/services/aiPrompts.ts',
    'src/services/api.ts',
    'src/services/fieldSuggestionsController.ts',
  ],
  { cwd: projectRoot, stdio: 'pipe' }
);

let activeDb = null;
const mockSecureStore = new Map();
const projectReq = Module.createRequire(path.join(projectRoot, 'package.json'));
const origLoad = Module._load;

Module._load = function (request, parent, isMain) {
  if (request === 'react-native') {
    return { NativeModules: {}, Platform: { OS: 'ios' }, Alert: { alert: () => {} } };
  }
  if (request === 'react-native-get-random-values') return {};
  if (request === 'uuid') return origLoad.call(this, projectReq.resolve('uuid'), parent, isMain);
  if (request === 'expo-file-system/legacy' || request === 'expo-file-system') {
    return {
      cacheDirectory: 'file:///mock/cache/',
      documentDirectory: 'file:///mock/documents/',
      EncodingType: { Base64: 'base64', UTF8: 'utf8' },
      getInfoAsync: async () => ({ exists: false }),
      readAsStringAsync: async () => '',
      deleteAsync: async () => {},
    };
  }
  if (request === 'expo-secure-store') {
    return {
      getItemAsync: async (k) => (mockSecureStore.has(k) ? mockSecureStore.get(k) : null),
      setItemAsync: async (k, v) => { mockSecureStore.set(k, String(v)); },
      deleteItemAsync: async (k) => { mockSecureStore.delete(k); },
    };
  }
  if (request === 'expo-notifications') {
    return {
      setNotificationHandler: () => {},
      scheduleNotificationAsync: async () => '',
      SchedulableTriggerInputTypes: { TIME_INTERVAL: 'timeInterval', DAILY: 'daily', CALENDAR: 'calendar' },
    };
  }
  if (
    request.endsWith('database/schema') ||
    (request === './schema' && parent?.filename?.includes('database'))
  ) {
    return {
      getDatabase: () => {
        if (!activeDb) throw new Error('activeDb not initialized');
        return activeDb;
      },
      getReadyDatabase: async () => {
        if (!activeDb) throw new Error('activeDb not initialized');
        return activeDb;
      },
      initDatabase: async () => {},
    };
  }
  if (request === 'ts-fsrs') return origLoad.call(this, projectReq.resolve('ts-fsrs'), parent, isMain);
  return origLoad.apply(this, arguments);
};

const req = Module.createRequire(import.meta.url);
const srcOut = outDir;
const { runMigrations } = req(path.join(srcOut, 'database', 'migrations.js'));
const repo = req(path.join(srcOut, 'database', 'repository.js'));
const secureKeys = req(path.join(srcOut, 'services', 'secureKeys.js'));
const diag = req(path.join(srcOut, 'services', 'diagnostics.js'));
const validators = req(path.join(srcOut, 'services', 'validators.js'));
const transport = req(path.join(srcOut, 'services', 'geminiTransport.js'));
const modelCap = req(path.join(srcOut, 'services', 'modelCapabilities.js'));
const quota = req(path.join(srcOut, 'services', 'quotaTracker.js'));
const api = req(path.join(srcOut, 'services', 'api.js'));
const fieldCtrl = req(path.join(srcOut, 'services', 'fieldSuggestionsController.js'));
const i18nRuntime = req(path.join(srcOut, 'i18n', 'runtime.js'));
const offlineQuiz = req(path.join(srcOut, 'services', 'offlineQuiz.js'));

function makeAdapter(sqlite) {
  return {
    async execAsync(sql) { sqlite.exec(sql); },
    async runAsync(sql, p = []) { return sqlite.prepare(sql).run(...p); },
    async getAllAsync(sql, p = []) { return sqlite.prepare(sql).all(...p); },
    async getFirstAsync(sql, p = []) { return sqlite.prepare(sql).get(...p) ?? null; },
    async withTransactionAsync(task) {
      sqlite.exec('BEGIN IMMEDIATE;');
      try { await task(); sqlite.exec('COMMIT;'); } catch (e) { sqlite.exec('ROLLBACK;'); throw e; }
    },
  };
}

function makeModelsRes(models = [
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.1-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.8-flash',
  'gemini-4-hydrogen',
]) {
  return {
    ok: true,
    status: 200,
    headers: { get: () => null },
    text: async () =>
      JSON.stringify({
        models: models.map((m) => ({ name: `models/${m}`, supportedGenerationMethods: ['generateContent'] })),
      }),
    json: async () => ({
      models: models.map((m) => ({ name: `models/${m}`, supportedGenerationMethods: ['generateContent'] })),
    }),
  };
}

function makeCandidateRes(textBody, status = 200, finishReason = 'STOP', usageMetadata = { promptTokenCount: 80, candidatesTokenCount: 220, thoughtsTokenCount: 0, totalTokenCount: 300 }) {
  const payload = {
    candidates: [
      {
        finishReason,
        content: { parts: [{ text: typeof textBody === 'string' ? textBody : JSON.stringify(textBody) }] },
      },
    ],
    usageMetadata,
  };
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    text: async () => JSON.stringify(payload),
    json: async () => payload,
  };
}

async function setupEnv(keys = ['SYNTHETIC_REL_KEY_01']) {
  const sqlite = new DatabaseSync(':memory:');
  activeDb = makeAdapter(sqlite);
  await runMigrations(activeDb);
  mockSecureStore.clear();
  diag.clearDiagnostics();
  transport.resetGeminiHttpDiagnostics();
  modelCap.invalidateModelCapabilitiesCache();
  fieldCtrl.clearMemoryFieldSuggestionsCacheForTest();
  quota.resetQuotaTrackerMemoryForTest();
  api.clearModelCooldownsForTest();
  await secureKeys.saveSecureGeminiKeys(keys);
  await api.ensureGeminiKeysInitialized();
  api.setCustomUserKeys(keys);
  i18nRuntime.registerLocaleRuntime(() => 'en', () => 'en');
  return sqlite;
}

test('T-REL-01: suggestTerms uses FIELD_TERM_SUGGESTIONS profile, minimal thinkingLevel, >=2048 budget for 14 terms & Pinyin schema description', async () => {
  await setupEnv();
  const captured = [];
  api.setGeminiFetchOverrideForTest(async (url, init) => {
    if (String(url).includes('/models?')) return makeModelsRes();
    const model = String(url).split('/models/')[1].split(':')[0];
    const body = JSON.parse(init.body);
    captured.push({ model, body });
    const terms = Array.from({ length: 14 }, (_, idx) => ({
      original_term: `Term ${idx + 1}`,
      tw_traditional: `詞彙${idx + 1}`,
      pinyin: `cí huì ${idx + 1}`,
      vi: `Thuật ngữ ${idx + 1}`,
    }));
    return makeCandidateRes({ terms });
  });

  try {
    const res = await api.suggestTerms('it', ['OldTerm'], 14, undefined, 'en');
    assert.equal(res.length, 14);
    assert.equal(captured.length, 1);
    assert.equal(captured[0].model, 'gemini-3.5-flash-lite');
    assert.equal(captured[0].body.generationConfig.maxOutputTokens, 2048);
    assert.equal(captured[0].body.generationConfig.thinkingConfig?.thinkingLevel, 'minimal');
    const pinyinDesc = captured[0].body.generationConfig.responseSchema?.properties?.terms?.items?.properties?.pinyin?.description || '';
    assert.ok(pinyinDesc.includes('NEVER include Hanzi'));
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
  }
});

test('T-REL-02: suggestTerms validates required fields, safely strips parenthetical Hanzi in Pinyin, and preserves partial valid batch', async () => {
  await setupEnv();
  api.setGeminiFetchOverrideForTest(async (url) => {
    if (String(url).includes('/models?')) return makeModelsRes();
    return makeCandidateRes({
      terms: [
        { original_term: 'Cloud Computing', tw_traditional: '雲端運算', pinyin: 'yún duān yùn suàn (雲端運算)', vi: 'Điện toán đám mây' },
        { original_term: 'Pure Hanzi Pinyin', tw_traditional: '資料庫', pinyin: '資料庫', vi: 'CSDL' },
        { original_term: '', tw_traditional: '伺服器', pinyin: 'sì fú qì', vi: 'Server' },
        { original_term: 'Missing TW', tw_traditional: '   ', pinyin: 'quē shǎo', vi: 'Thiếu' },
        { original_term: 'Missing Pinyin', tw_traditional: '網路', pinyin: '', vi: 'Mạng' },
        { original_term: 'Bad VI', tw_traditional: '模組', pinyin: 'mó zǔ', vi: 12345 },
      ],
    });
  });

  try {
    const terms = await api.suggestTerms('it', [], 14, undefined, 'en');
    assert.equal(terms.length, 1);
    assert.equal(terms[0].original_term, 'Cloud Computing');
    assert.equal(terms[0].pinyin, 'yún duān yùn suàn');

    const lastDiag = diag.getDiagnostics().at(-1);
    assert.ok(lastDiag);
    assert.equal(lastDiag.model, 'gemini-3.5-flash-lite');
    assert.equal(lastDiag.task, 'field_term_suggestions');
    assert.equal(lastDiag.errorCategory, 'vocab_term_validation');
    assert.ok(lastDiag.guardrailWarnings.includes('valid_terms:1'));
    assert.ok(lastDiag.guardrailWarnings.includes('dropped_invalid_terms:5'));
    assert.ok(lastDiag.guardrailWarnings.includes('validation_err_invalid_pinyin_type:2'));
    assert.ok(lastDiag.guardrailWarnings.includes('validation_err_missing_original_term:1'));
    assert.ok(lastDiag.guardrailWarnings.includes('validation_err_missing_tw_traditional:1'));
    assert.ok(lastDiag.guardrailWarnings.includes('validation_err_invalid_vi_type:1'));
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
  }
});

test('T-REL-03: Truncated MAX_TOKENS triggers at most 1 bounded recovery; persistent invalid stops cleanly without infinite retries', async () => {
  await setupEnv();

  // Case A: Truncated partial JSON repaired into incomplete term object -> 1 recovery succeeds
  let callCount = 0;
  api.setGeminiFetchOverrideForTest(async (url) => {
    if (String(url).includes('/models?')) return makeModelsRes();
    callCount += 1;
    if (callCount === 1) {
      return makeCandidateRes('{"terms":[{"original_term":"Microservices"', 200, 'MAX_TOKENS');
    }
    return makeCandidateRes({
      terms: [{ original_term: 'API Gateway', tw_traditional: 'API 閘道器', pinyin: 'API zhá dào qì', vi: 'Cổng API' }],
    });
  });

  try {
    const recovered = await api.suggestTerms('it', [], 14, undefined, 'en');
    assert.equal(callCount, 2);
    assert.equal(recovered.length, 1);
    assert.equal(recovered[0].tw_traditional, 'API 閘道器');
    const lastDiag = diag.getDiagnostics().at(-1);
    assert.ok(lastDiag.guardrailWarnings.includes('recovery:succeeded'));

    // Case B: Persistent malformed recovery -> fails after at most 1 recovery (total 2 calls)
    diag.clearDiagnostics();
    let failCount = 0;
    api.setGeminiFetchOverrideForTest(async (url) => {
      if (String(url).includes('/models?')) return makeModelsRes();
      failCount += 1;
      return makeCandidateRes('{"terms":[{"original_term":"Broken"', 200, 'MAX_TOKENS');
    });
    await assert.rejects(
      () => api.suggestTerms('it', [], 14, undefined, 'en'),
      (err) => err.code === 'MAX_TOKENS_TRUNCATION' || err.code === 'SUGGEST_TERMS_ALL_INVALID'
    );
    assert.equal(failCount, 2);
    const failDiag = diag.getDiagnostics().at(-1);
    assert.ok(failDiag.guardrailWarnings.includes('recovery:failed'));
    assert.ok(failDiag.guardrailWarnings.includes('finish_reason:MAX_TOKENS'));

    // Case C: Truly empty non-truncated array triggers 1 recovery then returns [] cleanly
    let emptyCount = 0;
    api.setGeminiFetchOverrideForTest(async (url) => {
      if (String(url).includes('/models?')) return makeModelsRes();
      emptyCount += 1;
      return makeCandidateRes({ terms: [] }, 200, 'STOP');
    });
    const emptyRes = await api.suggestTerms('it', [], 14, undefined, 'en');
    assert.equal(emptyCount, 2);
    assert.deepEqual(emptyRes, []);
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
  }
});

test('T-REL-04: Scoped exclusions prevent 50+ Communication sentences from crowding out recent batch & active-field terms', async () => {
  const savedDomainItems = [
    { id: 'd_it_1', scope: 'domain', kind: 'term', category: 'it', original_term: 'Docker', tw_traditional: '容器引擎', tw_term: '容器引擎', pinyin: 'róng qì', captured_at: 100 },
    { id: 'd_med_1', scope: 'domain', kind: 'term', category: 'medical', original_term: 'Triage', tw_traditional: '檢傷分類', tw_term: '檢傷分類', pinyin: 'jiǎn shāng', captured_at: 99 },
    // Defensive test: even if communication rows somehow existed in array, they must be stripped
    ...Array.from({ length: 55 }, (_, i) => ({
      id: `comm_${i}`,
      scope: 'communication',
      kind: 'sentence',
      category: 'daily',
      original_term: `Long unrelated conversation sentence number ${i} about buying bubble tea near Taipei Main Station`,
      tw_traditional: `台北車站附近珍珠奶茶對話第${i}句`,
      tw_term: `台北車站附近珍珠奶茶對話第${i}句`,
      pinyin: '...',
      captured_at: 200 + i,
    })),
  ];

  const { excludeWords, totalCandidates } = fieldCtrl.buildFieldExclusionWords({
    savedDomainItems,
    recentBatchTerms: ['Kubernetes', '叢集編排'],
    activeFieldKey: 'it',
    maxItems: 10,
    maxTotalChars: 400,
  });

  assert.equal(excludeWords[0], 'Kubernetes');
  assert.equal(excludeWords[1], '叢集編排');
  assert.ok(excludeWords.includes('Docker'));
  assert.ok(excludeWords.includes('容器引擎'));
  assert.equal(excludeWords.some((w) => w.includes('bubble tea') || w.includes('珍珠奶茶')), false);
  assert.equal(totalCandidates, 6);
});

test('T-REL-05: Field cache respects focus gate, field/locale isolation, TTL expiry, refresh bypass & save eviction', async () => {
  await setupEnv();
  let netCalls = 0;
  const manager = new fieldCtrl.FieldSuggestionRequestManager();

  const makeParams = (overrides = {}) => ({
    manager,
    fieldKey: 'it',
    promptText: 'software engineering',
    lang: 'en',
    isFocused: true,
    forceRefresh: false,
    recentBatchTerms: [],
    getDomainVocabulary: () => repo.getAllVocabulary('domain'),
    ensureOnlineFn: async () => true,
    suggestTermsFn: async (fKey, _ex, _c, _p, lang) => {
      netCalls += 1;
      return [
        { original_term: `${fKey}_${lang}_T1_${netCalls}`, tw_traditional: `詞一_${netCalls}`, pinyin: 'cí yī', vi: 'Một' },
        { original_term: `${fKey}_${lang}_T2_${netCalls}`, tw_traditional: `詞二_${netCalls}`, pinyin: 'cí èr', vi: 'Hai' },
      ];
    },
    featureLabel: 'Term Suggestions',
    onStartLoading: () => {},
    onSuccess: () => {},
    onError: () => {},
    onFinishLoading: () => {},
    ...overrides,
  });

  // 1. Unfocused background mount does NOT call Gemini
  const unfocused = await fieldCtrl.executeFieldSuggestionLoad(makeParams({ isFocused: false }));
  assert.equal(unfocused, 'aborted');
  assert.equal(netCalls, 0);

  // 2. First focused load -> network hit (1 call)
  let rendered = [];
  await fieldCtrl.executeFieldSuggestionLoad(
    makeParams({
      nowMs: 1_000_000,
      onSuccess: ({ terms }) => { rendered = terms; },
    })
  );
  assert.equal(netCalls, 1);
  assert.equal(rendered.length, 2);

  // 3. Second load within TTL -> cache hit (0 net calls)
  const hitOutcome = await fieldCtrl.executeFieldSuggestionLoad(
    makeParams({
      nowMs: 1_005_000,
      onSuccess: ({ terms }) => { rendered = terms; },
    })
  );
  assert.equal(hitOutcome, 'cache_hit');
  assert.equal(netCalls, 1);

  // 4. Locale separation ('vi' does NOT reuse 'en' cache) & field separation ('daily')
  await fieldCtrl.executeFieldSuggestionLoad(makeParams({ lang: 'vi', nowMs: 1_006_000 }));
  assert.equal(netCalls, 2);
  await fieldCtrl.executeFieldSuggestionLoad(makeParams({ fieldKey: 'daily', nowMs: 1_007_000 }));
  assert.equal(netCalls, 3);

  // 5. Saved term eviction prevents saved term returning from cache
  await fieldCtrl.removeSavedTermFromFieldCache('it', 'en', { original_term: 'it_en_T1_1', tw_traditional: '詞一_1' });
  await fieldCtrl.executeFieldSuggestionLoad(
    makeParams({
      nowMs: 1_008_000,
      onSuccess: ({ terms }) => { rendered = terms; },
    })
  );
  assert.equal(rendered.length, 1);
  assert.equal(rendered[0].original_term, 'it_en_T2_1');

  // 6. TTL expiry triggers fresh fetch
  await fieldCtrl.executeFieldSuggestionLoad(makeParams({ nowMs: 1_000_000 + fieldCtrl.FIELD_SUGGESTIONS_CACHE_TTL_MS + 100 }));
  assert.equal(netCalls, 4);

  // 7. Manual forceRefresh bypasses warm cache
  await fieldCtrl.executeFieldSuggestionLoad(makeParams({ forceRefresh: true, nowMs: 1_000_000 + fieldCtrl.FIELD_SUGGESTIONS_CACHE_TTL_MS + 200 }));
  assert.equal(netCalls, 5);
});

test('T-REL-06: Field races (Daily->IT->Daily, slow resolve/reject, ensureOnline pending, abort/blur) never leave stuck spinner', async () => {
  await setupEnv();
  const manager = new fieldCtrl.FieldSuggestionRequestManager();
  let loading = false;
  let visibleTerms = [];
  let visibleError = '';
  const resolvers = new Map();

  const makeControlledLoad = (fieldKey, opts = {}) =>
    fieldCtrl.executeFieldSuggestionLoad({
      manager,
      fieldKey,
      promptText: fieldKey,
      lang: 'en',
      isFocused: true,
      forceRefresh: Boolean(opts.forceRefresh),
      recentBatchTerms: [],
      getDomainVocabulary: async () => [],
      ensureOnlineFn: opts.ensureOnlineFn ?? (async () => true),
      suggestTermsFn: (_fk, _ex, _c, _p, _l, signal) =>
        new Promise((resolve, reject) => {
          const entry = { resolve, reject, signal };
          resolvers.set(opts.tag ?? fieldKey, entry);
          signal.addEventListener('abort', () => {
            reject(Object.assign(new Error('Aborted'), { code: 'REQUEST_ABORTED' }));
          }, { once: true });
        }),
      featureLabel: 'Term Suggestions',
      onStartLoading: () => { loading = true; visibleError = ''; visibleTerms = []; },
      onSuccess: ({ terms }) => { visibleTerms = terms; },
      onError: ({ message }) => { visibleError = message; },
      onFinishLoading: () => { loading = false; },
    });

  // Scenario 1: Daily -> IT -> Daily while first Daily never finished cleanly until late
  const pDaily1 = makeControlledLoad('daily', { tag: 'daily1' });
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(loading, true);

  const pIt = makeControlledLoad('it', { tag: 'it1' });
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(resolvers.get('daily1').signal.aborted, true);

  const pDaily2 = makeControlledLoad('daily', { tag: 'daily2' });
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(resolvers.get('it1').signal.aborted, true);
  assert.equal(loading, true);

  // Even if daily1 had resolved with stale data late (simulated error/late settlement), loading stays true for daily2!
  await pDaily1;
  await pIt;
  assert.equal(loading, true);
  assert.equal(visibleError, '');

  // Resolve daily2 cleanly -> loading exits and daily2 results render
  resolvers.get('daily2').resolve([
    { original_term: 'Subway', tw_traditional: '捷運', pinyin: 'jié yùn', vi: 'Tàu điện' },
  ]);
  const finalDaily = await pDaily2;
  assert.equal(finalDaily, 'success');
  assert.equal(loading, false);
  assert.equal(visibleTerms[0].tw_traditional, '捷運');
  assert.equal(visibleError, '');

  // Scenario 2: Failed load marks failedFieldKey so clearing failed state allows retry (unlike stale lastLoadedFieldRef)
  fieldCtrl.clearMemoryFieldSuggestionsCacheForTest();
  const pFail = makeControlledLoad('finance', { tag: 'fin1', forceRefresh: true });
  await new Promise((r) => setTimeout(r, 5));
  resolvers.get('fin1').reject(Object.assign(new Error('All returned term suggestions failed validation.'), { code: 'SUGGEST_TERMS_ALL_INVALID' }));
  const failOutcome = await pFail;
  assert.equal(failOutcome, 'validation_error');
  assert.equal(loading, false);
  assert.equal(visibleError, 'Could not format valid suggestions. Please retry.');
  assert.equal(visibleError.includes('SUGGEST_TERMS_ALL_INVALID'), false);
  assert.equal(manager.completedFieldKey, null);
  manager.abortActive(); // simulating leaving and re-entering tab clears failedFieldKey
  assert.equal(manager.shouldAutoLoad('finance'), true);

  // Scenario 3: ensureOnline pending while user taps another field
  let releaseOnline;
  let pSlowOnline;
  const onlineStarted = new Promise((resStarted) => {
    pSlowOnline = makeControlledLoad('law', {
      tag: 'law1',
      ensureOnlineFn: () =>
        new Promise((r) => {
          releaseOnline = r;
          resStarted();
        }),
    });
  });
  await onlineStarted;
  const pMed = makeControlledLoad('medical', { tag: 'med1' });
  await new Promise((r) => setTimeout(r, 5));
  releaseOnline(true);
  await pSlowOnline;
  resolvers.get('med1').resolve([
    { original_term: 'Clinic', tw_traditional: '診所', pinyin: 'zhěn suǒ', vi: 'Phòng khám' },
  ]);
  await pMed;
  assert.equal(loading, false);
  assert.equal(visibleTerms[0].tw_traditional, '診所');

  // Scenario 4: Rapid repeated Refresh taps, late stale resolve, and dispose/unmount safety
  let refresh1CallbackFired = false;
  const pRef1 = makeControlledLoad('it', { tag: 'ref1', forceRefresh: true });
  await new Promise((r) => setTimeout(r, 5));
  const pRef2 = makeControlledLoad('it', { tag: 'ref2', forceRefresh: true });
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(resolvers.get('ref1').signal.aborted, true);
  resolvers.get('ref2').resolve([
    { original_term: 'Firewall', tw_traditional: '防火牆', pinyin: 'fáng huǒ qiáng', vi: 'Tường lửa' },
  ]);
  await pRef1;
  await pRef2;
  assert.equal(loading, false);
  assert.equal(visibleTerms[0].tw_traditional, '防火牆');

  // Unmount mid-flight via dispose() cancels active request and prevents post-unmount callbacks
  const pMountAbort = fieldCtrl.executeFieldSuggestionLoad({
    manager,
    fieldKey: 'marketing',
    promptText: 'marketing',
    lang: 'en',
    isFocused: true,
    forceRefresh: true,
    recentBatchTerms: [],
    getDomainVocabulary: async () => [],
    ensureOnlineFn: async () => true,
    suggestTermsFn: (_fk, _ex, _c, _p, _l, signal) =>
      new Promise((resolve, reject) => {
        resolvers.set('unmount1', { resolve, reject, signal });
      }),
    featureLabel: 'Term Suggestions',
    onStartLoading: () => { loading = true; },
    onSuccess: () => { refresh1CallbackFired = true; },
    onError: () => { refresh1CallbackFired = true; },
    onFinishLoading: () => { refresh1CallbackFired = true; },
  });
  await new Promise((r) => setTimeout(r, 5));
  manager.dispose();
  assert.equal(resolvers.get('unmount1').signal.aborted, true);
  resolvers.get('unmount1').resolve([{ original_term: 'KPI', tw_traditional: '關鍵績效指標', pinyin: 'guān jiàn', vi: 'KPI' }]);
  await pMountAbort;
  assert.equal(refresh1CallbackFired, false);
});

test('T-REL-07: 429 generic billing copy allows healthy model fallback; hard billing stops; timeout cools down unless caller aborted', async () => {
  // 1. Generic "plan and billing details" copy with QuotaFailure model dimension falls back to healthy model!
  await setupEnv();
  const seenModels = [];
  api.setGeminiFetchOverrideForTest(async (url, init) => {
    if (String(url).includes('/models?')) return makeModelsRes();
    const model = String(url).split('/models/')[1].split(':')[0];
    seenModels.push({ model, thinking: JSON.parse(init.body)?.generationConfig?.thinkingConfig?.thinkingLevel });
    if (model === 'gemini-3.5-flash-lite') {
      return {
        ok: false,
        status: 429,
        headers: { get: () => null },
        text: async () =>
          JSON.stringify({
            error: {
              code: 429,
              message: 'You exceeded your current quota, please check your plan and billing details.',
              details: [
                {
                  '@type': 'type.googleapis.com/google.rpc.QuotaFailure',
                  violations: [{ quotaId: 'GenerateRequestsPerMinutePerModel', quotaDimensions: { model: 'gemini-3.5-flash-lite' } }],
                },
              ],
            },
          }),
      };
    }
    return makeCandidateRes({
      terms: [{ original_term: 'Backup', tw_traditional: '備份', pinyin: 'bèi fèn', vi: 'Sao lưu' }],
    });
  });

  try {
    const terms = await api.suggestTerms('it', [], 4, undefined, 'en');
    assert.equal(terms[0].tw_traditional, '備份');
    assert.deepEqual(seenModels.map((m) => m.model), ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest']);
    assert.ok(seenModels.every((m) => typeof m.thinking === 'string' && m.thinking.length > 0));

    // Hard billing disabled MUST classify billing_or_tier & stop
    assert.equal(
      api.classifyGemini429(JSON.stringify({ error: { code: 429, message: 'Free tier is not available in your country' } }), null).scope,
      'billing_or_tier'
    );
    assert.equal(
      api.classifyGemini429(JSON.stringify({ error: { code: 429, details: [{ reason: 'BILLING_DISABLED' }] } }), null).scope,
      'billing_or_tier'
    );
    // Project-wide daily quota classified separately from billing_or_tier
    assert.equal(
      api.classifyGemini429(
        JSON.stringify({
          error: {
            code: 429,
            details: [
              {
                '@type': 'type.googleapis.com/google.rpc.QuotaFailure',
                violations: [{ quotaId: 'GenerateRequestsPerDayPerProject' }],
              },
            ],
          },
        }),
        null
      ).scope,
      'project_wide'
    );
    // Retry-After exceeding remaining shared deadline immediately fails with DEADLINE_EXCEEDED without sleeping past deadline
    api.clearModelCooldownsForTest();
    api.setGeminiFetchOverrideForTest(async (url) => {
      if (String(url).includes('/models?')) return makeModelsRes(['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']);
      return {
        ok: false,
        status: 429,
        headers: { get: (h) => (String(h).toLowerCase() === 'retry-after' ? '2' : null) },
        text: async () => JSON.stringify({ error: { code: 429, message: 'Quota exceeded per minute rpm' } }),
      };
    });
    await assert.rejects(
      () => api.suggestTerms('it', [], 4, undefined, 'en', { totalBudgetMs: 800 }),
      (e) => e.code === 'DEADLINE_EXCEEDED'
    );

    // Timeout cooldown: genuine transport AbortError cools down model; caller signal abort does NOT!
    api.clearModelCooldownsForTest();
    api.setGeminiFetchOverrideForTest(async (url) => {
      if (String(url).includes('/models?')) return makeModelsRes(['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']);
      const model = String(url).split('/models/')[1].split(':')[0];
      if (model === 'gemini-3.5-flash-lite') {
        const err = new Error('The operation was aborted');
        err.name = 'AbortError';
        throw err;
      }
      return makeCandidateRes({
        terms: [{ original_term: 'Cache', tw_traditional: '快取', pinyin: 'kuài qǔ', vi: 'Đệm' }],
      });
    });
    const afterTimeout = await api.suggestTerms('it', [], 4, undefined, 'en');
    assert.equal(afterTimeout[0].tw_traditional, '快取');
    assert.ok(api.getModelCooldownRemainingMs('gemini-3.5-flash-lite') > 0);

    // Caller abort must NOT cool down healthy primary model
    api.clearModelCooldownsForTest();
    const callerAc = new AbortController();
    api.setGeminiFetchOverrideForTest(async (url) => {
      if (String(url).includes('/models?')) return makeModelsRes(['gemini-3.5-flash-lite']);
      callerAc.abort();
      const err = new Error('The operation was aborted');
      err.name = 'AbortError';
      throw err;
    });
    await assert.rejects(
      () => api.suggestTerms('it', [], 4, undefined, 'en', { signal: callerAc.signal }),
      (e) => e.code === 'REQUEST_ABORTED'
    );
    assert.equal(api.getModelCooldownRemainingMs('gemini-3.5-flash-lite'), 0);
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
  }
});

test('T-REL-08: Coalesced /models discovery & SHA-256 persistent capability store avoid cold duplicate probes & never leak keys', async () => {
  modelCap.invalidateModelCapabilitiesCache();
  let fetchCount = 0;
  const savedStore = new Map();
  const persistentStore = {
    async load(fp) { return savedStore.get(fp) ?? null; },
    async save(fp, entry) { savedStore.set(fp, entry); },
    async clear(fp) { if (fp) savedStore.delete(fp); else savedStore.clear(); },
  };

  // Monkey-patch global fetch briefly for un-overridden coalescing test
  const prevFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    fetchCount += 1;
    assert.equal(String(url).includes('COALESCE_KEY_SECRET'), false);
    assert.equal(init?.headers?.['x-goog-api-key'], 'COALESCE_KEY_SECRET');
    await new Promise((r) => setTimeout(r, 20));
    return makeModelsRes(['gemini-3.5-flash-lite', 'gemini-3.6-flash']);
  };

  try {
    const [r1, r2, r3] = await Promise.all([
      modelCap.getAvailableModelsForKey('COALESCE_KEY_SECRET', ['gemini-3.5-flash-lite'], { persistentStore }),
      modelCap.getAvailableModelsForKey('COALESCE_KEY_SECRET', ['gemini-3.6-flash'], { persistentStore }),
      modelCap.getAvailableModelsForKey('COALESCE_KEY_SECRET', ['gemini-3.5-flash-lite', 'gemini-3.6-flash'], { persistentStore }),
    ]);
    assert.equal(fetchCount, 1);
    assert.deepEqual(r1.models, ['gemini-3.5-flash-lite']);
    assert.deepEqual(r2.models, ['gemini-3.6-flash']);
    assert.deepEqual(r3.models, ['gemini-3.5-flash-lite', 'gemini-3.6-flash']);
    assert.equal(savedStore.size, 1);
    const storedSerialized = JSON.stringify(Array.from(savedStore.entries()));
    assert.equal(storedSerialized.includes('COALESCE_KEY_SECRET'), false);
  } finally {
    globalThis.fetch = prevFetch;
    modelCap.invalidateModelCapabilitiesCache();
  }
});

test('T-REL-09: AI Chat Reasoning shared deadline + Pass 2 timeout partial draft, Word Context/Roleplay/AnalyzeChunks profiles & Offline Quests preserved', async () => {
  await setupEnv();

  // 1. Verify Word Context & Classify Topic use LIGHTWEIGHT_LOOKUP + classifier failure keeps explanation
  const wordSeenThinking = [];
  api.setGeminiFetchOverrideForTest(async (url, init) => {
    if (String(url).includes('/models?')) return makeModelsRes();
    const b = JSON.parse(init.body);
    wordSeenThinking.push(b.generationConfig?.thinkingConfig?.thinkingLevel);
    if (b.generationConfig?.responseSchema?.properties?.word) {
      return makeCandidateRes({
        word: '報表',
        pinyin: 'bào biǎo',
        vi_in_context: 'Báo cáo',
        en_in_context: 'Report',
        general_meaning: 'Report',
      });
    }
    // Fail topic classifier
    return { ok: false, status: 500, headers: { get: () => null }, text: async () => '{}' };
  });

  try {
    const wc = await api.explainWordInContext('報表', '請給我報表。', 'it', true, 'en');
    assert.equal(wc.word, '報表');
    assert.equal(wc.en_in_context, 'Report');
    const topicRes = await api.classifyTopicForContent('Report 報表', '請給我報表。', 'en');
    assert.equal(topicRes, 'other');
    assert.ok(wordSeenThinking.every((t) => t === 'minimal'));

    // 2. AI Chat Reasoning: Pass 1 returns structured learner-safe draft, Pass 2 exceeds shared deadline -> returns structured partial Pass 1 reply truthfully!
    diag.clearDiagnostics();
    let clock = 1_000_000;
    let chatCallIdx = 0;
    api.setGeminiFetchOverrideForTest(async (url) => {
      if (String(url).includes('/models?')) return makeModelsRes(['gemini-3.5-flash-lite']);
      chatCallIdx += 1;
      if (chatCallIdx === 1) {
        clock += 5_000;
        return makeCandidateRes({
          thought_summary: 'Use polite opening before interrupting in Taiwan offices.',
          content: 'In Taiwan, you can politely say 不好意思，打擾一下.',
          primary_phrase: {
            tw: '不好意思，打擾一下',
            pinyin: 'bù hǎo yì si, dǎ rǎo yí xià',
            vi: 'Xin lỗi, làm phiền một chút',
            en: 'Excuse me, sorry to bother you',
            explanation: 'Polite everyday opener at work or in public.',
            role: 'recommended',
          },
          variations: [
            {
              tw: '請問現在方便嗎？',
              pinyin: 'qǐng wèn xiàn zài fāng biàn ma?',
              vi: 'Xin hỏi bây giờ có tiện không?',
              en: 'Is now a good time?',
              tag: 'More formal',
            },
          ],
          key_words: [{ word: '打擾', pinyin: 'dǎ rǎo', meaning: 'to disturb' }],
          cultural_insight: '',
        });
      }
      // Advance clock past 36s turn budget during Pass 2 attempt
      clock += 35_000;
      return { ok: false, status: 503, headers: { get: () => null }, text: async () => '{}' };
    });

    const partialReply = await api.sendAiChatMessage('How to interrupt politely?', [], [], 'reasoning', 'en', {
      totalBudgetMs: 36_000,
      nowFn: () => clock,
    });
    assert.ok(partialReply.content.includes('不好意思'));
    assert.equal(partialReply.tw, '不好意思，打擾一下');
    assert.equal(partialReply.pinyin, 'bù hǎo yì si, dǎ rǎo yí xià');
    assert.equal(partialReply.phrase_role, 'recommended');
    const partialMeta = JSON.parse(partialReply.metadata || '{}');
    assert.equal(partialMeta.partial_reasoning, true);
    assert.equal(partialMeta.pass2_fallback_reason, 'DEADLINE_EXCEEDED');
    assert.equal(partialMeta.variations.length, 1);
    assert.ok(diag.getDiagnostics().some((d) => d.task === 'ai_chat_reasoning' && d.guardrailWarnings?.includes('partial_reasoning:true')));

    // 3. AI Chat abort during in-flight request propagates REQUEST_ABORTED cleanly
    const chatAc = new AbortController();
    api.setGeminiFetchOverrideForTest(async (url) => {
      if (String(url).includes('/models?')) return makeModelsRes(['gemini-3.5-flash-lite']);
      chatAc.abort();
      const e = new Error('Aborted');
      e.name = 'AbortError';
      throw e;
    });
    await assert.rejects(
      () => api.sendAiChatMessage('Hello', [], [], 'flash', 'en', { signal: chatAc.signal }),
      (e) => e.code === 'REQUEST_ABORTED'
    );

    // 4. Dialogue scenario & analyzeChunks use bounded thinking profiles, and One-Call stays OFF by default
    api.clearModelCooldownsForTest();
    const otherThinking = [];
    api.setGeminiFetchOverrideForTest(async (url, init) => {
      if (String(url).includes('/models?')) return makeModelsRes();
      otherThinking.push(JSON.parse(init.body)?.generationConfig?.thinkingConfig?.thinkingLevel);
      if (String(init.body).includes('turns')) {
        return makeCandidateRes({
          user_role_name: 'Customer',
          partner_role_name: 'Staff',
          turns: [{
            character_tw: '請問要喝什麼？',
            character_pinyin: 'qǐng wèn yào hē shén me?',
            character_vi: 'Bạn muốn uống gì?',
            character_en: 'What would you like to drink?',
            options: [{ tw: '我要一杯紅茶', pinyin: 'wǒ yào yì bēi hóng chá', vi: 'Cho tôi hồng trà', en: 'A black tea please' }],
            is_final: true,
          }],
        });
      }
      return makeCandidateRes({ chunks: [{ tw: '請問', pinyin: 'qǐng wèn', vi: 'Xin hỏi' }] });
    });
    const dlg = await api.generateFullDialogueScenario('Order tea', 'food', undefined, 'en');
    assert.equal(dlg.length, 1);
    const chunks = await api.analyzeChunks('請問要喝什麼', ['請問'], 'en');
    assert.equal(chunks.length, 1);
    assert.deepEqual(otherThinking, ['minimal', 'minimal']);
    assert.equal(await repo.getAudioOneCallEnabled(), false);

    // 5. Offline Quests perform zero network requests
    api.setGeminiFetchOverrideForTest(() => {
      throw new Error('Offline Quest path must NEVER invoke Gemini');
    });
    const offlineQuests = await offlineQuiz.buildOfflineReviewSessionQuests(
      'domain',
      [{ id: 'q1', original_term: 'Server', tw_term: '伺服器', tw_traditional: '伺服器', pinyin: 'sì fú qì', vi: 'Máy chủ', scope: 'domain', kind: 'term', category: 'it', context_sentence: '', captured_at: 1 }],
      [],
      'it',
      undefined,
      'en'
    );
    assert.equal(offlineQuests.length, 1);
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
  }
});

test('T-REL-10: Sentinel privacy test confirms keys, prompts, transcripts, translations, URIs & raw error JSON never leak into diagnostics', async () => {
  await setupEnv(['SENTINEL_SECRET_API_KEY_999']);
  const SENTINEL_PROMPT = 'SENTINEL_PROMPT_DO_NOT_LEAK_XYZ';
  const SENTINEL_ERROR_BODY = 'SENTINEL_PROVIDER_RAW_BODY_888';
  const SENTINEL_TRANSCRIPT = 'SENTINEL_TRANSCRIPT_777';
  const SENTINEL_TRANSLATION = 'SENTINEL_TRANSLATION_666';
  const SENTINEL_URI = 'file:///private/SENTINEL_AUDIO_555.m4a';

  api.setGeminiFetchOverrideForTest(async (url) => {
    if (String(url).includes('/models?')) return makeModelsRes(['gemini-3.5-flash-lite']);
    return {
      ok: false,
      status: 503,
      headers: { get: () => null },
      text: async () => JSON.stringify({ error: { code: 503, message: `${SENTINEL_ERROR_BODY} ${SENTINEL_TRANSCRIPT}` } }),
    };
  });

  try {
    await assert.rejects(() =>
      api.suggestTerms('it', [SENTINEL_TRANSLATION], 14, SENTINEL_PROMPT, 'en')
    );

    const errTag = diag.sanitizeErrorForLog(
      Object.assign(new Error(`${SENTINEL_ERROR_BODY} ${SENTINEL_URI}`), { code: 'SUGGEST_TERMS_ALL_INVALID' })
    );
    assert.equal(errTag, 'SUGGEST_TERMS_ALL_INVALID');

    const report = diag.formatDiagnosticsReport();
    const rawEntries = JSON.stringify(diag.getDiagnostics());
    for (const secret of [
      'SENTINEL_SECRET_API_KEY_999',
      SENTINEL_PROMPT,
      SENTINEL_ERROR_BODY,
      SENTINEL_TRANSCRIPT,
      SENTINEL_TRANSLATION,
      SENTINEL_URI,
    ]) {
      assert.equal(report.includes(secret), false, `Diagnostics report leaked sentinel: ${secret}`);
      assert.equal(rawEntries.includes(secret), false, `Diagnostics entries leaked sentinel: ${secret}`);
    }
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
  }
});
