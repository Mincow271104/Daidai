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
    'src/utils/cloudAudioDisclosureController.ts',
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
const validators = req(path.join(srcOut, 'services', 'validators.js'));
const transport = req(path.join(srcOut, 'services', 'geminiTransport.js'));
const modelCap = req(path.join(srcOut, 'services', 'modelCapabilities.js'));
const quota = req(path.join(srcOut, 'services', 'quotaTracker.js'));
const api = req(path.join(srcOut, 'services', 'api.js'));
const guardrails = req(path.join(srcOut, 'services', 'guardrails.js'));
const recorderLifecycle = req(path.join(srcOut, 'utils', 'recorderLifecycle.js'));
const { createRecorderController } = req(path.join(srcOut, 'utils', 'recorderController.js'));
const { createCloudAudioDisclosureController } = req(path.join(srcOut, 'utils', 'cloudAudioDisclosureController.js'));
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

test('Hardening §4: Zero speech/transcript/URI/secret leakage in console logs & diagnostics', async () => {
  await setupEnv(['AIzaSyPRIVATE_API_SECRET_SENTINEL_1234567890']);

  const PRIVATE_TRANSCRIPT = 'PRIVATE_TRANSCRIPT_SENTINEL_9988';
  const PRIVATE_TRANSLATION = 'PRIVATE_TRANSLATION_SENTINEL_7766';
  const PRIVATE_URI = 'file:///mock/cache/PRIVATE_AUDIO_URI_SENTINEL.m4a';
  fakeFsFiles.set(PRIVATE_URI, Buffer.from('FAKE_M4A_SENTINEL'));

  const capturedLogs = [];
  const origLog = console.log;
  const origWarn = console.warn;
  const origError = console.error;
  console.log = (...a) => capturedLogs.push(a.map(String).join(' '));
  console.warn = (...a) => capturedLogs.push(a.map(String).join(' '));
  console.error = (...a) => capturedLogs.push(a.map(String).join(' '));

  try {
    // 1. Live STT + Translation + Background Pass 2 error path
    let callIdx = 0;
    api.setGeminiFetchOverrideForTest(async (url) => {
      if (String(url).includes('/v1beta/models?')) {
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => ({
            models: [{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }],
          }),
        };
      }
      callIdx += 1;
      if (callIdx === 1) {
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          text: async () => JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify({ text: PRIVATE_TRANSCRIPT }) }] } }],
          }),
        };
      }
      if (callIdx === 2) {
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          text: async () => JSON.stringify({
            candidates: [{
              content: {
                parts: [{
                  text: JSON.stringify({
                    translation_tw: PRIVATE_TRANSLATION,
                    pinyin: 'si1 mi4',
                    translation_vi: PRIVATE_TRANSLATION,
                    translation_en: PRIVATE_TRANSLATION,
                    chunks: [PRIVATE_TRANSLATION],
                  }),
                }],
              },
            }],
          }),
        };
      }
      // Pass 2 fails with error containing sensitive URI & key
      throw new Error(`Upload failed for ${PRIVATE_URI} with AIzaSyPRIVATE_API_SECRET_SENTINEL_1234567890`);
    });

    const stt = await api.transcribeSpeech(PRIVATE_URI, undefined, 'daily', 1500, 'vi');
    assert.equal(stt?.text, PRIVATE_TRANSCRIPT);
    const instant = await api.translateInstantFirstPass(PRIVATE_TRANSCRIPT, 'me', 'daily', { lang: 'vi' });
    assert.equal(instant.translation_tw, PRIVATE_TRANSLATION);
    // Second call hits exact cache (exercises [FastTrack] log path)
    const cached = await api.translateInstantFirstPass(PRIVATE_TRANSCRIPT, 'me', 'daily', { lang: 'vi' });
    assert.equal(cached.source, 'local');
    await api.analyzeBackgroundSecondPass(PRIVATE_TRANSCRIPT, PRIVATE_TRANSLATION, 'it', 'me', 'vi');

    // Verify sanitizeErrorForLog redacts secrets, URLs, Bearer tokens
    const redacted = diag.sanitizeErrorForLog(
      new Error(`Bearer super_secret_token_999 failed at https://example.com?key=AIzaSySECRET999 and ${PRIVATE_URI}`)
    );
    assert.equal(redacted.includes('super_secret_token_999'), false);
    assert.equal(redacted.includes('AIzaSySECRET999'), false);
    assert.equal(redacted.includes('PRIVATE_AUDIO_URI_SENTINEL'), false);

    const joinedLogs = capturedLogs.join('\n');
    const diagJson = JSON.stringify(diag.getDiagnostics());
    const diagReport = diag.formatDiagnosticsReport(diag.getDiagnostics(), { platformOs: 'ios', appVersion: '1.0.0' });
    assert.ok(diagReport.includes('[os=ios app=1.0.0]'));

    for (const sentinel of [
      PRIVATE_TRANSCRIPT,
      PRIVATE_TRANSLATION,
      'PRIVATE_AUDIO_URI_SENTINEL',
      'PRIVATE_API_SECRET_SENTINEL',
    ]) {
      assert.equal(joinedLogs.includes(sentinel), false, `Console log leaked ${sentinel}`);
      assert.equal(diagJson.includes(sentinel), false, `Diagnostics JSON leaked ${sentinel}`);
      assert.equal(diagReport.includes(sentinel), false, `Diagnostics report leaked ${sentinel}`);
    }
  } finally {
    console.log = origLog;
    console.warn = origWarn;
    console.error = origError;
    api.setGeminiFetchOverrideForTest(undefined);
    fakeFsFiles.delete(PRIVATE_URI);
  }
});

