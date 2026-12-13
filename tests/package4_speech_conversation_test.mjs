import assert from 'node:assert/strict';
import fs from 'node:fs';
import Module from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';

const projectRoot = path.resolve(import.meta.dirname, '..');
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daidai-pkg4-test-'));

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
    'src/utils/keyFingerprint.ts',
    'src/utils/vocabNormalize.ts',
    'src/utils/similarity.ts',
    'src/utils/aiChatUi.ts',
    'src/utils/recorderLifecycle.ts',
    'src/utils/dialogueSummary.ts',
    'src/constants/offlinePhrases.ts',
    'src/constants/topics.ts',
    'src/constants/fields.ts',
    'src/constants/scenarios.ts',
    'src/database/migrations.ts',
    'src/database/dueQueries.ts',
    'src/database/repository.ts',
    'src/services/fsrs.ts',
    'src/services/offlineQuiz.ts',
    'src/services/validators.ts',
    'src/services/guardrails.ts',
    'src/services/modelCapabilities.ts',
    'src/services/diagnostics.ts',
    'src/services/geminiTransport.ts',
    'src/services/secureKeys.ts',
    'src/services/quotaTracker.ts',
    'src/services/conversationContext.ts',
    'src/services/api.ts',
  ],
  { cwd: projectRoot, stdio: 'pipe' }
);

let activeTestDbAdapter = null;
const projectReq = Module.createRequire(path.join(projectRoot, 'package.json'));
const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'react-native') return { NativeModules: {}, Platform: { OS: 'ios' } };
  if (request === 'react-native-get-random-values') return {};
  if (request === 'uuid') return origLoad.call(this, projectReq.resolve('uuid'), parent, isMain);
  if (request === 'expo-file-system/legacy') {
    return {
      cacheDirectory: 'file:///mock/cache/',
      documentDirectory: 'file:///mock/documents/',
      EncodingType: { Base64: 'base64', UTF8: 'utf8' },
      getInfoAsync: async () => ({ exists: true, size: 16 }),
      readAsStringAsync: async () => 'RkFLRV9BVURJTw==',
      deleteAsync: async () => {},
      uploadAsync: async () => ({ status: 500, body: '{}' }),
      FileSystemUploadType: { MULTIPART: 0 },
    };
  }
  if (request === 'expo-secure-store') {
    return { getItemAsync: async () => null, setItemAsync: async () => {}, deleteItemAsync: async () => {} };
  }
  if (request === 'expo-notifications') {
    return {
      setNotificationHandler: () => {},
      scheduleNotificationAsync: async () => '',
      cancelScheduledNotificationAsync: async () => {},
    };
  }
  if (
    request.endsWith('database/schema') ||
    (request === './schema' && parent?.filename?.includes('database'))
  ) {
    return {
      getDatabase: () => {
        if (!activeTestDbAdapter) throw new Error('Test DB adapter not initialized');
        return activeTestDbAdapter;
      },
      initDatabase: async () => {},
    };
  }
  if (request === 'ts-fsrs') return origLoad.call(this, projectReq.resolve('ts-fsrs'), parent, isMain);
  return origLoad.apply(this, arguments);
};

const req = Module.createRequire(import.meta.url);
const {
  createRecorderLifecycleState,
  markRecordingStarted,
  claimRecordingStop,
  markRecordingStopped,
  isTransientCacheAudioUri,
  cleanupTransientAudioFile,
} = req(path.join(outDir, 'utils', 'recorderLifecycle.js'));
const {
  CONTEXT_TTL_MS,
  isContextDependentUtterance,
  selectEligibleContextTurns,
  buildContextFingerprint,
  buildInstantCacheKey,
  buildRegisterPromptSection,
} = req(path.join(outDir, 'services', 'conversationContext.js'));
const {
  resolveTurnRoles,
  getOptionExplanation,
  buildDialogueSummary,
} = req(path.join(outDir, 'utils', 'dialogueSummary.js'));
const { SCENARIOS } = req(path.join(outDir, 'constants', 'scenarios.js'));
const { validateDialogueTurnResponse } = req(path.join(outDir, 'services', 'validators.js'));
const { runMigrations } = req(path.join(outDir, 'database', 'migrations.js'));
const { insertVocabularyWithDb, termExistsWithDb } = req(path.join(outDir, 'database', 'dueQueries.js'));
const { invalidateModelCapabilitiesCache } = req(path.join(outDir, 'services', 'modelCapabilities.js'));
const { flushAndClearQuotaTimerForTest } = req(path.join(outDir, 'services', 'quotaTracker.js'));
const {
  ensureGeminiKeysInitialized,
  translateInstantFirstPass,
  transcribeSpeech,
  setCustomUserKeys,
  setGeminiFetchOverrideForTest,
} = req(path.join(outDir, 'services', 'api.js'));
const {
  setLocalGpuUrlSetting,
  getLocalGpuUrlSetting,
} = req(path.join(outDir, 'database', 'repository.js'));

