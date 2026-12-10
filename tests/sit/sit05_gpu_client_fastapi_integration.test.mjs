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

test('SIT-05: TypeScript GPU client <-> real FastAPI auth/transcribe loopback, fallback & cleanup', async () => {
  await resetTestDatabase();
  const repo = loadCompiled('src/database/repository.js');
  const secureKeys = loadCompiled('src/services/secureKeys.js');
  const gpuDiscovery = loadCompiled('src/services/gpuDiscovery.js');
  const diag = loadCompiled('src/services/diagnostics.js');
  const lifecycle = loadCompiled('src/utils/recorderLifecycle.js');
  const api = loadCompiled('src/services/api.js');

  diag.clearDiagnostics();
  gpuDiscovery.invalidateGpuDiscoveryCache();

  // Save synthetic Gemini key for fallback testing
  await secureKeys.saveSecureGeminiKeys([GEMINI_KEY]);
  await api.ensureGeminiKeysInitialized();

  // Use native fetch for real loopback TCP traffic, mocking only Gemini Cloud fallback URL
  const http = await import('node:http');

  async function loopbackFetch(url, init = {}) {
    const u = new URL(String(url));
    let bodyBuf = undefined;
    const headers = { ...(init.headers || {}) };
    if (init.body instanceof FormData) {
      const tmpRes = new Response(init.body);
      headers['content-type'] = tmpRes.headers.get('content-type');
      bodyBuf = Buffer.from(await tmpRes.arrayBuffer());
      headers['content-length'] = String(bodyBuf.length);
    } else if (typeof init.body === 'string') {
      bodyBuf = Buffer.from(init.body, 'utf8');
    }

    return new Promise((resolve, reject) => {
      const req = http.request(
        {
          hostname: u.hostname,
          port: u.port,
          path: u.pathname + u.search,
          method: init.method || 'GET',
          headers,
        },
        (res) => {
          const chunks = [];
          res.on('data', (c) => chunks.push(c));
          res.on('end', () => {
            resolve(new Response(Buffer.concat(chunks), { status: res.statusCode }));
          });
        }
      );
      req.on('error', reject);
      if (init.signal) {
        init.signal.addEventListener('abort', () => req.destroy(new Error('Aborted')));
      }
      if (bodyBuf) req.write(bodyBuf);
      req.end();
    });
  }

  const { proc, baseUrl } = await startLoopbackBridge();
  const sampleAudioPath = path.join(mockState.tempFsRoot, 'cache', 'sit05_sample.m4a');
  fs.mkdirSync(path.dirname(sampleAudioPath), { recursive: true });
  fs.writeFileSync(sampleAudioPath, Buffer.from('FAKE_M4A_SIT05'));

  try {
    let geminiCalls = 0;
    mockState.fetchHandler = async (url, init) => {
      const u = String(url);
      if (u.startsWith(baseUrl)) {
        return loopbackFetch(u, init);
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

    // 1. Missing/invalid Bearer token rejected 401 -> probeLocalGpuCandidates returns unauthorized + triggers negative cache
    await repo.setLocalGpuUrlSetting(baseUrl);
    api.setLocalGpuUrlCache(baseUrl);
    await secureKeys.saveLocalGpuToken('WRONG_TOKEN');

    const unauthState = await gpuDiscovery.checkLocalGpuConnection(baseUrl, 'WRONG_TOKEN', loopbackFetch);
    assert.equal(unauthState, 'unauthorized');

    const unauthProbe = await gpuDiscovery.probeLocalGpuCandidates([baseUrl], 'WRONG_TOKEN');
    assert.equal(unauthProbe.reachableUrl, null);
    assert.equal(unauthProbe.unauthorized, true);

    // Negative cache active immediately for WRONG_TOKEN
    const cachedProbe = await gpuDiscovery.probeLocalGpuCandidates([baseUrl], 'WRONG_TOKEN');
    assert.equal(cachedProbe.fromNegativeCache, true);

    // Unauthorized GPU skips local STT cleanly & falls back to Gemini mock
    const fallbackRes = await api.transcribeSpeech(`file://${sampleAudioPath}`, 'zh', 'it', 1200);
    assert.equal(fallbackRes.source, 'gemini');
    assert.equal(fallbackRes.text, '我用金融卡付款');
    assert.equal(geminiCalls >= 1, true);

    // 2. Valid Bearer token -> parallel probe reaches FastAPI /health & multipart /transcribe returns stubbed TW text
    gpuDiscovery.invalidateGpuDiscoveryCache();
    await secureKeys.saveLocalGpuToken(GPU_TOKEN);

    const validState = await gpuDiscovery.checkLocalGpuConnection(baseUrl, GPU_TOKEN, loopbackFetch);
    assert.equal(validState, 'reachable');

    const okRes = await api.transcribeSpeech(`file://${sampleAudioPath}`, undefined, 'it', 1200);
    assert.equal(okRes.source, 'local');
    assert.equal(okRes.text, '請用 LINE Pay 確認');

    // Simulated FastAPI Whisper inference error -> falls back cleanly to Gemini mock without crash
    const savedHandler = mockState.fetchHandler;
    const origLoopbackFetch = loopbackFetch;
    const crashHeadersMock = async (url, init = {}) => {
      const u = String(url);
      if (u.startsWith(baseUrl)) {
        return origLoopbackFetch(u, {
          ...init,
          headers: { ...(init.headers || {}), 'X-Sit-Simulate-Crash': '1' },
        });
      }
      return savedHandler(url, init);
    };
    mockState.fetchHandler = crashHeadersMock;
    try {
      // Wait: FileSystem.uploadAsync uses global fetch -> mockState.fetchHandler!
      // When Whisper returns error JSON, transcribeLocal returns { text: '', error } -> transcribeSpeech falls back cleanly to Gemini
      const crashRes = await api.transcribeSpeech(`file://${sampleAudioPath}`, 'zh', 'it', 1200);
      assert.equal(crashRes.source, 'gemini');
      assert.equal(crashRes.text, '我用金融卡付款');
    } finally {
      mockState.fetchHandler = savedHandler;
    }

    // 3. Cancellation / cleanup convergence & zero secret leakage in diagnostics
    const lc = lifecycle.createRecorderLifecycleState();
    lifecycle.markRecordingStarted(lc);
    assert.equal(lifecycle.claimRecordingStop(lc, 'cancel'), true);
    assert.equal(lifecycle.claimRecordingStop(lc, 'unmount'), false, 'At-most-once stop convergence');

    await lifecycle.cleanupTransientAudioFile(`file://${sampleAudioPath}`);
    assert.equal(fs.existsSync(sampleAudioPath), false, 'Transient audio file must be deleted on cleanup');

    const diagSnap = JSON.stringify(diag.getDiagnostics());
    assert.equal(diagSnap.includes(GPU_TOKEN), false);
    assert.equal(diagSnap.includes(GEMINI_KEY), false);
    assert.ok(diagSnap.includes('local-whisper'), 'Diagnostic entry records local-whisper STT source');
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
