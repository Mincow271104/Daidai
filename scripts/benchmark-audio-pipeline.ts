declare function require(name: string): any;
declare const module: any;
declare const process: any;
declare const __dirname: string;

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');
const { execFileSync } = require('node:child_process');

export interface BenchmarkSample {
  id: string;
  audioPath: string;
  pipeline: 'home' | 'conversation';
  sender?: 'me' | 'partner';
  fieldKey: string;
  lang: 'vi' | 'en';
  durationMs: number;
  referenceTranscript: string;
  referenceTw?: string;
  highRiskTags?: string[];
  notes?: string;
}

export interface BenchmarkCliOptions {
  live: boolean;
  manifestPath: string;
  variant: 'A' | 'B' | 'both';
  outPath?: string;
  seed: number;
  includePass2: boolean;
}

export interface SampleMetrics {
  id: string;
  variant: 'A_two_stage_baseline' | 'B_one_call_candidate';
  pipeline: 'home' | 'conversation';
  executionOrder?: 'A_first' | 'B_first' | 'single';
  cacheState?: 'cold' | 'warm';
  turnId?: string | null;
  modelRequestCount: number;
  generateContentAttempts?: number;
  discoveryRequests?: number;
  retryCount?: number;
  fallbackCount?: number;
  endToEndLatencyMs: number;
  stageSpansMs?: Record<string, number | undefined>;
  usageTokens?: {
    promptTokenCount: number;
    candidatesTokenCount: number;
    thoughtsTokenCount: number;
    totalTokenCount: number;
  };
  transcriptCer: number;
  transcriptTokenWer: number;
  simplifiedLeaked: boolean;
  schemaValid: boolean;
  highRiskTags: string[];
  modelsUsed: string[];
  backgroundPass2Ms?: number | null;
  error?: string;
}

export function parseBenchmarkArgs(argv: string[]): BenchmarkCliOptions {
  const args = argv.slice(2);
  let live = false;
  let manifestPath = path.join('eval', 'local_audio_manifest.json');
  let variant: 'A' | 'B' | 'both' = 'both';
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
    } else if (a === '--out' && args[i + 1]) {
      outPath = args[++i];
    } else if (a === '--seed' && args[i + 1]) {
      const parsed = Number(args[++i]);
      if (Number.isFinite(parsed)) seed = Math.floor(parsed);
    } else if (a === '--include-pass2') {
      includePass2 = true;
    }
  }
  return { live, manifestPath, variant, outPath, seed, includePass2 };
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
      avgModelCalls: null,
      avgGenerateContentAttempts: null,
      avgDiscoveryRequests: null,
      avgRetryCount: null,
      avgFallbackCount: null,
      totalTokens: 0,
      meanCer: null,
      meanWer: null,
      simplifiedLeakCount: 0,
      schemaValidCount: 0,
      errorCount: 0,
    };
  }
  const okRows = rows.filter((r) => !r.error);
  const latencies = okRows.map((r) => r.endToEndLatencyMs);
  const cers = okRows.map((r) => r.transcriptCer);
  const wers = okRows.map((r) => r.transcriptTokenWer);
  const calls = rows.map((r) => r.modelRequestCount);
  const genCalls = rows.map((r) => r.generateContentAttempts ?? r.modelRequestCount);
  const discCalls = rows.map((r) => r.discoveryRequests ?? 0);
  const retries = rows.map((r) => r.retryCount ?? 0);
  const fallbacks = rows.map((r) => r.fallbackCount ?? 0);
  const totalTokens = rows.reduce((s, r) => s + (r.usageTokens?.totalTokenCount || 0), 0);

  const avg = (arr: number[]) =>
    arr.length > 0 ? Number((arr.reduce((s, x) => s + x, 0) / arr.length).toFixed(4)) : null;

  return {
    count: rows.length,
    p50LatencyMs: computePercentile(latencies, 50),
    p90LatencyMs: computePercentile(latencies, 90),
    avgModelCalls: avg(calls),
    avgGenerateContentAttempts: avg(genCalls),
    avgDiscoveryRequests: avg(discCalls),
    avgRetryCount: avg(retries),
    avgFallbackCount: avg(fallbacks),
    totalTokens,
    meanCer: avg(cers),
    meanWer: avg(wers),
    simplifiedLeakCount: rows.filter((r) => r.simplifiedLeaked).length,
    schemaValidCount: rows.filter((r) => r.schemaValid).length,
    errorCount: rows.filter((r) => Boolean(r.error)).length,
  };
}

function seededNext(state: { value: number }): number {
  state.value = (state.value * 1664525 + 1013904223) >>> 0;
  return state.value / 0xffffffff;
}

