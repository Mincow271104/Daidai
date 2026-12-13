import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Module from 'node:module';
import { execFileSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';

const projectRoot = path.resolve(import.meta.dirname, '..');
const outDir = path.join(os.tmpdir(), 'daidai-cloud-audio-test');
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
    'src/utils/recorderLifecycle.ts',
    'src/utils/recorderController.ts',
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
    'scripts/benchmark-audio-pipeline.ts',
  ],
  { cwd: projectRoot, stdio: 'pipe' }
);

let activeDb = null;
const fakeFsFiles = new Map();
const deletedFiles = [];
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
      FileSystemUploadType: { MULTIPART: 1 },
      getInfoAsync: async (uri) => {
        if (!fakeFsFiles.has(uri)) return { exists: false };
        const buf = fakeFsFiles.get(uri);
        return { exists: true, size: buf.length };
      },
      readAsStringAsync: async (uri, opts) => {
        const buf = fakeFsFiles.get(uri);
        if (!buf) throw new Error(`File missing: ${uri}`);
        return opts?.encoding === 'base64' ? buf.toString('base64') : buf.toString('utf8');
      },
      deleteAsync: async (uri) => {
        deletedFiles.push(uri);
        fakeFsFiles.delete(uri);
      },
      uploadAsync: async () => {
        throw new Error('FileSystem.uploadAsync must NEVER be called on Cloud-only runtime');
      },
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
    return { setNotificationHandler: () => {}, scheduleNotificationAsync: async () => '' };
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
const srcOut = path.join(outDir, 'src');
const { runMigrations } = req(path.join(srcOut, 'database', 'migrations.js'));
const repo = req(path.join(srcOut, 'database', 'repository.js'));
const secureKeys = req(path.join(srcOut, 'services', 'secureKeys.js'));
const diag = req(path.join(srcOut, 'services', 'diagnostics.js'));
const transport = req(path.join(srcOut, 'services', 'geminiTransport.js'));
const modelCap = req(path.join(srcOut, 'services', 'modelCapabilities.js'));
const quota = req(path.join(srcOut, 'services', 'quotaTracker.js'));
const api = req(path.join(srcOut, 'services', 'api.js'));
const guardrails = req(path.join(srcOut, 'services', 'guardrails.js'));
const recorderLifecycle = req(path.join(srcOut, 'utils', 'recorderLifecycle.js'));
const { createRecorderController } = req(path.join(srcOut, 'utils', 'recorderController.js'));
const benchmark = req(path.join(outDir, 'scripts', 'benchmark-audio-pipeline.js'));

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

async function setupEnv(keys = ['SYNTHETIC_AUDIO_OPT_KEY']) {
  const sqlite = new DatabaseSync(':memory:');
  activeDb = makeAdapter(sqlite);
  await runMigrations(activeDb);
  mockSecureStore.clear();
  fakeFsFiles.clear();
  deletedFiles.length = 0;
  diag.clearDiagnostics();
  transport.resetGeminiHttpDiagnostics();
  modelCap.invalidateModelCapabilitiesCache();
  api.clearModelCooldownsForTest();
  await secureKeys.saveSecureGeminiKeys(keys);
  await api.ensureGeminiKeysInitialized();
  api.setCustomUserKeys(keys);
  return sqlite;
}

function makeGeminiResp(jsonObj, usageMetadata = { promptTokenCount: 120, candidatesTokenCount: 45, thoughtsTokenCount: 0, totalTokenCount: 165 }) {
  return {
    ok: true,
    status: 200,
    headers: { get: () => null },
    text: async () =>
      JSON.stringify({
        candidates: [{ content: { parts: [{ text: JSON.stringify(jsonObj) }] } }],
        usageMetadata,
      }),
    json: async () => ({
      candidates: [{ content: { parts: [{ text: JSON.stringify(jsonObj) }] } }],
      usageMetadata,
    }),
  };
}

