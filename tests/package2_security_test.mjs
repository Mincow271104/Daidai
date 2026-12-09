import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import Module from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const projectRoot = path.resolve(import.meta.dirname, '..');
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daidai-pkg2-sec-'));

const tscCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
execFileSync(
  tscCmd,
  [
    'tsc',
    '--ignoreConfig',
    '--outDir',
    outDir,
    '--module',
    'commonjs',
    '--target',
    'es2020',
    '--esModuleInterop',
    '--skipLibCheck',
    'src/utils/keyFingerprint.ts',
    'src/services/secureKeys.ts',
    'src/services/quotaTracker.ts',
    'src/services/geminiTransport.ts',
    'src/services/guardrails.ts',
  ],
  { cwd: projectRoot, stdio: 'pipe', shell: process.platform === 'win32' }
);

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'expo-secure-store') {
    return { getItemAsync: async () => null, setItemAsync: async () => {}, deleteItemAsync: async () => {} };
  }
  if (request.endsWith('database/schema')) {
    return { getDatabase: () => { throw new Error('DB mock not expected'); }, initDatabase: async () => {} };
  }
  if (request.endsWith('notifications')) {
    return { sendQuotaWarningNotification: async () => {} };
  }
  return origLoad.apply(this, arguments);
};

const { sha256Hex, getKeyFingerprint } = Module.createRequire(import.meta.url)(
  path.join(outDir, 'utils', 'keyFingerprint.js')
);
const { loadAndMigrateGeminiKeys, getSecureGeminiKeys, saveLocalGpuToken, getLocalGpuToken } =
  Module.createRequire(import.meta.url)(path.join(outDir, 'services', 'secureKeys.js'));
const {
  initializeQuotaLedger,
  flushQuotaLedger,
  recordGeminiRequest,
  recordGemini429,
  getKeyQuotaInfo,
  getPacificDateString,
  resetQuotaTrackerMemoryForTest,
} = Module.createRequire(import.meta.url)(path.join(outDir, 'services', 'quotaTracker.js'));
const { executeGeminiJsonPost, getGeminiHttpDiagnostics, resetGeminiHttpDiagnostics } =
  Module.createRequire(import.meta.url)(path.join(outDir, 'services', 'geminiTransport.js'));
const { validateTaiwanOutput } = Module.createRequire(import.meta.url)(
  path.join(outDir, 'services', 'guardrails.js')
);

function makeMemStore(opts = {}) {
  const map = new Map();
  return {
    map,
    async getItemAsync(k) {
      if (opts.corruptReadback && k.startsWith('daidai_gemini_key_k_')) return 'CORRUPTED';
      return map.has(k) ? map.get(k) : null;
    },
    async setItemAsync(k, v) {
      map.set(k, v);
    },
    async deleteItemAsync(k) {
      map.delete(k);
    },
  };
}

let passed = 0;

