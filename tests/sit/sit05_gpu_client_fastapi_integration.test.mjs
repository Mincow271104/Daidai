import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import test from 'node:test';
import {
  compileSitModules,
  loadCompiled,
  resetTestDatabase,
  mockState,
  projectRoot,
} from './helpers.mjs';

compileSitModules();

const GPU_TOKEN = 'SYNTHETIC_GPU_TEST_TOKEN';
const GEMINI_KEY = 'SYNTHETIC_GEMINI_TEST_KEY_1';

async function startLoopbackBridge() {
  const proc = spawn(
    process.env.PYTHON || 'python',
    [path.join(projectRoot, 'tests', 'sit', 'gpu_loopback_bridge.py')],
    {
      cwd: projectRoot,
      env: { ...process.env, DAIDAI_GPU_TOKEN: GPU_TOKEN },
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );

  const port = await new Promise((resolve, reject) => {
    let stderr = '';
    const timer = setTimeout(() => reject(new Error(`Bridge startup timeout: ${stderr}`)), 10000);
    proc.stdout.on('data', (chunk) => {
      const line = chunk.toString('utf8').trim();
      if (!line) return;
      try {
        const info = JSON.parse(line.split('\n')[0]);
        if (info?.port) {
          clearTimeout(timer);
          resolve(info.port);
        }
      } catch {
        // ignore partial line
      }
    });
    proc.stderr.on('data', (d) => {
      stderr += d.toString('utf8');
    });
    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Bridge exited prematurely with ${code}: ${stderr}`));
    });
  });

  return { proc, baseUrl: `http://127.0.0.1:${port}` };
}

test('SIT-05: Cloud-only audio cutover ignores active FastAPI loopback/legacy GPU settings, routes to Gemini Cloud & cleans up', async () => {
  await resetTestDatabase();
  const repo = loadCompiled('src/database/repository.js');
  const secureKeys = loadCompiled('src/services/secureKeys.js');
  const diag = loadCompiled('src/services/diagnostics.js');
  const lifecycle = loadCompiled('src/utils/recorderLifecycle.js');
  const api = loadCompiled('src/services/api.js');

  diag.clearDiagnostics();

  // Save synthetic Gemini key for Cloud routing verification
  await secureKeys.saveSecureGeminiKeys([GEMINI_KEY]);
  await api.ensureGeminiKeysInitialized();

  const { proc, baseUrl } = await startLoopbackBridge();
  const sampleAudioPath = path.join(mockState.tempFsRoot, 'cache', 'sit05_sample.m4a');
  fs.mkdirSync(path.dirname(sampleAudioPath), { recursive: true });
  fs.writeFileSync(sampleAudioPath, Buffer.from('FAKE_M4A_SIT05'));

  try {
    let geminiCalls = 0;
    let localServerHits = 0;
    mockState.fetchHandler = async (url) => {
      const u = String(url);
      if (u.startsWith(baseUrl) || u.includes('/health') || u.includes('/transcribe')) {
        localServerHits += 1;
        throw new Error(`Retired local GPU endpoint must NEVER be called: ${u}`);
      }
      if (u.includes('generativelanguage.googleapis.com')) {
        if (!u.includes(':generateContent') && u.includes('/models')) {
          return new Response(
            JSON.stringify({ models: [{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }] }),
            { status: 200 }
          );
        }
        geminiCalls += 1;
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify({ transcribed_text: '我用金融卡付款', language: 'zh' }) }] } }],
          }),
          { status: 200 }
        );
      }
      throw new Error(`Unexpected URL in SIT-05: ${u}`);
    };

    // 1. Legacy GPU URL + Bearer Token saved in storage must remain intact yet completely ignored
    await repo.setLocalGpuUrlSetting(baseUrl);
    await secureKeys.saveLocalGpuToken(GPU_TOKEN);
    assert.equal(await repo.getLocalGpuUrlSetting(), baseUrl);
    assert.equal(await secureKeys.getLocalGpuToken(), GPU_TOKEN);

    // 2. Cloud-only transcribeSpeech goes directly to Gemini Cloud with zero /health or /transcribe calls
    const res1 = await api.transcribeSpeech(`file://${sampleAudioPath}`, 'zh', 'it', 1200);
    assert.equal(res1.source, 'gemini');
    assert.equal(res1.text, '我用金融卡付款');
    assert.equal(localServerHits, 0, 'Must never probe or upload to local FastAPI server');
    assert.equal(geminiCalls, 1, 'Cloud STT executes 1 direct Gemini call');

    // 3. Cancellation / cleanup convergence & zero secret/legacy token leakage in diagnostics
    const lc = lifecycle.createRecorderLifecycleState();
    lifecycle.markRecordingStarted(lc);
    assert.equal(lifecycle.claimRecordingStop(lc, 'cancel'), true);
    assert.equal(lifecycle.claimRecordingStop(lc, 'unmount'), false, 'At-most-once stop convergence');

    await lifecycle.cleanupTransientAudioFile(`file://${sampleAudioPath}`);
    assert.equal(fs.existsSync(sampleAudioPath), false, 'Transient audio file must be deleted on cleanup');

    const diagSnap = JSON.stringify(diag.getDiagnostics());
    assert.equal(diagSnap.includes(GPU_TOKEN), false);
    assert.equal(diagSnap.includes(GEMINI_KEY), false);
    assert.equal(diagSnap.includes(baseUrl), false);
    assert.equal(diagSnap.includes('local-whisper'), false);
    assert.ok(diagSnap.includes('"sttSource":"gemini"'));
  } finally {
    proc.kill();
    await quotaCleanupSafe();
  }

  async function quotaCleanupSafe() {
    const qt = loadCompiled('src/services/quotaTracker.js');
    if (typeof qt.flushAndClearQuotaTimerForTest === 'function') {
      await qt.flushAndClearQuotaTimerForTest();
    }
  }
});