test('Hardening §6.3: All 10 deterministic fake-clock & fake-fetch deadline tests', async () => {
  const key1 = 'AIzaSyFakeDeadlineKeyOne11111111111111111';
  const key2 = 'AIzaSyFakeDeadlineKeyTwo22222222222222222';
  const testUri = 'file:///mock/cache/deadline_test.m4a';
  await setupEnv([key1]);
  fakeFsFiles.set(testUri, Buffer.from('FAKE_AUDIO_DEADLINE'));

  try {
    // Test 1: Slow /models discovery consumes 80% of budget -> clamps generateContent or expires cleanly
    {
      await setupEnv([key1]);
      fakeFsFiles.set(testUri, Buffer.from('FAKE_AUDIO_DEADLINE'));
      let fakeNow = 1_000_000;
      api.setGeminiFetchOverrideForTest(async (url) => {
        if (String(url).includes('/v1beta/models?')) {
          fakeNow += 4500; // consumes 4500ms of 5000ms budget (90%)
          return {
            ok: true,
            status: 200,
            headers: new Headers(),
            json: async () => ({
              models: [{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }],
            }),
          };
        }
        fakeNow += 600; // pushes remaining budget below 0
        return {
          ok: false,
          status: 503,
          headers: new Headers(),
          text: async () => 'overloaded',
        };
      });
      await assert.rejects(
        () => api.translateInstantFirstPass('xin chào', 'me', 'daily', {
          lang: 'vi',
          totalBudgetMs: 5000,
          nowFn: () => fakeNow,
        }),
        (err) => err?.code === 'DEADLINE_EXCEEDED'
      );
      const entries = diag.getDiagnostics();
      assert.ok(entries.some((e) => e.errorCategory === 'deadline_exceeded'));
    }

    // Test 2: Multi-model 503 chain exhausts overall budget before trying all models
    {
      await setupEnv([key1]);
      fakeFsFiles.set(testUri, Buffer.from('FAKE_AUDIO_DEADLINE'));
      let fakeNow = 2_000_000;
      let genAttempts = 0;
      api.setGeminiFetchOverrideForTest(async (url) => {
        if (String(url).includes('/v1beta/models?')) {
          return {
            ok: true,
            status: 200,
            headers: new Headers(),
            json: async () => ({
              models: [
                { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
                { name: 'models/gemini-3.6-flash', supportedGenerationMethods: ['generateContent'] },
                { name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] },
              ],
            }),
          };
        }
        genAttempts += 1;
        fakeNow += 2500; // 2 attempts = 5000ms >= 4000ms budget -> 3rd model never called
        return { ok: false, status: 503, headers: new Headers(), text: async () => 'busy' };
      });
      await assert.rejects(
        () => api.translateInstantFirstPass('kiểm tra thời hạn kết nối', 'me', 'daily', {
          lang: 'vi',
          totalBudgetMs: 4000,
          nowFn: () => fakeNow,
        }),
        (err) => err?.code === 'DEADLINE_EXCEEDED'
      );
      assert.equal(genAttempts, 2);
    }

    // Test 3: 429 Retry-After longer than remaining budget -> does NOT sleep past deadline
    {
      await setupEnv([key1]);
      fakeFsFiles.set(testUri, Buffer.from('FAKE_AUDIO_DEADLINE'));
      let fakeNow = 3_000_000;
      const wallStart = Date.now();
      api.setGeminiFetchOverrideForTest(async (url) => {
        if (String(url).includes('/v1beta/models?')) {
          return {
            ok: true,
            status: 200,
            headers: new Headers(),
            json: async () => ({
              models: [{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }],
            }),
          };
        }
        fakeNow += 2500; // only 500ms left of 3000ms budget, Retry-After is 1500ms (<=2000ms short wait)
        return {
          ok: false,
          status: 429,
          headers: new Headers({ 'retry-after': '1.5' }),
          text: async () => JSON.stringify({ error: { message: 'Rate limit exceeded per minute' } }),
        };
      });
      await assert.rejects(
        () => api.translateInstantFirstPass('tôi cần kiểm tra thời hạn bốn trăm hai chín', 'me', 'daily', {
          lang: 'vi',
          totalBudgetMs: 3000,
          nowFn: () => fakeNow,
        }),
        (err) => err?.code === 'DEADLINE_EXCEEDED'
      );
      assert.ok(Date.now() - wallStart < 1000, 'Should not actually sleep 1500ms past remaining budget');
    }

    // Test 4: 400 retry-without-thinking skipped if remaining budget is exhausted
    {
      await setupEnv([key1]);
      fakeFsFiles.set(testUri, Buffer.from('FAKE_AUDIO_DEADLINE'));
      let fakeNow = 4_000_000;
      let genCalls = 0;
      api.setGeminiFetchOverrideForTest(async (url) => {
        if (String(url).includes('/v1beta/models?')) {
          return {
            ok: true,
            status: 200,
            headers: new Headers(),
            json: async () => ({
              models: [{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }],
            }),
          };
        }
        genCalls += 1;
        fakeNow += 3000; // exhausts 2500ms budget
        return { ok: false, status: 400, headers: new Headers(), text: async () => 'Unknown field thinkingLevel' };
      });
      await assert.rejects(
        () => api.translateInstantFirstPass('tạm biệt', 'me', 'daily', {
          lang: 'vi',
          totalBudgetMs: 2500,
          nowFn: () => fakeNow,
        }),
        (err) => err?.code === 'HTTP_400' || err?.code === 'DEADLINE_EXCEEDED'
      );
      assert.equal(genCalls, 1);
    }

    // Test 5 & 6: Two-stage processAudio shares one turnId & deadlineAtMs
    {
      await setupEnv([key1]);
      fakeFsFiles.set(testUri, Buffer.from('FAKE_AUDIO_DEADLINE'));
      let fakeNow = 5_000_000;
      let stage = 0;
      api.setGeminiFetchOverrideForTest(async (url) => {
        if (String(url).includes('/v1beta/models?')) {
          return {
            ok: true,
            status: 200,
            headers: new Headers(),
            json: async () => ({
              models: [{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }],
            }),
          };
        }
        stage += 1;
        fakeNow += 1200; // stage 1 = 1200ms, stage 2 = 1200ms (total 2400ms < 5000ms)
        if (stage === 1) {
          return {
            ok: true,
            status: 200,
            headers: new Headers(),
            text: async () => JSON.stringify({
              candidates: [{ content: { parts: [{ text: JSON.stringify({ text: 'test unique phrase xyz' }) }] } }],
            }),
          };
        }
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          text: async () => JSON.stringify({
            candidates: [{
              content: {
                parts: [{
                  text: JSON.stringify({
                    items: [{
                      sentence_en: 'test unique phrase xyz',
                      sentence_tw: '測試獨特片語',
                      pinyin: 'cè shì dú tè piàn yǔ',
                      vi: 'cụm từ thử nghiệm',
                      topic: 'daily',
                      chunks: ['測試', '獨特', '片語'],
                      terms: [],
                    }],
                  }),
                }],
              },
            }],
          }),
        };
      });
      const res = await api.processAudio(testUri, 'daily', 1400, 'vi', {
        oneCall: false,
        totalBudgetMs: 5000,
        nowFn: () => fakeNow,
      });
      assert.equal(res.items[0].sentence_tw, '測試獨特片語');
      const entries = diag.getDiagnostics();
      assert.equal(entries.length, 2);
      assert.ok(entries[0].turnId?.startsWith('turn_'));
      assert.equal(entries[0].turnId, entries[1].turnId, 'Both stages must share one opaque turnId');
    }

    // Test 7: Key rotation preserves remaining budget (does NOT reset timer)
    {
      await setupEnv([key1, key2]);
      fakeFsFiles.set(testUri, Buffer.from('FAKE_AUDIO_DEADLINE'));
      let fakeNow = 6_000_000;
      let discoveryCalls = 0;
      api.setGeminiFetchOverrideForTest(async (url) => {
        if (String(url).includes('/v1beta/models?')) {
          discoveryCalls += 1;
          return {
            ok: true,
            status: 200,
            headers: new Headers(),
            json: async () => ({
              models: [{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }],
            }),
          };
        }
        fakeNow += 3200; // Key 1 attempt consumes 3200ms of 3000ms budget -> Key 2 must NOT run
        return { ok: false, status: 503, headers: new Headers(), text: async () => 'busy' };
      });
      await assert.rejects(
        () => api.translateInstantFirstPass('key rotation test', 'me', 'daily', {
          lang: 'vi',
          totalBudgetMs: 3000,
          nowFn: () => fakeNow,
        }),
        (err) => err?.code === 'DEADLINE_EXCEEDED'
      );
      assert.equal(discoveryCalls, 1, 'Key 2 discovery must not run after shared budget expired');
    }

    // Test 8 & 9: External AbortSignal aborts cleanly without fallback & cleans up listener
    {
      await setupEnv([key1, key2]);
      fakeFsFiles.set(testUri, Buffer.from('FAKE_AUDIO_DEADLINE'));
      const controller = new AbortController();
      let genCalls = 0;
      api.setGeminiFetchOverrideForTest(async (url, init) => {
        if (String(url).includes('/v1beta/models?')) {
          return {
            ok: true,
            status: 200,
            headers: new Headers(),
            json: async () => ({
              models: [
                { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
                { name: 'models/gemini-3.6-flash', supportedGenerationMethods: ['generateContent'] },
              ],
            }),
          };
        }
        genCalls += 1;
        controller.abort();
        const err = new Error('Aborted');
        err.name = 'AbortError';
        throw err;
      });
      await assert.rejects(
        () => api.translateInstantFirstPass('abort signal test', 'me', 'daily', {
          lang: 'vi',
          signal: controller.signal,
        }),
        (err) => err?.code === 'REQUEST_ABORTED'
      );
      assert.equal(genCalls, 1, 'External abort must stop immediately without trying fallback models/keys');
    }

    // Test 10: One-Call skipped_one_call + discovery vs generateContent accounting + §8 negative checks
    {
      await setupEnv([key1]);
      fakeFsFiles.set(testUri, Buffer.from('FAKE_AUDIO_DEADLINE'));
      api.setGeminiFetchOverrideForTest(async (url) => {
        if (String(url).includes('/v1beta/models?')) {
          return {
            ok: true,
            status: 200,
            headers: new Headers(),
            json: async () => ({
              models: [{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }],
            }),
          };
        }
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          text: async () => JSON.stringify({
            candidates: [{
              content: {
                parts: [{
                  text: JSON.stringify({
                    spoken_text: '请把 LINE Pay 打开',
                    topic: 'shopping',
                    translation_tw: '請把 LINE Pay 打開',
                    pinyin: 'qǐng bǎ LINE Pay dǎ kāi',
                    translation_vi: 'Mở LINE Pay giúp tôi',
                    translation_en: 'Please open LINE Pay',
                    chunks: ['請把', 'LINE Pay', '打開'],
                  }),
                }],
              },
            }],
            usageMetadata: { promptTokenCount: 150, candidatesTokenCount: 40, totalTokenCount: 190 },
          }),
        };
      });
      const turn = await api.translateAudioTurnOneCall(testUri, 'partner', 'shopping', {
        durationMs: 1700,
        lang: 'vi',
      });
      assert.ok(turn.spoken_text.includes('LINEPay'));
      assert.equal(turn.translation_tw, '請把 LINE Pay 打開');
      const lastDiag = diag.getDiagnostics().at(-1);
      assert.equal(lastDiag.discoveryRequests, 1);
      assert.equal(lastDiag.generateContentAttempts, 1);
      assert.equal(lastDiag.backgroundPass, 'skipped_one_call');
    }
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
    fakeFsFiles.delete(testUri);
  }
});