function createSqliteAdapter(sqliteDb) {
  return {
    async execAsync(sql) { sqliteDb.exec(sql); },
    async runAsync(sql, params = []) { return sqliteDb.prepare(sql).run(...params); },
    async getAllAsync(sql, params = []) { return sqliteDb.prepare(sql).all(...params); },
    async getFirstAsync(sql, params = []) { return sqliteDb.prepare(sql).get(...params) ?? null; },
    async withTransactionAsync(task) {
      sqliteDb.exec('BEGIN IMMEDIATE;');
      try { await task(); sqliteDb.exec('COMMIT;'); }
      catch (err) { sqliteDb.exec('ROLLBACK;'); throw err; }
    },
  };
}

test('WP-04 A4: Recorder lifecycle at-most-once convergence & transient vs persistent audio cleanup', async () => {
  const state = createRecorderLifecycleState();
  assert.equal(claimRecordingStop(state), false); // not active

  markRecordingStarted(state);
  // Competing VAD + max-duration + manual stop -> only first claim succeeds
  assert.equal(claimRecordingStop(state), true);
  assert.equal(claimRecordingStop(state), false);
  assert.equal(claimRecordingStop(state), false);
  markRecordingStopped(state);
  assert.equal(state.isActive, false);

  // Unmount while recording -> single safe stop claim
  markRecordingStarted(state);
  state.isUnmounted = true;
  assert.equal(claimRecordingStop(state), true);
  assert.equal(claimRecordingStop(state), false);

  // Transient cache vs persistent documentDirectory
  assert.equal(isTransientCacheAudioUri('file:///mock/cache/rec_1.m4a', 'file:///mock/cache/'), true);
  assert.equal(isTransientCacheAudioUri('file:///mock/documents/native_feedback_1.m4a', 'file:///mock/cache/'), false);

  const deleted = [];
  assert.equal(await cleanupTransientAudioFile('file:///mock/cache/rec_1.m4a', async (u) => { deleted.push(u); }, 'file:///mock/cache/'), true);
  assert.equal(await cleanupTransientAudioFile('file:///mock/documents/native_feedback_1.m4a', async (u) => { deleted.push(u); }, 'file:///mock/cache/'), false);
  // Idempotent on error
  assert.equal(await cleanupTransientAudioFile('file:///mock/cache/rec_2.m4a', async () => { throw new Error('already deleted'); }, 'file:///mock/cache/'), false);
  assert.deepEqual(deleted, ['file:///mock/cache/rec_1.m4a']);
});

test('WP-04 B1/B2: Cloud-only audio cutover skips retired local GPU endpoints and preserves legacy settings', async () => {
  const sqlite = new DatabaseSync(':memory:');
  const adapter = createSqliteAdapter(sqlite);
  await runMigrations(adapter);
  activeTestDbAdapter = adapter;

  await setLocalGpuUrlSetting('http://192.168.1.55:8000/');
  assert.equal(await getLocalGpuUrlSetting(), 'http://192.168.1.55:8000');

  await ensureGeminiKeysInitialized();
  setCustomUserKeys(['FAKE_PKG4_WP04_KEY']);
  invalidateModelCapabilitiesCache();

  let localCalls = 0;
  setGeminiFetchOverrideForTest(async (url) => {
    const u = String(url);
    if (u.includes('192.168.1.55') || u.includes('/health') || u.includes('/transcribe')) {
      localCalls += 1;
      throw new Error(`Retired local GPU endpoint must not be contacted: ${u}`);
    }
    if (u.includes('/models?')) {
      return new Response(
        JSON.stringify({ models: [{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }] }),
        { status: 200 }
      );
    }
    return new Response(
      JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ text: '你好' }) }] } }] }),
      { status: 200 }
    );
  });

  try {
    const res = await transcribeSpeech('file:///mock/cache/wp04_test.m4a', 'zh', 'daily', 1000, 'en');
    assert.equal(localCalls, 0);
    assert.equal(res?.source, 'gemini');
    assert.equal(res?.text, '你好');
  } finally {
    setGeminiFetchOverrideForTest(undefined);
    await flushAndClearQuotaTimerForTest();
    activeTestDbAdapter = null;
  }
});