function ensureCompiledRuntime(projectRoot: string): string {
  // If already running inside a compiled directory containing src/services/api.js, reuse it.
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
  seed?: number;
  includePass2?: boolean;
  fetchImpl?: typeof fetch;
  outPath?: string;
  projectRoot?: string;
}) {
  const projectRoot = params.projectRoot ?? path.resolve(__dirname, '..');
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
    restore,
  } = harness;

  const variantMode = params.variant ?? 'both';
  const prngState = { value: params.seed ?? 42 };
  const rows: SampleMetrics[] = [];

  try {
    await schema.initDatabase();
    await secureKeys.saveSecureGeminiKeys([params.apiKey]);
    await api.ensureGeminiKeysInitialized();
    api.setCustomUserKeys([params.apiKey]);
    if (params.fetchImpl) {
      api.setGeminiFetchOverrideForTest(params.fetchImpl);
    }

    for (const sample of params.manifest) {
      const resolvedAudio = path.isAbsolute(sample.audioPath)
        ? sample.audioPath
        : path.resolve(projectRoot, sample.audioPath);

      const orderVariants: Array<{
        variant: 'A_two_stage_baseline' | 'B_one_call_candidate';
        executionOrder: 'A_first' | 'B_first' | 'single';
      }> =
        variantMode === 'A'
          ? [{ variant: 'A_two_stage_baseline', executionOrder: 'single' }]
          : variantMode === 'B'
            ? [{ variant: 'B_one_call_candidate', executionOrder: 'single' }]
            : seededNext(prngState) < 0.5
              ? [
                  { variant: 'A_two_stage_baseline', executionOrder: 'A_first' },
                  { variant: 'B_one_call_candidate', executionOrder: 'A_first' },
                ]
              : [
                  { variant: 'B_one_call_candidate', executionOrder: 'B_first' },
                  { variant: 'A_two_stage_baseline', executionOrder: 'B_first' },
                ];

      for (const item of orderVariants) {
        // Isolate exact cache & model capability cache for clean paired comparison
        try {
          db.exec('DELETE FROM ai_cache;');
        } catch {}
        modelCapabilities.invalidateModelCapabilitiesCache();
        diagnostics.clearDiagnostics();

        const turnId = diagnostics.generateOpaqueTurnId();
        const startedAt = Date.now();
        let errorMsg: string | undefined;
        let transcriptHyp = '';
        let twText = '';
        let schemaValid = false;
        let simplifiedLeaked = false;
        let backgroundPass2Ms: number | null | undefined;

        try {
          if (sample.pipeline === 'home') {
            const res =
              item.variant === 'B_one_call_candidate'
                ? await api.processAudioOneCall(resolvedAudio, sample.fieldKey, sample.durationMs, sample.lang, {
                    turnId,
                  })
                : await api.processAudio(resolvedAudio, sample.fieldKey, sample.durationMs, sample.lang, {
                    oneCall: false,
                    turnId,
                  });
            transcriptHyp = res?.transcribed_text ?? '';
            twText = res?.items?.[0]?.sentence_tw ?? '';
            schemaValid = Boolean(validators.validateAnalysisResult?.(res)?.valid ?? (res?.items?.length >= 0));
            const guard = guardrails.validateTaiwanOutput(res);
            simplifiedLeaked = Boolean(guard?.warnings?.some((w: string) => w.includes('simplified')));
          } else {
            const sender = sample.sender ?? 'me';
            if (item.variant === 'B_one_call_candidate') {
              const res = await api.translateAudioTurnOneCall(resolvedAudio, sender, sample.fieldKey, {
                durationMs: sample.durationMs,
                lang: sample.lang,
                turnId,
              });
              transcriptHyp = res?.spoken_text ?? '';
              twText = res?.translation_tw ?? '';
              schemaValid = Boolean(validators.validateTranslationResponse?.(res)?.valid);
              const guard = guardrails.validateTaiwanOutput(res);
              simplifiedLeaked = Boolean(guard?.warnings?.some((w: string) => w.includes('simplified')));
            } else {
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
              });
              transcriptHyp = spoken;
              twText = res?.translation_tw ?? '';
              schemaValid = Boolean(validators.validateTranslationResponse?.(res)?.valid);
              const guard = guardrails.validateTaiwanOutput(res);
              simplifiedLeaked = Boolean(guard?.warnings?.some((w: string) => w.includes('simplified')));

              if (params.includePass2 && spoken && twText) {
                const p2Start = Date.now();
                await api.analyzeBackgroundSecondPass(spoken, twText, sample.fieldKey, sender, sample.lang, {
                  turnId,
                });
                backgroundPass2Ms = Date.now() - p2Start;
              }
            }
          }
        } catch (err: any) {
          errorMsg = diagnostics.sanitizeErrorForLog(err);
        }

        const endToEndLatencyMs = Date.now() - startedAt;
        const diagEntries = diagnostics.getDiagnostics().filter((d: any) => d.turnId === turnId);
        const generateContentAttempts = diagEntries.reduce(
          (s: number, d: any) => s + (d.generateContentAttempts ?? d.httpAttemptCount ?? 0),
          0
        );
        const discoveryRequests = diagEntries.reduce(
          (s: number, d: any) => s + (d.discoveryRequests ?? 0),
          0
        );
        const retryCount = diagEntries.reduce((s: number, d: any) => s + (d.retryCount ?? 0), 0);
        const fallbackCount = diagEntries.reduce((s: number, d: any) => s + (d.fallbackCount ?? 0), 0);
        const modelsUsed: string[] = Array.from(
          new Set<string>(diagEntries.map((d: any) => String(d.model || '')).filter(Boolean))
        );
        const usageTokens = diagEntries.reduce(
          (acc: any, d: any) => ({
            promptTokenCount: acc.promptTokenCount + (d.usageMetadata?.promptTokenCount || 0),
            candidatesTokenCount: acc.candidatesTokenCount + (d.usageMetadata?.candidatesTokenCount || 0),
            thoughtsTokenCount: acc.thoughtsTokenCount + (d.usageMetadata?.thoughtsTokenCount || 0),
            totalTokenCount: acc.totalTokenCount + (d.usageMetadata?.totalTokenCount || 0),
          }),
          { promptTokenCount: 0, candidatesTokenCount: 0, thoughtsTokenCount: 0, totalTokenCount: 0 }
        );
        const stageSpansMs: Record<string, number | undefined> = {};
        for (const d of diagEntries) {
          if (d.stages) {
            for (const [k, v] of Object.entries(d.stages)) {
              if (typeof v === 'number') {
                stageSpansMs[k] = (stageSpansMs[k] || 0) + v;
              }
            }
          }
        }

        rows.push({
          id: sample.id,
          variant: item.variant,
          pipeline: sample.pipeline,
          executionOrder: item.executionOrder,
          cacheState: 'cold',
          turnId,
          modelRequestCount: generateContentAttempts,
          generateContentAttempts,
          discoveryRequests,
          retryCount,
          fallbackCount,
          endToEndLatencyMs,
          stageSpansMs,
          usageTokens,
          transcriptCer: errorMsg ? 1 : computeCer(sample.referenceTranscript, transcriptHyp),
          transcriptTokenWer: errorMsg ? 1 : computeTokenWer(sample.referenceTranscript, transcriptHyp),
          simplifiedLeaked,
          schemaValid,
          highRiskTags: sample.highRiskTags ?? [],
          modelsUsed,
          ...(backgroundPass2Ms !== undefined ? { backgroundPass2Ms } : {}),
          ...(errorMsg ? { error: errorMsg } : {}),
        });
      }
    }

    const aRows = rows.filter((r) => r.variant === 'A_two_stage_baseline');
    const bRows = rows.filter((r) => r.variant === 'B_one_call_candidate');
    const report = {
      generatedAt: new Date().toISOString(),
      mode: params.fetchImpl ? 'EXECUTABLE_MOCK_HARNESS' : 'LIVE_GEMINI_RUN',
      seed: params.seed ?? 42,
      includePass2Secondary: Boolean(params.includePass2),
      sampleCount: params.manifest.length,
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
    `- **Samples:** ${report.sampleCount}`,
    `- **Seed:** ${report.seed}`,
    `- **Pass 2 Secondary Included:** ${report.includePass2Secondary}`,
    '',
    '## Summary Comparison',
    '',
    '| Metric | A (Two-Stage Baseline) | B (One-Call Candidate) |',
    '| --- | ---: | ---: |',
    `| Sample Runs | ${a.count} | ${b.count} |`,
    `| P50 Latency (ms) | ${a.p50LatencyMs ?? 'N/A'} | ${b.p50LatencyMs ?? 'N/A'} |`,
    `| P90 Latency (ms) | ${a.p90LatencyMs ?? 'N/A'} | ${b.p90LatencyMs ?? 'N/A'} |`,
    `| Avg generateContent Attempts | ${a.avgGenerateContentAttempts ?? 'N/A'} | ${b.avgGenerateContentAttempts ?? 'N/A'} |`,
    `| Avg Discovery Requests | ${a.avgDiscoveryRequests ?? 'N/A'} | ${b.avgDiscoveryRequests ?? 'N/A'} |`,
    `| Total Tokens | ${a.totalTokens} | ${b.totalTokens} |`,
    `| Mean CER | ${a.meanCer ?? 'N/A'} | ${b.meanCer ?? 'N/A'} |`,
    `| Mean Token WER | ${a.meanWer ?? 'N/A'} | ${b.meanWer ?? 'N/A'} |`,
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
      metricsSupported: [
        'endToEndLatencyMs (P50 / P90)',
        'generateContentAttempts',
        'discoveryRequests',
        'retryCount / fallbackCount',
        'usageTokens (prompt / candidates / thoughts / total)',
        'transcriptCer',
        'transcriptTokenWer',
        'simplifiedLeaked',
        'schemaValid',
      ],
      note: 'No live Gemini API calls executed in --dry-run mode. Supply local consented manifest + GEMINI_API_KEY and pass --live to measure real audio latency and CER/WER.',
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
    seed: opts.seed,
    includePass2: opts.includePass2,
    outPath,
  });
  console.log(JSON.stringify({ status: 'LIVE_BENCHMARK_COMPLETED', outPath, summary: report.summary }, null, 2));
}

if (typeof require !== 'undefined' && typeof module !== 'undefined' && (require as any).main === module) {
  main().catch((err) => {
    console.error('[benchmark-audio-pipeline] FAILED:', err?.message || 'UNKNOWN_ERROR');
    process.exitCode = 1;
  });
}