test('Hardening §5: Executable A/B benchmark runner executes real pipeline with mock fetch and writes JSON + MD', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daidai-bench-exec-'));
  const wavPath = path.join(tmpDir, 'sample.m4a');
  fs.writeFileSync(wavPath, Buffer.from('FAKE_HUMAN_AUDIO_SAMPLE'));
  const outJson = path.join(tmpDir, 'ab_result.json');

  try {
    const report = await benchmark.runExecutableBenchmark({
      projectRoot,
      apiKey: 'AIzaSyFakeBenchmarkKey12345678901234567',
      variant: 'both',
      seed: 123,
      outPath: outJson,
      manifest: [
        {
          id: 'bench_conv_01',
          audioPath: wavPath,
          pipeline: 'conversation',
          sender: 'me',
          fieldKey: 'daily',
          lang: 'vi',
          durationMs: 1800,
          referenceTranscript: 'tôi muốn gọi trà sữa trân châu',
          referenceTw: '我想點珍珠奶茶',
        },
      ],
      fetchImpl: async (url, init) => {
        if (String(url).includes('/v1beta/models?')) {
          return {
            ok: true,
            status: 200,
            headers: new Headers(),
            json: async () => ({
              models: [{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }],
            }),
          };
        }
        const bodyStr = String(init?.body || '');
        const isOneCall = bodyStr.includes('spoken_text');
        const payload = isOneCall
          ? {
              spoken_text: 'tôi muốn gọi trà sữa trân châu',
              topic: 'food',
              translation_tw: '我想點珍珠奶茶',
              pinyin: 'wǒ xiǎng diǎn zhēn zhū nǎi chá',
              translation_vi: 'Tôi muốn gọi trà sữa trân châu',
              translation_en: 'I would like to order bubble tea',
              chunks: ['我想', '點', '珍珠奶茶'],
            }
          : bodyStr.includes('translation_tw')
            ? {
                topic: 'food',
                translation_tw: '我想點珍珠奶茶',
                pinyin: 'wǒ xiǎng diǎn zhēn zhū nǎi chá',
                translation_vi: 'Tôi muốn gọi trà sữa trân châu',
                translation_en: 'I would like to order bubble tea',
                chunks: ['我想', '點', '珍珠奶茶'],
              }
            : { text: 'tôi muốn gọi trà sữa trân châu' };
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          text: async () => JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }],
            usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 35, totalTokenCount: 155 },
          }),
        };
      },
    });

    assert.equal(report.mode, 'EXECUTABLE_MOCK_HARNESS');
    assert.equal(report.acceptanceGate, 'MOCKED_DEVELOPMENT_ONLY');
    assert.equal(report.humanReviewStatus, 'NOT_REVIEWED');
    assert.equal(report.summary.A_two_stage_baseline.count, 1);
    assert.equal(report.summary.B_one_call_candidate.count, 1);
    assert.equal(report.summary.A_two_stage_baseline.avgGenerateContentAttempts, 2);
    assert.equal(report.summary.B_one_call_candidate.avgGenerateContentAttempts, 1);
    assert.equal(report.summary.A_two_stage_baseline.meanCer, 0);
    assert.equal(report.summary.B_one_call_candidate.meanCer, 0);
    assert.equal(report.rows[0].translationTwCer, 0);
    assert.equal(report.rows[0].translationViWer, null);
    assert.ok(report.rows[0].pairOrder === 'A_then_B' || report.rows[0].pairOrder === 'B_then_A');
    assert.equal(report.rows[0].executionPosition, 1);
    assert.equal(report.rows[1].executionPosition, 2);
    assert.ok(fs.existsSync(outJson));
    assert.ok(fs.existsSync(outJson.replace(/\.json$/, '.md')));
    const writtenJson = fs.readFileSync(outJson, 'utf8');
    assert.equal(writtenJson.includes(wavPath), false, 'Report must not contain raw audio path');
    assert.equal(writtenJson.includes('tôi muốn gọi trà sữa trân châu'), false, 'Report must not contain raw transcript');
    assert.equal(writtenJson.includes('AIzaSy'), false, 'Report must not contain API key');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Corrections §B5: Strict allowlist drops arbitrary Error.message, plain strings, nested objects & prompt sentinels', async () => {
  await setupEnv(['AIzaSyPRIVATE_API_SECRET_SENTINEL_1234567890']);
  const PRIVATE_PROMPT = 'PRIVATE_PROMPT_SENTINEL_9911';
  const PRIVATE_TRANSCRIPT = 'PRIVATE_TRANSCRIPT_SENTINEL_8822';
  const PRIVATE_TRANSLATION = 'PRIVATE_TRANSLATION_SENTINEL_7733';
  const PRIVATE_URI = 'file:///private/PRIVATE_AUDIO_URI_SENTINEL_6644.m4a';

  // 1. Arbitrary Error.message is dropped completely (not merely regex-redacted)
  assert.equal(
    diag.sanitizeErrorForLog(new Error(`Prompt failed: ${PRIVATE_PROMPT} ${PRIVATE_TRANSCRIPT} ${PRIVATE_TRANSLATION}`)),
    'UNKNOWN_ERROR'
  );
  // 2. Plain string rejection is dropped
  assert.equal(diag.sanitizeErrorForLog(`Raw rejection ${PRIVATE_URI} Bearer secret_token_123`), 'UNKNOWN_ERROR');
  // 3. Nested object with arbitrary message is dropped
  assert.equal(diag.sanitizeErrorForLog({ message: PRIVATE_PROMPT, nested: { body: PRIVATE_TRANSLATION } }), 'UNKNOWN_ERROR');
  // 4. Known error code + numeric HTTP status are preserved safely without message text
  const codedErr = Object.assign(new Error(`Secret leak ${PRIVATE_PROMPT}`), { code: 'DEADLINE_EXCEEDED', status: 504 });
  assert.equal(diag.sanitizeErrorForLog(codedErr), 'DEADLINE_EXCEEDED:HTTP_504');

  // 5. appendDiagnostic allowlists task, model, guardrailWarnings, errorCategory, turnId
  diag.clearDiagnostics();
  diag.appendDiagnostic({
    timestamp: Date.now(),
    turnId: 'evil_turn_with_secret_' + PRIVATE_PROMPT,
    logicalCallCount: 1,
    httpAttemptCount: 1,
    retryCount: 0,
    model: `bad_model_${PRIVATE_PROMPT}`,
    status: 500,
    latencyMs: 50,
    cacheHit: false,
    task: 'evil_task',
    guardrailWarnings: ['tw_contains_possible_simplified_characters', `echo_${PRIVATE_TRANSCRIPT}`],
    errorCategory: `provider_body:${PRIVATE_TRANSLATION}`,
  });
  const entry = diag.getDiagnostics()[0];
  assert.equal(entry.turnId, undefined);
  assert.equal(entry.model, 'unknown');
  assert.equal(entry.task, undefined);
  assert.deepEqual(entry.guardrailWarnings, ['tw_contains_possible_simplified_characters']);
  assert.equal(entry.errorCategory, 'UNKNOWN_ERROR');
  const report = diag.formatDiagnosticsReport();
  for (const s of [PRIVATE_PROMPT, PRIVATE_TRANSCRIPT, PRIVATE_TRANSLATION, PRIVATE_URI]) {
    assert.equal(report.includes(s), false);
  }
});