test('WP-07 C1–C4: Context window (2 turns / 5-min TTL), session isolation, register & cache keys', async () => {
  const evalFixture = JSON.parse(fs.readFileSync(path.join(projectRoot, 'eval', 'taiwan_cases.json'), 'utf8'));
  const now = 1_700_000_000_000;

  for (const c of evalFixture.cases) {
    const turns = c.context_turns.map((t) => ({ ...t, session_id: c.session_id, created_at: now + t.offset_ms }));
    const dep = isContextDependentUtterance(c.utterance, c.sender);
    assert.equal(dep, c.expected_context_dependent, `Case ${c.id} context-dependence mismatch`);
    const eligible = dep ? selectEligibleContextTurns(turns, c.session_id, c.utterance, now) : [];
    assert.equal(eligible.length, c.expected_eligible_turns, `Case ${c.id} eligible turn count mismatch`);
  }

  // Max 2 turns & session isolation
  const manyTurns = [
    { session_id: 's1', sender: 'me', spoken_text: 'T1', created_at: now - 40_000 },
    { session_id: 's2', sender: 'me', spoken_text: 'OTHER_SESSION', created_at: now - 30_000 },
    { session_id: 's1', sender: 'partner', spoken_text: 'T2', created_at: now - 20_000 },
    { session_id: 's1', sender: 'me', spoken_text: 'T3', created_at: now - 10_000 },
    { session_id: 's1', sender: 'partner', spoken_text: 'STALE', created_at: now - CONTEXT_TTL_MS - 1 },
  ];
  const selected = selectEligibleContextTurns(manyTurns, 's1', '那大杯的呢？', now);
  assert.deepEqual(selected.map((t) => t.spoken_text), ['T2', 'T3']);

  // Cache key isolation by context & register
  const fp = buildContextFingerprint(selected);
  const kCtxPolite = buildInstantCacheKey({ sender: 'me', fieldKey: 'daily', normalizedText: 'abc', register: 'polite', contextFingerprint: fp });
  const kCtxCasual = buildInstantCacheKey({ sender: 'me', fieldKey: 'daily', normalizedText: 'abc', register: 'casual', contextFingerprint: fp });
  const kNoCtxPolite = buildInstantCacheKey({ sender: 'me', fieldKey: 'daily', normalizedText: 'abc', register: 'polite' });
  assert.notEqual(kCtxPolite, kCtxCasual);
  assert.notEqual(kCtxPolite, kNoCtxPolite);
  assert.ok(buildRegisterPromptSection('polite').includes('LỊCH SỰ'));
  assert.ok(buildRegisterPromptSection('casual').includes('THÂN MẬT'));

  // Mocked translateInstantFirstPass boundary checks prompt context & register without calling live Gemini
  const sqlite = new DatabaseSync(':memory:');
  const adapter = createSqliteAdapter(sqlite);
  await runMigrations(adapter);
  activeTestDbAdapter = adapter;
  await ensureGeminiKeysInitialized();
  setCustomUserKeys(['FAKE_PKG4_KEY']);
  invalidateModelCapabilitiesCache();

  const capturedPrompts = [];
  setGeminiFetchOverrideForTest(async (url, init) => {
    if (String(url).includes('/models?')) {
      return new Response(
        JSON.stringify({ models: [{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }] }),
        { status: 200 }
      );
    }
    const body = JSON.parse(String(init?.body || '{}'));
    capturedPrompts.push(body?.contents?.[0]?.parts?.[0]?.text || '');
    return new Response(
      JSON.stringify({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                topic: 'food',
                translation_tw: '那大杯的呢？',
                pinyin: 'nà dà bēi de ne?',
                translation_vi: 'Thế còn ly lớn thì sao?',
                translation_en: 'What about the large one?',
                chunks: ['那', '大杯的呢？'],
              }),
            }],
          },
        }],
      }),
      { status: 200 }
    );
  });

  try {
    await translateInstantFirstPass('Thế còn ly lớn thì sao?', 'me', 'daily', {
      register: 'casual',
      contextTurns: selected,
      sessionId: 's1',
      nowMs: now,
    });
    assert.ok(capturedPrompts[0].includes('T2'));
    assert.ok(capturedPrompts[0].includes('THÂN MẬT'));

    // Standalone utterance must NOT include context turns
    await translateInstantFirstPass('Hôm nay trời đẹp quá', 'me', 'daily', {
      register: 'polite',
      contextTurns: selected,
      sessionId: 's1',
      nowMs: now,
    });
    assert.ok(!capturedPrompts[1].includes('T2'));
    assert.ok(capturedPrompts[1].includes('LỊCH SỰ'));
  } finally {
    await flushAndClearQuotaTimerForTest();
    setGeminiFetchOverrideForTest(undefined);
    setCustomUserKeys([]);
    invalidateModelCapabilitiesCache();
    activeTestDbAdapter = null;
    sqlite.close();
  }
});