try {
  // 1. SHA-256 parity with Node crypto
  const sampleKey = 'TEST_GEMINI_KEY_SAMPLE_001';
  assert.equal(sha256Hex(sampleKey), crypto.createHash('sha256').update(sampleKey).digest('hex'));
  assert.match(getKeyFingerprint(sampleKey), /^sha256:[0-9a-f]{64}$/);
  passed += 1;
  console.log('TEST 1 PASS: Pure-TS SHA-256 fingerprint matches FIPS 180-4');

  // 2. Quota tracker distinguishes keys & persisted JSON contains only fingerprints
  resetQuotaTrackerMemoryForTest();
  let dbLedgerVal = null;
  const ledgerStorage = {
    async readRaw() { return dbLedgerVal; },
    async writeRaw(v) { dbLedgerVal = v; },
    async deleteRaw() { dbLedgerVal = null; },
  };
  await initializeQuotaLedger([], ledgerStorage);
  const keyA = 'SYNTHETIC_KEY_ALPHA_01';
  const keyB = 'SYNTHETIC_KEY_BETA_02';
  recordGeminiRequest(keyA);
  recordGeminiRequest(keyA);
  recordGeminiRequest(keyB);
  recordGemini429(keyB, 'Quota exceeded: requests per day');
  await flushQuotaLedger(ledgerStorage);

  assert.equal(getKeyQuotaInfo(keyA).rpdUsed, 2);
  assert.equal(getKeyQuotaInfo(keyB).rpdUsed, 1);
  assert.equal(getKeyQuotaInfo(keyB).status, 'exhausted_daily');
  assert.ok(dbLedgerVal && !dbLedgerVal.includes(keyA) && !dbLedgerVal.includes(keyB));
  const parsed = JSON.parse(dbLedgerVal);
  assert.equal(parsed.version, 2);
  assert.ok(parsed.keys[getKeyFingerprint(keyA)]);
  assert.ok(parsed.keys[getKeyFingerprint(keyB)]);
  passed += 1;
  console.log('TEST 2 PASS: Quota ledger distinguishes keys and persists SHA-256 fingerprints only');

  // 3. Reloading quota state from fingerprint ledger
  resetQuotaTrackerMemoryForTest();
  await initializeQuotaLedger([keyA, keyB], ledgerStorage);
  assert.equal(getKeyQuotaInfo(keyA).rpdUsed, 2);
  assert.equal(getKeyQuotaInfo(keyB).rpdUsed, 1);
  assert.equal(getKeyQuotaInfo(keyB).status, 'exhausted_daily');
  passed += 1;
  console.log('TEST 3 PASS: Quota state reloads accurately using fingerprints');

  // 4. Legacy raw-key ledger migration maps verified keys & scrubs unmapped keys
  resetQuotaTrackerMemoryForTest();
  const legacyVerified = 'LEGACY_VERIFIED_KEY_1';
  const legacyUnknown = 'LEGACY_UNMAPPED_KEY_2';
  dbLedgerVal = JSON.stringify({
    pacificDate: getPacificDateString(),
    keys: {
      [legacyVerified]: { dailyCount: 7, exhaustedType: null, exhaustedUntil: 0 },
      [legacyUnknown]: { dailyCount: 4, exhaustedType: 'rpm', exhaustedUntil: Date.now() + 30000 },
    },
  });
  const migRes = await initializeQuotaLedger([legacyVerified], ledgerStorage);
  assert.equal(migRes.migrated, 1);
  assert.equal(migRes.scrubbed, 1);
  assert.equal(getKeyQuotaInfo(legacyVerified).rpdUsed, 7);
  assert.ok(dbLedgerVal && !dbLedgerVal.includes(legacyVerified) && !dbLedgerVal.includes(legacyUnknown));
  passed += 1;
  console.log('TEST 4 PASS: Legacy quota ledger migration removes raw keys & scrubs unmapped entries');

  // 5. Legacy ledger migration write failure scrubs SQLite ledger instead of leaving raw keys
  resetQuotaTrackerMemoryForTest();
  let failingDbVal = JSON.stringify({
    pacificDate: getPacificDateString(),
    keys: { [legacyVerified]: { dailyCount: 9, exhaustedType: null, exhaustedUntil: 0 } },
  });
  const failingStorage = {
    async readRaw() { return failingDbVal; },
    async writeRaw() { throw new Error('Disk read-only'); },
    async deleteRaw() { failingDbVal = null; },
  };
  await initializeQuotaLedger([legacyVerified], failingStorage);
  assert.equal(failingDbVal, null);
  assert.equal(getKeyQuotaInfo(legacyVerified).rpdUsed, 0);
  passed += 1;
  console.log('TEST 5 PASS: Failed ledger migration scrubs raw SQLite entry and resets local estimates');

  // 6. SecureStore migration, readback verification & failure behavior (preserves previously verified keys)
  const store1 = makeMemStore();
  let legacySql = ['SEC_KEY_1', 'SEC_KEY_2'];
  let sqlCleared = false;
  const secOk = await loadAndMigrateGeminiKeys(
    {
      getLegacyKeys: async () => legacySql,
      clearLegacyKeys: async () => { sqlCleared = true; legacySql = []; },
    },
    store1
  );
  assert.deepEqual(secOk.keys, ['SEC_KEY_1', 'SEC_KEY_2']);
  assert.equal(sqlCleared, true);
  assert.deepEqual(await getSecureGeminiKeys(store1), ['SEC_KEY_1', 'SEC_KEY_2']);

  const storeFail = makeMemStore({ corruptReadback: true });
  let legacySql2 = ['SEC_KEY_FAIL'];
  let sqlCleared2 = false;
  const secFail = await loadAndMigrateGeminiKeys(
    {
      getLegacyKeys: async () => legacySql2,
      clearLegacyKeys: async () => { sqlCleared2 = true; legacySql2 = []; },
    },
    storeFail
  );
  assert.deepEqual(secFail.keys, []);
  assert.equal(sqlCleared2, false);
  assert.deepEqual(legacySql2, ['SEC_KEY_FAIL']);
  await saveLocalGpuToken('gpu_tok_example', store1);
  assert.equal(await getLocalGpuToken(store1), 'gpu_tok_example');
  passed += 1;
  console.log('TEST 6 PASS: SecureStore migration, readback verification, and non-fallback verified');

  // 7. Gemini transport: x-goog-api-key header, zero URL ?key=, nested retry & pre-connection counting
  resetGeminiHttpDiagnostics();
  let attemptCalls = 0;
  const urls = [];
  const headers = [];
  const hooks = {
    recordAttempt: () => { attemptCalls += 1; },
    recordRateLimit: () => {},
    fetchImpl: async (u, init) => {
      urls.push(u);
      headers.push(init.headers);
      if (urls.length === 1) return { ok: false, status: 400, text: async () => 'thinkingConfig' };
      return { ok: true, status: 200, text: async () => '{}' };
    },
  };
  await executeGeminiJsonPost({ model: 'gemini-3.5-flash-lite', apiKey: 'FAKE_KEY', body: {}, isRetry: false }, hooks);
  await executeGeminiJsonPost({ model: 'gemini-3.5-flash-lite', apiKey: 'FAKE_KEY', body: {}, isRetry: true }, hooks);
  assert.equal(attemptCalls, 2);
  assert.equal(getGeminiHttpDiagnostics().retryAttempts, 1);
  assert.ok(urls.every((u) => !u.includes('?key=') && !u.includes('FAKE_KEY')));
  assert.ok(headers.every((h) => h['x-goog-api-key'] === 'FAKE_KEY'));
  await assert.rejects(
    executeGeminiJsonPost(
      { model: 'gemini-3.5-flash-lite', apiKey: 'FAKE_KEY', body: {} },
      { ...hooks, fetchImpl: async () => { throw new Error('Network request failed'); } }
    )
  );
  assert.equal(attemptCalls, 2);
  assert.equal(getGeminiHttpDiagnostics().preConnectionFailures, 1);
  passed += 1;
  console.log('TEST 7 PASS: x-goog-api-key header, nested retry & pre-connection instrumentation');

  // 8. Taiwan Mandarin Guardrails
  assert.equal(
    validateTaiwanOutput({ tw: '請確認 LINE API 部署狀態', pinyin: 'qǐng quèrèn LINE API bùshǔ zhuàngtài' }).valid,
    true
  );
  const badOut = validateTaiwanOutput({ tw: '请确认电脑', pinyin: '' });
  assert.equal(badOut.valid, false);
  assert.ok(badOut.warnings.includes('tw_contains_possible_simplified_characters'));
  assert.ok(badOut.warnings.includes('missing_pinyin_for_chinese_output'));
  passed += 1;
  console.log('TEST 8 PASS: Taiwan Mandarin guardrails verified');

  console.log(`ALL_PASSED=${passed}/8`);
} finally {
  fs.rmSync(outDir, { recursive: true, force: true });
}
