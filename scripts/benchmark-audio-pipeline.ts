declare function require(name: string): any;
declare const module: any;
declare const process: any;

const fs = require('node:fs');
const path = require('node:path');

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
}

export interface SampleMetrics {
  id: string;
  variant: 'A_two_stage_baseline' | 'B_one_call_candidate';
  pipeline: 'home' | 'conversation';
  modelRequestCount: number;
  endToEndLatencyMs: number;
  transcriptCer: number;
  transcriptTokenWer: number;
  simplifiedLeaked: boolean;
  schemaValid: boolean;
  highRiskTags: string[];
  modelsUsed: string[];
  error?: string;
}

export function parseBenchmarkArgs(argv: string[]): BenchmarkCliOptions {
  const args = argv.slice(2);
  let live = false;
  let manifestPath = path.join('eval', 'local_audio_manifest.json');
  let variant: 'A' | 'B' | 'both' = 'both';
  let outPath: string | undefined;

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
    }
  }
  return { live, manifestPath, variant, outPath };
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
      meanCer: null,
      meanWer: null,
      simplifiedLeakCount: 0,
      schemaValidCount: 0,
      errorCount: 0,
    };
  }
  const latencies = rows.filter((r) => !r.error).map((r) => r.endToEndLatencyMs);
  const cers = rows.filter((r) => !r.error).map((r) => r.transcriptCer);
  const wers = rows.filter((r) => !r.error).map((r) => r.transcriptTokenWer);
  const calls = rows.map((r) => r.modelRequestCount);

  const avg = (arr: number[]) =>
    arr.length > 0 ? Number((arr.reduce((s, x) => s + x, 0) / arr.length).toFixed(4)) : null;

  return {
    count: rows.length,
    p50LatencyMs: computePercentile(latencies, 50),
    p90LatencyMs: computePercentile(latencies, 90),
    avgModelCalls: avg(calls),
    meanCer: avg(cers),
    meanWer: avg(wers),
    simplifiedLeakCount: rows.filter((r) => r.simplifiedLeaked).length,
    schemaValidCount: rows.filter((r) => r.schemaValid).length,
    errorCount: rows.filter((r) => Boolean(r.error)).length,
  };
}

function main(): void {
  const opts = parseBenchmarkArgs(process.argv);
  const hasApiKey = Boolean(process.env.GEMINI_API_KEY?.trim());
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
        'modelRequestCount',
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

  const manifest: BenchmarkSample[] = JSON.parse(fs.readFileSync(opts.manifestPath, 'utf8'));
  console.log(
    JSON.stringify(
      {
        status: 'LIVE_PREFLIGHT_OK',
        sampleCount: Array.isArray(manifest) ? manifest.length : 0,
        note: 'Execute inside compiled Node/Expo harness with React Native FS bridge to run real device/node audio comparisons.',
      },
      null,
      2
    )
  );
}

if (typeof require !== 'undefined' && typeof module !== 'undefined' && (require as any).main === module) {
  main();
}