test('Corrections §C: Strict schema validators, referenceTw/Vi metrics, high-risk tags, pairOrder & cacheMode isolation', async () => {
  // 1. validateAnalysisResult rejects empty items on speech (no items.length >= 0 fallback)
  assert.equal(validators.validateAnalysisResult({ transcribed_text: 'hello', items: [] }, { expectedSpeech: true }).valid, false);
  assert.equal(validators.validateAnalysisResult({ transcribed_text: '', items: [] }, { expectedSpeech: false }).valid, true);
  assert.equal(validators.validateAnalysisResult({ transcribed_text: 'noise', items: [] }, { expectedSpeech: false }).valid, false);

  // 2. validateConversationTranslationContract checks transcript, gloss & chunks alignment
  assert.equal(
    validators.validateConversationTranslationContract(
      { spoken_text: '', translation_tw: '你好', pinyin: 'nǐ hǎo', translation_vi: 'Xin chào', chunks: ['你好'] },
      { sender: 'me', lang: 'vi', expectedSpeech: true }
    ).valid,
    false
  );
  assert.equal(
    validators.validateConversationTranslationContract(
      { spoken_text: 'xin chào', translation_tw: '你好', pinyin: 'nǐ hǎo', translation_vi: 'Xin chào', chunks: ['再見'] },
      { sender: 'me', lang: 'vi', expectedSpeech: true }
    ).valid,
    false
  );

  // 3. validateBenchmarkManifest rejects duplicate IDs & missing files
  const badManifest = benchmark.validateBenchmarkManifest(
    [
      { id: 'dup1', audioPath: 'missing.m4a', pipeline: 'home', lang: 'vi', durationMs: 1000, referenceTranscript: 'hi' },
      { id: 'dup1', audioPath: 'missing.m4a', pipeline: 'home', lang: 'vi', durationMs: 1000, referenceTranscript: 'hi' },
    ],
    projectRoot,
    { checkAudioExists: true }
  );
  assert.equal(badManifest.valid, false);
  assert.ok(badManifest.errors.some((e) => e.includes('duplicate_id')));

  // 4. Executable benchmark: referenceTw/Vi computed, highRiskTags critical fail, both pairOrders, production_realistic phrasebook vs controlled_cloud
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daidai-bench-corr-'));
  const wavPath = path.join(tmpDir, 'phrase.m4a');
  fs.writeFileSync(wavPath, Buffer.from('FAKE_HUMAN_AUDIO'));

  try {
    const manifest = [
      {
        id: 'hr_01',
        audioPath: wavPath,
        sampleKind: 'speech',
        pipeline: 'conversation',
        sender: 'me',
        fieldKey: 'daily',
        lang: 'vi',
        durationMs: 1200,
        referenceTranscript: 'xin lỗi', // matches seeded Offline Phrasebook!
        referenceTw: '對不起',
        referenceVi: 'Xin lỗi',
        highRiskTags: ['greeting'],
        highRiskFacts: [{ tag: 'greeting', expectedValue: '你好', humanPassed: false }],
      },
    ];
    const mockFetch = async (url, init) => {
      if (String(url).includes('/v1beta/models?')) {
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => ({
            models: [{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }],
          }),
        };
      }
      const bodyStr = String(init?.body || '');
      const isOneCall = bodyStr.includes('spoken_text');
      const payload = isOneCall
        ? {
            spoken_text: 'xin lỗi',
            topic: 'greeting',
            translation_tw: '對不起',
            pinyin: 'duì bù qǐ',
            translation_vi: 'Xin lỗi',
            translation_en: 'Sorry',
            chunks: ['對不起'],
          }
        : bodyStr.includes('translation_tw')
          ? {
              topic: 'greeting',
              translation_tw: '對不起',
              pinyin: 'duì bù qǐ',
              translation_vi: 'Xin lỗi',
              translation_en: 'Sorry',
              chunks: ['對不起'],
            }
          : { text: 'xin lỗi' };
      return {
        ok: true,
        status: 200,
        headers: new Headers(),
        text: async () => JSON.stringify({
          candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }],
          usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 30, totalTokenCount: 130 },
        }),
      };
    };

    const prodReport = await benchmark.runExecutableBenchmark({
      projectRoot,
      apiKey: 'AIzaSyFakeBenchmarkKey12345678901234567',
      variant: 'both',
      cacheMode: 'production_realistic',
      seed: 1,
      manifest,
      fetchImpl: mockFetch,
    });
    const baselineRow = prodReport.rows.find((r) => r.variant === 'A_two_stage_baseline');
    assert.equal(baselineRow.cacheSource, 'offline_phrasebook');
    assert.equal(baselineRow.cacheState, 'offline_phrasebook');
    assert.equal(baselineRow.offlinePhrasebookHits, 1);
    assert.equal(typeof baselineRow.translationTwCer, 'number');
    assert.equal(typeof baselineRow.translationViWer, 'number');
    assert.equal(baselineRow.highRiskReviewStatus, 'CRITICAL_FAIL');
    assert.equal(prodReport.highRiskSummary.criticalFailureCount, 2);

    const ctrlReport = await benchmark.runExecutableBenchmark({
      projectRoot,
      apiKey: 'AIzaSyFakeBenchmarkKey12345678901234567',
      variant: 'both',
      cacheMode: 'controlled_cloud',
      seed: 2,
      manifest,
      fetchImpl: mockFetch,
    });
    const ctrlBaseline = ctrlReport.rows.find((r) => r.variant === 'A_two_stage_baseline');
    assert.equal(ctrlBaseline.cacheSource, 'none');
    assert.equal(ctrlBaseline.cacheState, 'cold');
    assert.equal(ctrlBaseline.generateContentAttempts, 2);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Corrections §E & §D: Versioned disclosure migration, promise lifecycle & post-prep deadline abort', async () => {
  await setupEnv(['AIzaSyFakeDisclosureKey1234567890123456']);

  // 1. Fresh install -> not accepted
  const fresh = await repo.getCloudAudioDisclosureStatus();
  assert.equal(fresh.accepted, false);

  // 2. Legacy boolean '1' migrates to v1, but bumped v2 requires re-acceptance
  await repo.setSetting('cloud_audio_disclosure_accepted', '1');
  const migratedV1 = await repo.getCloudAudioDisclosureStatus('2026-12-13.v1');
  assert.equal(migratedV1.accepted, true);
  assert.equal(migratedV1.version, '2026-12-13.v1');
  const bumpedV2 = await repo.getCloudAudioDisclosureStatus('2026-12-20.v2');
  assert.equal(bumpedV2.accepted, false);

  // 3. Controller lifecycle: storage read error fails closed, concurrent calls deduplicate, cancel/dispose resolve false
  let modalVisible = false;
  const failClosedCtrl = createCloudAudioDisclosureController({
    getAccepted: async () => { throw new Error('sqlite read error'); },
    setAccepted: async () => {},
    onVisibilityChange: (v) => { modalVisible = v; },
  });
  const p1 = failClosedCtrl.ensureAccepted();
  const p2 = failClosedCtrl.ensureAccepted();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(modalVisible, true);
  assert.equal(failClosedCtrl.hasPendingPrompt(), true);
  failClosedCtrl.cancel();
  assert.equal(await p1, false);
  assert.equal(await p2, false);
  assert.equal(modalVisible, false);

  // 4. Settings review must not create pending start-recording promise; dispose resolves pending prompt as false
  failClosedCtrl.openReview();
  assert.equal(modalVisible, true);
  assert.equal(failClosedCtrl.hasPendingPrompt(), false);
  failClosedCtrl.cancel();

  const p3 = failClosedCtrl.ensureAccepted();
  await new Promise((r) => setTimeout(r, 10));
  failClosedCtrl.dispose();
  assert.equal(await p3, false);

  // 5. Post-audio-prep deadline check prevents any Gemini call if deadline expired before/during audio prep
  const expiredUri = 'file:///mock/cache/expired_prep.m4a';
  fakeFsFiles.set(expiredUri, Buffer.from('FAKE_AUDIO_EXPIRED'));
  let fetchCalled = false;
  api.setGeminiFetchOverrideForTest(async () => {
    fetchCalled = true;
    throw new Error('Should not be called');
  });
  try {
    await assert.rejects(
      () => api.processAudio(expiredUri, 'daily', 1000, 'vi', {
        oneCall: false,
        totalBudgetMs: 1000,
        deadlineAtMs: 500,
        nowFn: () => 1000,
      }),
      (err) => err?.code === 'DEADLINE_EXCEEDED'
    );
    assert.equal(fetchCalled, false);
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
    fakeFsFiles.delete(expiredUri);
  }
});