function makeModelsResp(modelIds = ['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.8-flash', 'gemini-4-hydrogen']) {
  return {
    ok: true,
    status: 200,
    headers: { get: () => null },
    text: async () =>
      JSON.stringify({
        models: modelIds.map((m) => ({ name: `models/${m}`, supportedGenerationMethods: ['generateContent'] })),
      }),
    json: async () => ({
      models: modelIds.map((m) => ({ name: `models/${m}`, supportedGenerationMethods: ['generateContent'] })),
    }),
  };
}

// ─── 1. §8.1 Cloud-only architectural invariants ─────────────────────────────

test('§8.1 Cloud-only invariant: legacy GPU settings ignored, zero /health or /transcribe calls across all audio functions & UI source', async () => {
  const sqlite = await setupEnv();
  const sampleUri = 'file:///mock/cache/cloud_only_test.m4a';
  fakeFsFiles.set(sampleUri, Buffer.from('FAKE_AAC_AUDIO_BYTES_12345'));

  // Persist legacy local GPU URL & Bearer token -> must stay preserved yet un-transmitted
  await repo.setLocalGpuUrlSetting('http://192.168.1.99:8000');
  await secureKeys.saveLocalGpuToken('LEGACY_LOCAL_SECRET_TOKEN');

  const urlsSeen = [];
  api.setGeminiFetchOverrideForTest(async (url) => {
    const u = String(url);
    urlsSeen.push(u);
    if (u.includes('192.168.') || u.includes('/health') || u.includes('/transcribe')) {
      throw new Error(`Forbidden local GPU call attempted: ${u}`);
    }
    if (u.includes('/models?')) return makeModelsResp();
    return makeGeminiResp({ text: '請問捷運站在哪裡？', pinyin: 'qǐng wèn jié yùn zhàn zài nǎ lǐ?' });
  });

  try {
    const stt = await api.transcribeSpeech(sampleUri, 'zh', 'daily', 1500, 'en');
    assert.equal(stt?.source, 'gemini');
    assert.equal(stt?.text, '請問捷運站在哪裡');

    // Legacy values remain intact in storage (never wiped nor leaked)
    assert.equal(await repo.getLocalGpuUrlSetting(), 'http://192.168.1.99:8000');
    assert.equal(await secureKeys.getLocalGpuToken(), 'LEGACY_LOCAL_SECRET_TOKEN');

    // Source-code check: gpuDiscovery.ts removed; UI screens do not import or reference gpuDiscovery or transcribeLocal
    assert.equal(fs.existsSync(path.join(projectRoot, 'src', 'services', 'gpuDiscovery.ts')), false);
    const activeFiles = [
      'src/screens/HomeScreen.tsx',
      'src/screens/ConversationScreen.tsx',
      'src/screens/AiChatScreen.tsx',
      'src/components/SpeakPractice.tsx',
      'src/components/NativeFeedbackModal.tsx',
      'src/components/ApiKeySettingsModal.tsx',
      'src/services/api.ts',
    ];
    for (const rel of activeFiles) {
      const code = fs.readFileSync(path.join(projectRoot, rel), 'utf8');
      assert.equal(code.includes('gpuDiscovery'), false, `${rel} must not reference gpuDiscovery`);
      assert.equal(code.includes('transcribeLocal'), false, `${rel} must not reference transcribeLocal`);
      assert.equal(code.includes('checkLocalGpuConnection'), false, `${rel} must not probe GPU`);
    }
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
    await quota.flushAndClearQuotaTimerForTest();
    sqlite.close?.();
  }
});

// ─── 2. §8.2 Feature flag gating, one-call contracts, prompts & fallback ─────

