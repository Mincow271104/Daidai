declare function require(name: string): any;
declare const module: any;
declare const process: any;
declare const __dirname: string;

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');
const { execFileSync } = require('node:child_process');

export type BenchmarkSampleKind = 'speech' | 'silence_control';
export type BenchmarkCacheMode = 'production_realistic' | 'controlled_cloud';

export interface HighRiskFactSpec {
  tag: string;
  expectedValue: string;
  humanPassed?: boolean;
}

export interface HumanReviewScores {
  meaning?: number;
  negationModality?: number;
  entitiesNumbers?: number;
  taiwanPhrasing?: number;
  pinyinAlignment?: number;
  glossQuality?: number;
  speakerDirection?: number;
  reviewerNotes?: string;
}

export interface BenchmarkSample {
  id: string;
  audioPath: string;
  sampleKind?: BenchmarkSampleKind;
  pipeline: 'home' | 'conversation';
  sender?: 'me' | 'partner';
  fieldKey: string;
  lang: 'vi' | 'en';
  durationMs: number;
  referenceTranscript?: string;
  referenceTw?: string;
  referenceVi?: string;
  referenceEn?: string;
  highRiskTags?: string[];
  highRiskFacts?: HighRiskFactSpec[];
  humanReview?: HumanReviewScores;
  notes?: string;
}

export interface BenchmarkCliOptions {
  live: boolean;
  manifestPath: string;
  variant: 'A' | 'B' | 'both';
  cacheMode: BenchmarkCacheMode;
  outPath?: string;
  seed: number;
  includePass2: boolean;
}

export interface SampleMetrics {
  id: string;
  sampleKind: BenchmarkSampleKind;
  variant: 'A_two_stage_baseline' | 'B_one_call_candidate';
  pipeline: 'home' | 'conversation';
  lang: 'vi' | 'en';
  sender?: 'me' | 'partner';
  pairOrder: 'A_then_B' | 'B_then_A' | 'single';
  executionPosition: 1 | 2;
  cacheMode: BenchmarkCacheMode;
  cacheSource: 'offline_phrasebook' | 'exact_cache' | 'none';
  cacheState: 'cold' | 'offline_phrasebook' | 'exact_cache';
  turnId: string | null;
  logicalTaskCalls: number;
  modelRequestCount: number;
  generateContentAttempts: number;
  httpResponsesReceived: number;
  discoveryRequests: number;
  sameModelRetries: number;
  retryCount: number;
  modelFallbacks: number;
  fallbackCount: number;
  keyRotations: number;
  offlinePhrasebookHits: number;
  exactCacheHits: number;
  backgroundPass2Requests: number;
  endToEndLatencyMs: number;
  stageSpansMs: Record<string, number | undefined>;
  usageTokens: {
    promptTokenCount: number;
    candidatesTokenCount: number;
    thoughtsTokenCount: number;
    totalTokenCount: number;
  };
  transcriptCer: number | null;
  transcriptTokenWer: number | null;
  translationTwCer: number | null;
  translationViWer: number | null;
  translationEnWer: number | null;
  taiwanTraditionalValid: boolean;
  simplifiedLeaked: boolean;
  schemaValid: boolean;
  missingFields: string[];
  highRiskTags: string[];
  highRiskReviewStatus: 'NONE' | 'NOT_REVIEWED' | 'PARTIAL' | 'PASS' | 'CRITICAL_FAIL';
  humanReviewed: boolean;
  modelsUsed: string[];
  backgroundPass2Ms?: number | null;
  errorCode?: string;
}

export function parseBenchmarkArgs(argv: string[]): BenchmarkCliOptions {
  const args = argv.slice(2);
  let live = false;
  let manifestPath = path.join('eval', 'local_audio_manifest.json');
  let variant: 'A' | 'B' | 'both' = 'both';
  let cacheMode: BenchmarkCacheMode = 'production_realistic';
  let outPath: string | undefined;
  let seed = 42;
  let includePass2 = false;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--live') live = true;
    else if (a === '--dry-run') live = false;
    else if (a === '--manifest' && args[i + 1]) manifestPath = args[++i];
    else if (a === '--variant' && args[i + 1]) {
      const v = args[++i].toUpperCase();
      if (v === 'A' || v === 'B' || v === 'BOTH') {
        variant = v === 'BOTH' ? 'both' : (v as 'A' | 'B');
      }
    } else if (a === '--cache-mode' && args[i + 1]) {
      const cm = args[++i].toLowerCase();
      if (cm === 'production_realistic' || cm === 'controlled_cloud') {
        cacheMode = cm;
      }
    } else if (a === '--out' && args[i + 1]) {
      outPath = args[++i];
    } else if (a === '--seed' && args[i + 1]) {
      const parsed = Number(args[++i]);
      if (Number.isFinite(parsed)) seed = Math.floor(parsed);
    } else if (a === '--include-pass2') {
      includePass2 = true;
    }
  }
  return { live, manifestPath, variant, cacheMode, outPath, seed, includePass2 };
}