test('WP-07 D6: Roleplay fallbacks, explanations, duplicate-safe recap save & grounded summary', async () => {
  // Legacy custom scenario omitting role/explanation fields
  const legacyTurn = {
    character_tw: '請問要喝什麼？',
    character_pinyin: 'Qǐngwèn yào hē shénme?',
    character_vi: 'Bạn muốn uống gì?',
    character_en: 'What would you like to drink?',
    options: [
      { tw: '我要珍珠奶茶', pinyin: 'Wǒ yào zhēnzhū nǎichá', vi: 'Cho tôi trà sữa', en: 'I want boba tea' },
      { tw: '隨便', pinyin: 'Suíbiàn', vi: 'Tùy', en: 'Whatever' },
    ],
    correct_index: 0,
  };
  assert.deepEqual(resolveTurnRoles(legacyTurn), { userRole: 'Bạn', partnerRole: 'Đối tác Đài Loan' });
  assert.ok(getOptionExplanation(legacyTurn.options[0], true).length > 0);
  assert.ok(getOptionExplanation(legacyTurn.options[1], false, legacyTurn.options[0]).includes('我要珍珠奶茶'));

  assert.equal(validateDialogueTurnResponse(legacyTurn).valid, true);
  assert.equal(validateDialogueTurnResponse({ character_tw: '', options: [] }).valid, false);
  assert.ok(SCENARIOS.some((s) => s.id === 'convenience_store'));
  assert.ok(SCENARIOS.some((s) => s.id === 'rental_housing'));

  const summary = buildDialogueSummary({
    scenarioTitle: 'Cửa hàng tiện lợi (7-Eleven)',
    turns: [legacyTurn],
    selectedIndices: [0],
    recapSentences: [
      { tw: '請問要喝什麼？', pinyin: 'Qǐngwèn yào hē shénme?', vi: 'Bạn muốn uống gì?', en: 'What would you like to drink?', speakerRole: 'partner' },
      { tw: '我要珍珠奶茶', pinyin: 'Wǒ yào zhēnzhū nǎichá', vi: 'Cho tôi trà sữa', en: 'I want boba tea', speakerRole: 'user' },
    ],
    shownExplanations: ['Cách gọi đồ uống chuẩn tại Đài Loan.'],
  });
  assert.equal(summary.completedTurns, 1);
  assert.equal(summary.correctCount, 1);
  assert.equal(summary.expressions.length, 2);

  // Recap phrase save & duplicate prevention on real SQLite
  const sqlite = new DatabaseSync(':memory:');
  const adapter = createSqliteAdapter(sqlite);
  await runMigrations(adapter);
  let seq = 1;
  const first = await insertVocabularyWithDb(adapter, {
    original_term: 'I want boba tea',
    tw_term: '我要珍珠奶茶',
    tw_traditional: '我要珍珠奶茶',
    pinyin: 'Wǒ yào zhēnzhū nǎichá',
    vi: 'Cho tôi trà sữa',
    scope: 'communication',
    kind: 'sentence',
    topic: 'food',
    context_sentence: 'Hội thoại: Cửa hàng tiện lợi',
    source: 'dialogue',
  }, () => `dlg_${seq++}`);
  assert.equal(first.inserted, true);
  assert.equal(await termExistsWithDb(adapter, 'I want boba tea', 'sentence', '我要珍珠奶茶', 'communication'), true);
  const dup = await insertVocabularyWithDb(adapter, {
    original_term: 'I want boba tea',
    tw_term: '我要珍珠奶茶',
    tw_traditional: '我要珍珠奶茶',
    pinyin: 'Wǒ yào zhēnzhū nǎichá',
    vi: 'Cho tôi trà sữa',
    scope: 'communication',
    kind: 'sentence',
    topic: 'food',
    context_sentence: 'Hội thoại: Cửa hàng tiện lợi',
    source: 'dialogue',
  }, () => `dlg_${seq++}`);
  assert.equal(dup.inserted, false);
  assert.equal(dup.row.id, first.row.id);
  sqlite.close();
});