test('§8.2 Default two-stage Cloud baseline vs explicit one-call Home/Conversation modes & schema/request-count accounting', async () => {
  const sqlite = await setupEnv();
  const sampleUri = 'file:///mock/cache/ab_compare.m4a';
  fakeFsFiles.set(sampleUri, Buffer.from('FAKE_AUDIO_ONE_CALL_PAYLOAD'));

  // Verify default feature flag is false
  assert.equal(await repo.getAudioOneCallEnabled(), false);

  let generateContentCalls = 0;
  const bodiesSeen = [];
  api.setGeminiFetchOverrideForTest(async (url, init) => {
    const u = String(url);
    if (u.includes('/models?')) return makeModelsResp();
    generateContentCalls += 1;
    bodiesSeen.push({ url: u, body: JSON.parse(String(init?.body || '{}')) });

    if (generateContentCalls === 1) {
      // Two-stage Step 1 STT
      return makeGeminiResp({ text: 'Tôi muốn uống trà sữa trân châu ít đường', pinyin: '' });
    }
    if (generateContentCalls === 2) {
      // Two-stage Step 2 analyzeText
      return makeGeminiResp({
        items: [{
          sentence_en: 'I want bubble milk tea with less sugar.',
          sentence_tw: '我要喝少糖珍珠奶茶。',
          pinyin: 'wǒ yào hē shǎo táng zhēn zhū nǎi chá.',
          vi: 'Tôi muốn uống trà sữa trân châu ít đường.',
          topic: 'food',
          chunks: ['我要喝', '少糖', '珍珠奶茶。'],
          terms: [],
        }],
      });
    }
    if (generateContentCalls === 3) {
      // Home One-Call (AUDIO_ANALYSIS_SCHEMA)
      return makeGeminiResp({
        transcribed_text: 'Please deploy the API to staging server.',
        items: [{
          sentence_en: 'Please deploy the API to the staging server.',
          sentence_tw: '請把 API deploy 到测试伺服器。',
          pinyin: 'qǐng bǎ API deploy dào cè shì sì fú qì.',
          vi: 'Vui lòng deploy API lên server thử nghiệm.',
          topic: 'work',
          chunks: ['請把 API', 'deploy 到', '测试伺服器。'],
          terms: [{ original_term: 'server', tw_traditional: '伺服器', pinyin: 'sì fú qì', vi: 'máy chủ' }],
        }],
      });
    }
    // Conversation One-Call (CONVERSATION_AUDIO_ONE_CALL_SCHEMA)
    return makeGeminiResp({
      spoken_text: '今天這份簡報用 LINE 傳給你喔',
      topic: 'work',
      translation_tw: '今天这份簡報用 LINE 傳給你喔。',
      pinyin: 'jīn tiān zhè fèn jiǎn bào yòng LINE chuán gěi nǐ o.',
      translation_vi: 'Hôm nay mình gửi bản thuyết trình này cho bạn qua LINE nhé.',
      translation_en: "I'll send you this presentation on LINE today.",
      chunks: ['今天这', '份簡報', '用 LINE 傳給你喔。'],
    });
  });

  try {
    // A. Default processAudio runs 2 Cloud calls (STT + analyzeText)
    const twoStageRes = await api.processAudio(sampleUri, 'daily', 2200, 'vi');
    assert.equal(generateContentCalls, 2);
    assert.equal(twoStageRes.source, 'gemini');
    assert.equal(twoStageRes.transcribed_text, 'Tôi muốn uống trà sữa trân châu ít đường');
    assert.equal(twoStageRes.items?.length, 1);

    // B. Toggle feature flag ON -> processAudio executes exactly ONE Gemini call returning both transcript + items
    await repo.setAudioOneCallEnabled(true);
    assert.equal(await repo.getAudioOneCallEnabled(), true);

    const oneCallHome = await api.processAudio(sampleUri, 'it', 2500, 'en');
    assert.equal(generateContentCalls, 3, 'One-call Home must use exactly 1 Gemini generation call');
    assert.equal(oneCallHome.source, 'gemini');
    assert.equal(oneCallHome.transcribed_text, 'Please deploy the API to staging server.');
    // §8.3 Safe Traditional Chinese normalization applied on Simplified leakage ('测试' -> '測試') while preserving 'API' and 'deploy'
    assert.equal(oneCallHome.items?.[0].sentence_tw, '請把 API deploy 到測試伺服器。');
    assert.ok(oneCallHome.items?.[0].sentence_tw.includes('API'));
    assert.ok(oneCallHome.items?.[0].sentence_tw.includes('deploy'));

    // C. Conversation One-Call (`sender='partner'`, `appLanguage='en'`, context/register aware)
    const convOneCall = await api.translateAudioTurnOneCall(sampleUri, 'partner', 'it', {
      durationMs: 2100,
      register: 'casual',
      lang: 'en',
    });
    assert.equal(generateContentCalls, 4, 'One-call Conversation must use exactly 1 Gemini generation call');
    assert.equal(convOneCall.source, 'gemini');
    assert.equal(convOneCall.spoken_text, '今天這份簡報用LINE傳給你喔');
    assert.equal(convOneCall.translation_tw, '今天這份簡報用 LINE 傳給你喔。');
    assert.ok(convOneCall.translation_tw.includes('LINE'));
    assert.ok(convOneCall.chunks && convOneCall.chunks.length === 3);

    // Verify task-specific routing & telemetry recorded in diagnostics
    const entries = diag.getDiagnostics();
    assert.equal(entries[entries.length - 2].task, 'audio_study_single_call');
    assert.equal(entries[entries.length - 1].task, 'audio_conversation_single_call');
    assert.equal(entries[entries.length - 1].audioDurationMs, 2100);
    assert.equal(entries[entries.length - 1].audioApproxBytes, 27);
    assert.ok(entries[entries.length - 1].stages.gemini_request_ms >= 0);
    assert.equal(entries[entries.length - 1].usageMetadata?.totalTokenCount, 165);
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
    await quota.flushAndClearQuotaTimerForTest();
    sqlite.close?.();
  }
});