export function validateBenchmarkManifest(
  manifest: unknown,
  projectRoot: string,
  options?: { checkAudioExists?: boolean }
): { valid: boolean; errors: string[] } {
  if (!Array.isArray(manifest)) {
    return { valid: false, errors: ['manifest_must_be_array'] };
  }
  const errors: string[] = [];
  const seenIds = new Set<string>();
  const checkExists = options?.checkAudioExists !== false;

  for (let i = 0; i < manifest.length; i++) {
    const s = manifest[i] as Record<string, unknown> | null;
    if (!s || typeof s !== 'object') {
      errors.push(`sample_${i}_not_object`);
      continue;
    }
    const id = typeof s.id === 'string' ? s.id.trim() : '';
    if (!id) {
      errors.push(`sample_${i}_missing_id`);
    } else if (seenIds.has(id)) {
      errors.push(`sample_${i}_duplicate_id:${id}`);
    } else {
      seenIds.add(id);
    }

    if (s.pipeline !== 'home' && s.pipeline !== 'conversation') {
      errors.push(`sample_${i}_invalid_pipeline`);
    }
    if (s.lang !== 'vi' && s.lang !== 'en') {
      errors.push(`sample_${i}_invalid_lang`);
    }
    if (typeof s.durationMs !== 'number' || !Number.isFinite(s.durationMs) || s.durationMs <= 0) {
      errors.push(`sample_${i}_invalid_durationMs`);
    }
    const sampleKind: BenchmarkSampleKind = s.sampleKind === 'silence_control' ? 'silence_control' : 'speech';
    if (
      s.sampleKind !== undefined &&
      s.sampleKind !== 'speech' &&
      s.sampleKind !== 'silence_control'
    ) {
      errors.push(`sample_${i}_invalid_sampleKind`);
    }
    if (sampleKind === 'speech' && (typeof s.referenceTranscript !== 'string' || !s.referenceTranscript.trim())) {
      errors.push(`sample_${i}_missing_referenceTranscript`);
    }

    const rawPath = typeof s.audioPath === 'string' ? s.audioPath.trim() : '';
    if (!rawPath) {
      errors.push(`sample_${i}_missing_audioPath`);
    } else if (checkExists) {
      const resolved = path.isAbsolute(rawPath) ? rawPath : path.resolve(projectRoot, rawPath);
      if (!fs.existsSync(resolved)) {
        errors.push(`sample_${i}_audio_file_missing`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

function levenshtein<T>(a: T[], b: T[]): number {
  const n = a.length;
  const m = b.length;
  if (n === 0) return m;
  if (m === 0) return n;
  let prev = new Array<number>(m + 1);
  let curr = new Array<number>(m + 1);
  for (let j = 0; j <= m; j++) prev[j] = j;
  for (let i = 1; i <= n; i++) {
    curr[0] = i;
    for (let j = 1; j <= m; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[m];
}

function normalizeEvalText(text: string): string {
  return (text || '')
    .trim()
    .toLowerCase()
    .replace(/[\s,，。.!！？?;；:："'“”‘’()（）]/g, '');
}

/**
 * Character Error Rate (CER) ignoring punctuation/whitespace differences.
 */
export function computeCer(reference: string, hypothesis: string): number {
  const refChars = Array.from(normalizeEvalText(reference));
  const hypChars = Array.from(normalizeEvalText(hypothesis));
  if (refChars.length === 0) return hypChars.length === 0 ? 0 : 1;
  return Number((levenshtein(refChars, hypChars) / refChars.length).toFixed(4));
}

function tokenizeWords(text: string): string[] {
  return (text || '')
    .trim()
    .toLowerCase()
    .replace(/[,，。.!！？?;；:："'“”‘’()（）]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * Normalized token Word Error Rate (WER) for Vietnamese/English utterances.
 */
export function computeTokenWer(reference: string, hypothesis: string): number {
  const refTokens = tokenizeWords(reference);
  const hypTokens = tokenizeWords(hypothesis);
  if (refTokens.length === 0) return hypTokens.length === 0 ? 0 : 1;
  return Number((levenshtein(refTokens, hypTokens) / refTokens.length).toFixed(4));
}

export function computePercentile(values: number[], pct: number): number | null {
  if (!values || values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((pct / 100) * sorted.length) - 1));
  return sorted[idx];
}

export function summarizeVariantMetrics(rows: SampleMetrics[]) {
  if (rows.length === 0) {
    return {
      count: 0,
      p50LatencyMs: null,
      p90LatencyMs: null,
      avgLogicalTaskCalls: null,
      avgModelCalls: null,
      avgGenerateContentAttempts: null,
      avgHttpResponsesReceived: null,
      avgDiscoveryRequests: null,
      avgRetryCount: null,
      avgFallbackCount: null,
      avgKeyRotations: null,
      offlinePhrasebookHits: 0,
      exactCacheHits: 0,
      backgroundPass2Requests: 0,
      totalTokens: 0,
      meanCer: null,
      meanWer: null,
      meanTranslationTwCer: null,
      meanTranslationViWer: null,
      meanTranslationEnWer: null,
      notMeasuredCounts: {
        transcriptCer: 0,
        transcriptTokenWer: 0,
        translationTwCer: 0,
        translationViWer: 0,
        translationEnWer: 0,
      },
      simplifiedLeakCount: 0,
      schemaValidCount: 0,
      errorCount: 0,
    };
  }
  const okRows = rows.filter((r) => !r.errorCode);
  const latencies = okRows.map((r) => r.endToEndLatencyMs);
  const cers = okRows.map((r) => r.transcriptCer).filter((v): v is number => typeof v === 'number');
  const wers = okRows.map((r) => r.transcriptTokenWer).filter((v): v is number => typeof v === 'number');
  const twCers = okRows.map((r) => r.translationTwCer).filter((v): v is number => typeof v === 'number');
  const viWers = okRows.map((r) => r.translationViWer).filter((v): v is number => typeof v === 'number');
  const enWers = okRows.map((r) => r.translationEnWer).filter((v): v is number => typeof v === 'number');

  const avg = (arr: number[]) =>
    arr.length > 0 ? Number((arr.reduce((s, x) => s + x, 0) / arr.length).toFixed(4)) : null;

  return {
    count: rows.length,
    p50LatencyMs: computePercentile(latencies, 50),
    p90LatencyMs: computePercentile(latencies, 90),
    avgLogicalTaskCalls: avg(rows.map((r) => r.logicalTaskCalls ?? 1)),
    avgModelCalls: avg(rows.map((r) => r.modelRequestCount)),
    avgGenerateContentAttempts: avg(rows.map((r) => r.generateContentAttempts ?? r.modelRequestCount)),
    avgHttpResponsesReceived: avg(rows.map((r) => r.httpResponsesReceived ?? r.generateContentAttempts ?? 0)),
    avgDiscoveryRequests: avg(rows.map((r) => r.discoveryRequests ?? 0)),
    avgRetryCount: avg(rows.map((r) => r.retryCount ?? 0)),
    avgFallbackCount: avg(rows.map((r) => r.fallbackCount ?? 0)),
    avgKeyRotations: avg(rows.map((r) => r.keyRotations ?? 0)),
    offlinePhrasebookHits: rows.reduce((s, r) => s + (r.offlinePhrasebookHits ?? 0), 0),
    exactCacheHits: rows.reduce((s, r) => s + (r.exactCacheHits ?? 0), 0),
    backgroundPass2Requests: rows.reduce((s, r) => s + (r.backgroundPass2Requests ?? 0), 0),
    totalTokens: rows.reduce((s, r) => s + (r.usageTokens?.totalTokenCount || 0), 0),
    meanCer: avg(cers),
    meanWer: avg(wers),
    meanTranslationTwCer: avg(twCers),
    meanTranslationViWer: avg(viWers),
    meanTranslationEnWer: avg(enWers),
    notMeasuredCounts: {
      transcriptCer: rows.filter((r) => r.transcriptCer === null).length,
      transcriptTokenWer: rows.filter((r) => r.transcriptTokenWer === null).length,
      translationTwCer: rows.filter((r) => r.translationTwCer === null).length,
      translationViWer: rows.filter((r) => r.translationViWer === null).length,
      translationEnWer: rows.filter((r) => r.translationEnWer === null).length,
    },
    simplifiedLeakCount: rows.filter((r) => r.simplifiedLeaked).length,
    schemaValidCount: rows.filter((r) => r.schemaValid).length,
    errorCount: rows.filter((r) => Boolean(r.errorCode)).length,
  };
}

function seededNext(state: { value: number }): number {
  state.value = (state.value * 1664525 + 1013904223) >>> 0;
  return state.value / 0xffffffff;
}

function ensureCompiledRuntime(projectRoot: string): string {
  const siblingApi = path.resolve(__dirname, '..', 'src', 'services', 'api.js');
  if (fs.existsSync(siblingApi)) {
    return path.resolve(__dirname, '..');
  }

  const outDir = path.join(os.tmpdir(), 'daidai-audio-benchmark-build');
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
    ],
    { cwd: projectRoot, stdio: 'pipe' }
  );
  return outDir;
}

function loadProductionHarness(compiledRoot: string, projectRoot: string) {
  const { DatabaseSync } = require('node:sqlite');
  const projectReq = Module.createRequire(path.join(projectRoot, 'package.json'));
  const origLoad = Module._load;
  const mockSecureStore = new Map<string, string>();
  const db = new DatabaseSync(':memory:');

  function wrapDb(rawDb: any) {
    return {
      execAsync: async (sql: string) => {
        rawDb.exec(sql);
      },
      runAsync: async (sql: string, ...params: any[]) => {
        const flat = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
        const stmt = rawDb.prepare(sql);
        const info = stmt.run(...flat);
        return { changes: info.changes ?? 0, lastInsertRowId: Number(info.lastInsertRowid ?? 0) };
      },
      getFirstAsync: async (sql: string, ...params: any[]) => {
        const flat = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
        const stmt = rawDb.prepare(sql);
        return stmt.get(...flat) ?? null;
      },
      getAllAsync: async (sql: string, ...params: any[]) => {
        const flat = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
        const stmt = rawDb.prepare(sql);
        return stmt.all(...flat);
      },
      withTransactionAsync: async (fn: () => Promise<void>) => {
        rawDb.exec('BEGIN;');
        try {
          await fn();
          rawDb.exec('COMMIT;');
        } catch (err) {
          try {
            rawDb.exec('ROLLBACK;');
          } catch {}
          throw err;
        }
      },
    };
  }

  const wrappedDb = wrapDb(db);
  let restored = false;

  Module._load = function (request: string, parent: any, isMain: boolean) {
    if (request === 'react-native') {
      return { NativeModules: {}, Platform: { OS: 'node-benchmark' }, Alert: { alert: () => {} } };
    }
    if (request === 'react-native-get-random-values') return {};
    if (request === 'uuid') return origLoad.call(this, projectReq.resolve('uuid'), parent, isMain);
    if (request === 'expo-file-system/legacy' || request === 'expo-file-system') {
      return {
        cacheDirectory: os.tmpdir(),
        documentDirectory: os.tmpdir(),
        EncodingType: { Base64: 'base64', UTF8: 'utf8' },
        getInfoAsync: async (uri: string) => {
          const resolved = uri.startsWith('file://') ? uri.replace(/^file:\/\//, '') : uri;
          if (!fs.existsSync(resolved)) return { exists: false };
          const stat = fs.statSync(resolved);
          return { exists: true, size: stat.size };
        },
        readAsStringAsync: async (uri: string, opts?: { encoding?: string }) => {
          const resolved = uri.startsWith('file://') ? uri.replace(/^file:\/\//, '') : uri;
          const buf = fs.readFileSync(resolved);
          return opts?.encoding === 'base64' ? buf.toString('base64') : buf.toString('utf8');
        },
        deleteAsync: async () => {},
      };
    }
    if (request === 'expo-sqlite') {
      return {
        openDatabaseSync: () => wrappedDb,
        openDatabaseAsync: async () => wrappedDb,
      };
    }
    if (request === 'expo-secure-store') {
      return {
        isAvailableAsync: async () => true,
        getItemAsync: async (k: string) => mockSecureStore.get(k) ?? null,
        setItemAsync: async (k: string, v: string) => {
          mockSecureStore.set(k, v);
        },
        deleteItemAsync: async (k: string) => {
          mockSecureStore.delete(k);
        },
      };
    }
    if (request === 'expo-crypto') {
      const nodeCrypto = require('node:crypto');
      return {
        CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
        digestStringAsync: async (_alg: string, value: string) =>
          nodeCrypto.createHash('sha256').update(value).digest('hex'),
      };
    }
    if (request === 'expo-notifications') {
      return {
        setNotificationHandler: () => {},
        scheduleNotificationAsync: async () => 'mock-notif',
        cancelScheduledNotificationAsync: async () => {},
        cancelAllScheduledNotificationsAsync: async () => {},
        getAllScheduledNotificationsAsync: async () => [],
        getPermissionsAsync: async () => ({ status: 'granted' }),
        requestPermissionsAsync: async () => ({ status: 'granted' }),
        setNotificationChannelAsync: async () => {},
        AndroidImportance: { HIGH: 4, DEFAULT: 3 },
      };
    }
    if (request === 'expo-audio' || request === 'expo-network') {
      return {};
    }
    return origLoad.call(this, request, parent, isMain);
  };

  const restore = () => {
    if (!restored) {
      Module._load = origLoad;
      restored = true;
      try {
        db.close();
      } catch {}
    }
  };

  try {
    const reqCache = (require as any).cache as Record<string, any> | undefined;
    if (reqCache) {
      for (const cacheKey of Object.keys(reqCache)) {
        if (cacheKey.startsWith(compiledRoot)) {
          delete reqCache[cacheKey];
        }
      }
    }
    const schema = require(path.join(compiledRoot, 'src/database/schema.js'));
    const repository = require(path.join(compiledRoot, 'src/database/repository.js'));
    const api = require(path.join(compiledRoot, 'src/services/api.js'));
    const secureKeys = require(path.join(compiledRoot, 'src/services/secureKeys.js'));
    const diagnostics = require(path.join(compiledRoot, 'src/services/diagnostics.js'));
    const guardrails = require(path.join(compiledRoot, 'src/services/guardrails.js'));
    const validators = require(path.join(compiledRoot, 'src/services/validators.js'));
    const modelCapabilities = require(path.join(compiledRoot, 'src/services/modelCapabilities.js'));
    const geminiTransport = require(path.join(compiledRoot, 'src/services/geminiTransport.js'));
    return {
      db,
      schema,
      repository,
      api,
      secureKeys,
      diagnostics,
      guardrails,
      validators,
      modelCapabilities,
      geminiTransport,
      restore,
    };
  } catch (err) {
    restore();
    throw err;
  }
}

export async function runExecutableBenchmark(params: {
  manifest: BenchmarkSample[];
  apiKey: string;
  variant?: 'A' | 'B' | 'both';
  cacheMode?: BenchmarkCacheMode;
  seed?: number;
  includePass2?: boolean;
  fetchImpl?: typeof fetch;
  outPath?: string;
  projectRoot?: string;
}) {
  const projectRoot = params.projectRoot ?? path.resolve(__dirname, '..');
  const manifestValidation = validateBenchmarkManifest(params.manifest, projectRoot, { checkAudioExists: true });
  if (!manifestValidation.valid) {
    throw new Error(`INVALID_MANIFEST:${manifestValidation.errors[0] || 'unknown'}`);
  }

  const compiledRoot = ensureCompiledRuntime(projectRoot);
  const harness = loadProductionHarness(compiledRoot, projectRoot);
  const {
    db,
    schema,
    api,
    secureKeys,
    diagnostics,
    guardrails,
    validators,
    modelCapabilities,
    geminiTransport,
    restore,
  } = harness;

  const variantMode = params.variant ?? 'both';
  const cacheMode: BenchmarkCacheMode = params.cacheMode ?? 'production_realistic';
  const prngState = { value: params.seed ?? 42 };
  const rows: SampleMetrics[] = [];

  try {
    await schema.initDatabase();
    if (cacheMode === 'controlled_cloud') {
      try {
        db.exec('DELETE FROM offline_phrases;');
      } catch {}
    }
    await secureKeys.saveSecureGeminiKeys([params.apiKey]);
    await api.ensureGeminiKeysInitialized();
    api.setCustomUserKeys([params.apiKey]);
    if (params.fetchImpl) {
      api.setGeminiFetchOverrideForTest(params.fetchImpl);
    }

    for (const sample of params.manifest) {
      const sampleKind: BenchmarkSampleKind = sample.sampleKind === 'silence_control' ? 'silence_control' : 'speech';
      const expectedSpeech = sampleKind === 'speech';
      const resolvedAudio = path.isAbsolute(sample.audioPath)
        ? sample.audioPath
        : path.resolve(projectRoot, sample.audioPath);

      const pairOrder: 'A_then_B' | 'B_then_A' | 'single' =
        variantMode === 'both'
          ? seededNext(prngState) < 0.5
            ? 'A_then_B'
            : 'B_then_A'
          : 'single';

      const orderVariants: Array<{
        variant: 'A_two_stage_baseline' | 'B_one_call_candidate';
        executionPosition: 1 | 2;
      }> =
        variantMode === 'A'
          ? [{ variant: 'A_two_stage_baseline', executionPosition: 1 }]
          : variantMode === 'B'
            ? [{ variant: 'B_one_call_candidate', executionPosition: 1 }]
            : pairOrder === 'A_then_B'
              ? [
                  { variant: 'A_two_stage_baseline', executionPosition: 1 },
                  { variant: 'B_one_call_candidate', executionPosition: 2 },
                ]
              : [
                  { variant: 'B_one_call_candidate', executionPosition: 1 },
                  { variant: 'A_two_stage_baseline', executionPosition: 2 },
                ];

      for (const item of orderVariants) {
        // Isolate per-run exact cache & capability cache so variant A cannot contaminate variant B
        try {
          db.exec('DELETE FROM ai_cache;');
        } catch {}
        modelCapabilities.invalidateModelCapabilitiesCache();
        diagnostics.clearDiagnostics();
        geminiTransport.resetGeminiHttpDiagnostics();

        const turnId = diagnostics.generateOpaqueTurnId();
        const startedAt = Date.now();
        let errorCode: string | undefined;
        let transcriptHyp = '';
        let twText = '';
        let viText = '';
        let enText = '';
        let schemaValid = false;
        let missingFields: string[] = [];
        let simplifiedLeaked = false;
        let backgroundPass2Ms: number | null | undefined;
        let logicalTaskCalls = 0;
        let offlinePhrasebookHits = 0;
        let exactCacheHits = 0;
        let backgroundPass2Requests = 0;
        let detectedCacheSource: 'offline_phrasebook' | 'exact_cache' | 'none' = 'none';

        try {
          if (sample.pipeline === 'home') {
            logicalTaskCalls = item.variant === 'B_one_call_candidate' ? 1 : 2;
            const res =
              item.variant === 'B_one_call_candidate'
                ? await api.processAudioOneCall(resolvedAudio, sample.fieldKey, sample.durationMs, sample.lang, {
                    turnId,
                  })
                : await api.processAudio(resolvedAudio, sample.fieldKey, sample.durationMs, sample.lang, {
                    oneCall: false,
                    turnId,
                    bypassLocalShortcuts: cacheMode === 'controlled_cloud',
                  });
            transcriptHyp = res?.transcribed_text ?? '';
            twText = res?.items?.[0]?.sentence_tw ?? '';
            viText = res?.items?.[0]?.vi ?? '';
            enText = res?.items?.[0]?.sentence_en ?? '';
            if (res?.source === 'offline') {
              offlinePhrasebookHits += 1;
              detectedCacheSource = 'offline_phrasebook';
            }
            const validation = validators.validateAnalysisResult(res, { expectedSpeech });
            schemaValid = validation.valid;
            missingFields = validation.errors;
            const guard = guardrails.validateTaiwanOutput(res);
            simplifiedLeaked = Boolean(guard?.warnings?.some((w: string) => w.includes('simplified')));
          } else {
            const sender = sample.sender ?? 'me';
            if (item.variant === 'B_one_call_candidate') {
              logicalTaskCalls = 1;
              const res = await api.translateAudioTurnOneCall(resolvedAudio, sender, sample.fieldKey, {
                durationMs: sample.durationMs,
                lang: sample.lang,
                turnId,
              });
              transcriptHyp = res?.spoken_text ?? '';
              twText = res?.translation_tw ?? '';
              viText = res?.translation_vi ?? '';
              enText = res?.translation_en ?? '';
              const validation = validators.validateConversationTranslationContract(res, {
                sender,
                lang: sample.lang,
                expectedSpeech,
              });
              schemaValid = validation.valid;
              missingFields = validation.errors;
              const guard = guardrails.validateTaiwanOutput(res);
              simplifiedLeaked = Boolean(guard?.warnings?.some((w: string) => w.includes('simplified')));
            } else {
              logicalTaskCalls = 2;
              const stt = await api.transcribeSpeech(
                resolvedAudio,
                sender === 'partner' ? 'zh' : undefined,
                sample.fieldKey,
                sample.durationMs,
                sample.lang,
                { turnId }
              );
              const spoken = stt?.text?.trim() ?? '';
              const res = await api.translateInstantFirstPass(spoken, sender, sample.fieldKey, {
                lang: sample.lang,
                turnId,
                bypassLocalShortcuts: cacheMode === 'controlled_cloud',
              });
              transcriptHyp = spoken;
              twText = res?.translation_tw ?? '';
              viText = res?.translation_vi ?? '';
              enText = res?.translation_en ?? '';
              if (res?.source === 'offline') {
                offlinePhrasebookHits += 1;
                detectedCacheSource = 'offline_phrasebook';
              } else if (res?.source === 'local') {
                exactCacheHits += 1;
                detectedCacheSource = 'exact_cache';
              }
              const validation = validators.validateConversationTranslationContract(res, {
                sender,
                lang: sample.lang,
                expectedSpeech,
              });
              schemaValid = validation.valid;
              missingFields = validation.errors;
              const guard = guardrails.validateTaiwanOutput(res);
              simplifiedLeaked = Boolean(guard?.warnings?.some((w: string) => w.includes('simplified')));

              if (params.includePass2 && spoken && twText) {
                const p2Start = Date.now();
                await api.analyzeBackgroundSecondPass(spoken, twText, sample.fieldKey, sender, sample.lang, {
                  turnId,
                });
                backgroundPass2Ms = Date.now() - p2Start;
                backgroundPass2Requests += 1;
              }
            }
          }
        } catch (err: any) {
          errorCode = diagnostics.sanitizeErrorForLog(err);
        }

        const endToEndLatencyMs = Date.now() - startedAt;
        const diagEntries = diagnostics.getDiagnostics().filter((d: any) => d.turnId === turnId);
        const bgDiagEntries = diagEntries.filter((d: any) => d.task === 'background_enrichment');
        const fgDiagEntries = diagEntries.filter((d: any) => d.task !== 'background_enrichment');

        const generateContentAttempts = fgDiagEntries.reduce(
          (s: number, d: any) => s + (d.generateContentAttempts ?? d.httpAttemptCount ?? 0),
          0
        );
        const httpStats = geminiTransport.getGeminiHttpDiagnostics();
        const httpResponsesReceived = httpStats.totalHttpAttempts;
        const discoveryRequests = fgDiagEntries.reduce(
          (s: number, d: any) => s + (d.discoveryRequests ?? 0),
          0
        );
        const sameModelRetries = fgDiagEntries.reduce((s: number, d: any) => s + (d.retryCount ?? 0), 0);
        const modelFallbacks = fgDiagEntries.reduce((s: number, d: any) => s + (d.fallbackCount ?? 0), 0);
        const modelsUsed: string[] = Array.from(
          new Set<string>(fgDiagEntries.map((d: any) => String(d.model || '')).filter(Boolean))
        );
        const usageTokens = fgDiagEntries.reduce(
          (acc: any, d: any) => ({
            promptTokenCount: acc.promptTokenCount + (d.usageMetadata?.promptTokenCount || 0),
            candidatesTokenCount: acc.candidatesTokenCount + (d.usageMetadata?.candidatesTokenCount || 0),
            thoughtsTokenCount: acc.thoughtsTokenCount + (d.usageMetadata?.thoughtsTokenCount || 0),
            totalTokenCount: acc.totalTokenCount + (d.usageMetadata?.totalTokenCount || 0),
          }),
          { promptTokenCount: 0, candidatesTokenCount: 0, thoughtsTokenCount: 0, totalTokenCount: 0 }
        );
        const stageSpansMs: Record<string, number | undefined> = {};
        for (const d of fgDiagEntries) {
          if (d.stages) {
            for (const [k, v] of Object.entries(d.stages)) {
              if (typeof v === 'number') {
                stageSpansMs[k] = (stageSpansMs[k] || 0) + v;
              }
            }
          }
        }

        const hasRefTranscript = Boolean(expectedSpeech && sample.referenceTranscript?.trim());
        const transcriptCer = !errorCode && hasRefTranscript
          ? computeCer(sample.referenceTranscript!, transcriptHyp)
          : null;
        const transcriptTokenWer = !errorCode && hasRefTranscript
          ? computeTokenWer(sample.referenceTranscript!, transcriptHyp)
          : null;
        const translationTwCer = !errorCode && expectedSpeech && sample.referenceTw?.trim()
          ? computeCer(sample.referenceTw, twText)
          : null;
        const translationViWer = !errorCode && expectedSpeech && sample.referenceVi?.trim()
          ? computeTokenWer(sample.referenceVi, viText)
          : null;
        const translationEnWer = !errorCode && expectedSpeech && sample.referenceEn?.trim()
          ? computeTokenWer(sample.referenceEn, enText)
          : null;

        const tags = sample.highRiskTags ?? [];
        const facts = sample.highRiskFacts ?? [];
        let highRiskReviewStatus: SampleMetrics['highRiskReviewStatus'] = 'NONE';
        if (tags.length > 0 || facts.length > 0) {
          if (facts.length === 0 || facts.every((f) => f.humanPassed === undefined)) {
            highRiskReviewStatus = 'NOT_REVIEWED';
          } else if (facts.some((f) => f.humanPassed === false)) {
            highRiskReviewStatus = 'CRITICAL_FAIL';
          } else if (facts.some((f) => f.humanPassed === undefined)) {
            highRiskReviewStatus = 'PARTIAL';
          } else {
            highRiskReviewStatus = 'PASS';
          }
        }

        const cacheState: SampleMetrics['cacheState'] =
          detectedCacheSource === 'offline_phrasebook'
            ? 'offline_phrasebook'
            : detectedCacheSource === 'exact_cache'
              ? 'exact_cache'
              : 'cold';

        rows.push({
          id: sample.id,
          sampleKind,
          variant: item.variant,
          pipeline: sample.pipeline,
          lang: sample.lang,
          sender: sample.sender,
          pairOrder,
          executionPosition: item.executionPosition,
          cacheMode,
          cacheSource: detectedCacheSource,
          cacheState,
          turnId,
          logicalTaskCalls,
          modelRequestCount: generateContentAttempts,
          generateContentAttempts,
          httpResponsesReceived,
          discoveryRequests,
          sameModelRetries,
          retryCount: sameModelRetries,
          modelFallbacks,
          fallbackCount: modelFallbacks,
          keyRotations: 0,
          offlinePhrasebookHits,
          exactCacheHits,
          backgroundPass2Requests: backgroundPass2Requests || bgDiagEntries.length,
          endToEndLatencyMs,
          stageSpansMs,
          usageTokens,
          transcriptCer,
          transcriptTokenWer,
          translationTwCer,
          translationViWer,
          translationEnWer,
          taiwanTraditionalValid: !simplifiedLeaked,
          simplifiedLeaked,
          schemaValid,
          missingFields,
          highRiskTags: tags,
          highRiskReviewStatus,
          humanReviewed: Boolean(sample.humanReview),
          modelsUsed,
          ...(backgroundPass2Ms !== undefined ? { backgroundPass2Ms } : {}),
          ...(errorCode ? { errorCode } : {}),
        });
      }
    }

    const aRows = rows.filter((r) => r.variant === 'A_two_stage_baseline');
    const bRows = rows.filter((r) => r.variant === 'B_one_call_candidate');
    const isMock = Boolean(params.fetchImpl);
    const highRiskRows = rows.filter((r) => r.highRiskTags.length > 0);
    const highRiskCriticalFails = highRiskRows.filter((r) => r.highRiskReviewStatus === 'CRITICAL_FAIL').length;
    const highRiskUnreviewed = highRiskRows.filter((r) => r.highRiskReviewStatus === 'NOT_REVIEWED' || r.highRiskReviewStatus === 'PARTIAL').length;
    const reviewedRowsCount = rows.filter((r) => r.humanReviewed).length;
    const humanReviewStatus =
      reviewedRowsCount === 0
        ? 'NOT_REVIEWED'
        : reviewedRowsCount < rows.length
          ? 'PARTIAL'
          : 'COMPLETED';

    const acceptanceGate = isMock
      ? 'MOCKED_DEVELOPMENT_ONLY'
      : params.manifest.length < 30
        ? 'DEVELOPMENT_ONLY_CORPUS_TOO_SMALL'
        : highRiskCriticalFails > 0
          ? 'FAIL'
          : humanReviewStatus !== 'COMPLETED' || highRiskUnreviewed > 0
            ? 'BLOCKED_PENDING_HUMAN_REVIEW'
            : 'PASS';

    const report = {
      generatedAt: new Date().toISOString(),
      mode: isMock ? 'EXECUTABLE_MOCK_HARNESS' : 'LIVE_GEMINI_RUN',
      seed: params.seed ?? 42,
      cacheMode,
      includePass2Secondary: Boolean(params.includePass2),
      sampleCount: params.manifest.length,
      pairedSampleCount: variantMode === 'both' ? params.manifest.length : 0,
      pipelineMix: {
        home: params.manifest.filter((s) => s.pipeline === 'home').length,
        conversation: params.manifest.filter((s) => s.pipeline === 'conversation').length,
      },
      languageMix: {
        vi: params.manifest.filter((s) => s.lang === 'vi').length,
        en: params.manifest.filter((s) => s.lang === 'en').length,
      },
      humanReviewStatus,
      highRiskSummary: {
        totalHighRiskSampleRuns: highRiskRows.length,
        criticalFailureCount: highRiskCriticalFails,
        unreviewedCount: highRiskUnreviewed,
      },
      acceptanceGate,
      summary: {
        A_two_stage_baseline: summarizeVariantMetrics(aRows),
        B_one_call_candidate: summarizeVariantMetrics(bRows),
      },
      rows,
    };

    if (params.outPath) {
      const jsonOut = params.outPath.endsWith('.json') ? params.outPath : `${params.outPath}.json`;
      const mdOut = jsonOut.replace(/\.json$/i, '.md');
      fs.mkdirSync(path.dirname(jsonOut), { recursive: true });
      fs.writeFileSync(jsonOut, JSON.stringify(report, null, 2), 'utf8');
      fs.writeFileSync(mdOut, formatMarkdownSummary(report), 'utf8');
    }

    return report;
  } finally {
    if (params.fetchImpl) {
      api.setGeminiFetchOverrideForTest(undefined);
    }
    restore();
  }
}

export function formatMarkdownSummary(report: any): string {
  const a = report.summary.A_two_stage_baseline;
  const b = report.summary.B_one_call_candidate;
  const lines = [
    '# DaiDai Cloud Audio Pipeline A/B Benchmark Report',
    '',
    `- **Generated:** ${report.generatedAt}`,
    `- **Mode:** ${report.mode}`,
    `- **Acceptance Gate:** ${report.acceptanceGate}`,
    `- **Samples:** ${report.sampleCount} (paired: ${report.pairedSampleCount})`,
    `- **Cache Mode:** ${report.cacheMode}`,
    `- **Seed:** ${report.seed}`,
    `- **Human Review Status:** ${report.humanReviewStatus}`,
    `- **Pass 2 Secondary Included:** ${report.includePass2Secondary}`,
    '',
    '> Note: Text similarity (`translationTwCer`, `translationViWer`, `translationEnWer`) measures character/token edit distance only and does NOT establish semantic translation quality.',
    '',
    '## Summary Comparison',
    '',
    '| Metric | A (Two-Stage Baseline) | B (One-Call Candidate) |',
    '| --- | ---: | ---: |',
    `| Sample Runs | ${a.count} | ${b.count} |`,
    `| P50 Latency (ms) | ${a.p50LatencyMs ?? 'N/A'} | ${b.p50LatencyMs ?? 'N/A'} |`,
    `| P90 Latency (ms) | ${a.p90LatencyMs ?? 'N/A'} | ${b.p90LatencyMs ?? 'N/A'} |`,
    `| Avg Logical Task Calls | ${a.avgLogicalTaskCalls ?? 'N/A'} | ${b.avgLogicalTaskCalls ?? 'N/A'} |`,
    `| Avg generateContent Attempts | ${a.avgGenerateContentAttempts ?? 'N/A'} | ${b.avgGenerateContentAttempts ?? 'N/A'} |`,
    `| Avg HTTP Responses | ${a.avgHttpResponsesReceived ?? 'N/A'} | ${b.avgHttpResponsesReceived ?? 'N/A'} |`,
    `| Avg Discovery Requests | ${a.avgDiscoveryRequests ?? 'N/A'} | ${b.avgDiscoveryRequests ?? 'N/A'} |`,
    `| Offline Phrasebook Hits | ${a.offlinePhrasebookHits} | ${b.offlinePhrasebookHits} |`,
    `| Exact Cache Hits | ${a.exactCacheHits} | ${b.exactCacheHits} |`,
    `| Total Tokens | ${a.totalTokens} | ${b.totalTokens} |`,
    `| Mean Transcript CER | ${a.meanCer ?? 'NOT_MEASURED'} | ${b.meanCer ?? 'NOT_MEASURED'} |`,
    `| Mean Transcript Token WER | ${a.meanWer ?? 'NOT_MEASURED'} | ${b.meanWer ?? 'NOT_MEASURED'} |`,
    `| Mean translationTw CER (char similarity) | ${a.meanTranslationTwCer ?? 'NOT_MEASURED'} | ${b.meanTranslationTwCer ?? 'NOT_MEASURED'} |`,
    `| Simplified Leaks | ${a.simplifiedLeakCount} | ${b.simplifiedLeakCount} |`,
    `| Schema Valid | ${a.schemaValidCount} | ${b.schemaValidCount} |`,
    `| Errors | ${a.errorCount} | ${b.errorCount} |`,
    '',
  ];
  return lines.join('\n');
}

async function main(): Promise<void> {
  const opts = parseBenchmarkArgs(process.argv);
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  const hasApiKey = Boolean(apiKey);
  const manifestExists = fs.existsSync(opts.manifestPath);

  if (!opts.live) {
    const summary = {
      status: 'DRY_RUN_PROTOCOL_READY',
      liveExecutionStatus: hasApiKey && manifestExists ? 'READY_FOR_LIVE_RUN' : 'BLOCKED_PENDING_KEY_AND_SAMPLES',
      hasApiKeyInEnv: hasApiKey,
      manifestPath: opts.manifestPath,
      manifestFound: manifestExists,
      variantRequested: opts.variant,
      cacheMode: opts.cacheMode,
      minimumAcceptanceSamples: 30,
      note: 'No live Gemini API calls executed in --dry-run mode. Supply >= 30 consented human samples + GEMINI_API_KEY and pass --live for acceptance-quality measurement.',
    };
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  if (!hasApiKey) {
    console.error('[benchmark-audio-pipeline] BLOCKED: GEMINI_API_KEY environment variable is required for --live mode.');
    process.exitCode = 2;
    return;
  }
  if (!manifestExists) {
    console.error(`[benchmark-audio-pipeline] BLOCKED: Audio manifest not found at ${opts.manifestPath}.`);
    process.exitCode = 2;
    return;
  }

  const rawManifest = JSON.parse(fs.readFileSync(opts.manifestPath, 'utf8'));
  const manifest: BenchmarkSample[] = Array.isArray(rawManifest)
    ? rawManifest
    : Array.isArray(rawManifest?.samples)
      ? rawManifest.samples
      : [];

  if (manifest.length === 0) {
    console.error('[benchmark-audio-pipeline] BLOCKED: Audio manifest contains 0 samples.');
    process.exitCode = 2;
    return;
  }

  const outPath =
    opts.outPath ||
    path.join('eval', 'benchmark_results', `ab_benchmark_${Date.now()}`);
  const report = await runExecutableBenchmark({
    manifest,
    apiKey,
    variant: opts.variant,
    cacheMode: opts.cacheMode,
    seed: opts.seed,
    includePass2: opts.includePass2,
    outPath,
  });
  console.log(
    JSON.stringify(
      {
        status: 'LIVE_BENCHMARK_COMPLETED',
        mode: report.mode,
        acceptanceGate: report.acceptanceGate,
        outPath,
        summary: report.summary,
      },
      null,
      2
    )
  );
}

if (typeof require !== 'undefined' && typeof module !== 'undefined' && (require as any).main === module) {
  main().catch((err) => {
    console.error('[benchmark-audio-pipeline] FAILED:', (err as any)?.code || 'BENCHMARK_ERROR');
    process.exitCode = 1;
  });
}