// ─── 3. §8.3 Silence/hallucination safety & Phase F model thinking/sampling ────

test('§8.3 & Phase F: silence returns empty/NO_SPEECH safely, thinkingLevel auto-maps minimal->low for 3.8/4, deprecated temperature omitted', async () => {
  // Pure unit checks for task-specific thinking & deprecated sampling parameters
  assert.equal(api.resolveSupportedThinkingLevel('gemini-3.5-flash-lite', 'minimal'), 'minimal');
  assert.equal(api.resolveSupportedThinkingLevel('gemini-3.6-flash', 'minimal'), 'minimal');
  assert.equal(api.resolveSupportedThinkingLevel('gemini-3.8-flash', 'minimal'), 'low');
  assert.equal(api.resolveSupportedThinkingLevel('gemini-4-hydrogen', 'minimal'), 'low');
  assert.equal(api.resolveSupportedThinkingLevel('gemini-3.5-transcribe', 'minimal'), undefined);

  const sqlite = await setupEnv();
  const sampleUri = 'file:///mock/cache/silent_test.m4a';
  fakeFsFiles.set(sampleUri, Buffer.from('SILENT_SAMPLE'));

  const seenBodies = [];
  api.setGeminiFetchOverrideForTest(async (url, init) => {
    const u = String(url);
    if (u.includes('/models?')) return makeModelsResp(['gemini-3.8-flash']);
    const parsed = JSON.parse(String(init?.body || '{}'));
    seenBodies.push(parsed);
    // Simulate silent clip -> empty spoken_text
    return makeGeminiResp({
      spoken_text: '',
      topic: 'other',
      translation_tw: ' ',
      pinyin: '',
      translation_vi: '',
    });
  });

  try {
    await assert.rejects(
      () => api.translateAudioTurnOneCall(sampleUri, 'partner', 'daily', { durationMs: 900, lang: 'en' }),
      (err) => err && err.code === 'NO_SPEECH_DETECTED'
    );
    // Verify gemini-3.8-flash received 'low' (never 'minimal' which 400s) and omitted deprecated temperature!
    assert.equal(seenBodies[0].generationConfig.thinkingConfig.thinkingLevel, 'low');
    assert.equal(seenBodies[0].generationConfig.temperature, undefined);
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
    await quota.flushAndClearQuotaTimerForTest();
    sqlite.close?.();
  }
});

// ─── 4. §8.4 Recorder, diagnostics sanitization & benchmark protocol math ─────

test('§8.4 & Phase D: recorder too-short/cancel safety, sanitized diagnostics report excludes secrets, benchmark CER/WER/P50/P90 exact', async () => {
  // 1. Recorder short / cancel behavior preserves B5 fixes
  const events = [];
  const ctrl = createRecorderController({
    requestPermissions: async () => ({ granted: true }),
    setAudioMode: async () => {},
    getRecorder: () => ({
      uri: 'file:///mock/cache/short.m4a',
      isRecording: true,
      prepareToRecordAsync: async () => {},
      record: () => {},
      stop: async () => {},
      getStatus: () => ({ isRecording: false, durationMillis: 200, metering: -60 }),
    }),
    getFileInfo: async () => ({ exists: true, size: 128 }),
    deleteTransientFile: async (u) => { events.push(`deleted:${u}`); return true; },
  }, { autoStopOnSilence: false });

  await ctrl.startRecording();
  const shortRes = await ctrl.stopRecording();
  assert.equal(shortRes.errorCode, 'REC_TOO_SHORT');
  assert.equal(shortRes.uri, null);
  assert.ok(events.includes('deleted:file:///mock/cache/short.m4a'));

  // 2. Sanitized diagnostics report
  diag.clearDiagnostics();
  diag.appendDiagnostic({
    timestamp: 1_765_000_000_000,
    logicalCallCount: 1,
    httpAttemptCount: 1,
    retryCount: 0,
    model: 'gemini-3.5-flash-lite',
    status: 200,
    latencyMs: 840,
    cacheHit: false,
    sttSource: 'gemini',
    task: 'audio_conversation_single_call',
    audioDurationMs: 1900,
    audioApproxBytes: 14200,
    stages: {
      audio_file_validation_ms: 2,
      audio_encoding_or_upload_preparation_ms: 14,
      model_capability_discovery_ms: 0,
      gemini_request_ms: 820,
      gemini_fallback_or_retry_ms: 0,
    },
    usageMetadata: { promptTokenCount: 200, candidatesTokenCount: 50, totalTokenCount: 250 },
  });
  const report = diag.formatDiagnosticsReport();
  assert.ok(report.includes('audio_conversation_single_call'));
  assert.ok(report.includes('gemini-3.5-flash-lite'));
  assert.ok(report.includes('audioMs=1900'));
  assert.ok(report.includes('tokens=250'));
  assert.equal(report.includes('AIza'), false);

  // 3. Benchmark CER / WER / percentile helpers & --dry-run CLI
  assert.equal(benchmark.computeCer('我要喝珍珠奶茶', '我要喝珍珠奶茶'), 0);
  assert.ok(benchmark.computeCer('我要喝珍珠奶茶', '我要喝珍珠咖啡') > 0.2);
  assert.equal(benchmark.computeTokenWer('please deploy the api', 'Please deploy the API!'), 0);
  assert.equal(benchmark.computePercentile([100, 300, 200, 400, 500], 50), 300);
  assert.equal(benchmark.computePercentile([100, 300, 200, 400, 500], 90), 500);

  const summary = benchmark.summarizeVariantMetrics([
    {
      id: 's1',
      variant: 'A_two_stage_baseline',
      pipeline: 'conversation',
      modelRequestCount: 2,
      endToEndLatencyMs: 1200,
      transcriptCer: 0,
      transcriptTokenWer: 0,
      simplifiedLeaked: false,
      schemaValid: true,
      highRiskTags: [],
      modelsUsed: ['gemini-3.5-flash-lite'],
    },
    {
      id: 's2',
      variant: 'A_two_stage_baseline',
      pipeline: 'conversation',
      modelRequestCount: 2,
      endToEndLatencyMs: 1800,
      transcriptCer: 0.1,
      transcriptTokenWer: 0,
      simplifiedLeaked: false,
      schemaValid: true,
      highRiskTags: [],
      modelsUsed: ['gemini-3.5-flash-lite'],
    },
  ]);
  assert.equal(summary.count, 2);
  assert.equal(summary.p50LatencyMs, 1200);
  assert.equal(summary.avgModelCalls, 2);

  assert.equal(guardrails.containsSimplifiedChinese('請把 API deploy 到測試伺服器'), false);
});
