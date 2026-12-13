export const MAX_DIAGNOSTIC_ENTRIES = 50;

export type DiagnosticTaskLabel =
  | 'audio_stt_baseline'
  | 'audio_translation_baseline'
  | 'audio_study_single_call'
  | 'audio_conversation_single_call'
  | 'background_enrichment'
  | 'ai_chat_voice_stt'
  | 'text_analysis'
  | 'text_translation'
  | 'ai_chat'
  | 'other';

export interface DiagnosticStageSpans {
  audio_file_validation_ms?: number;
  audio_encoding_or_upload_preparation_ms?: number;
  model_capability_discovery_ms?: number;
  gemini_request_ms?: number;
  gemini_fallback_or_retry_ms?: number;
  database_persist_ms?: number;
  end_to_end_stop_to_result_ms?: number;
}

export interface DiagnosticUsageMetadata {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  thoughtsTokenCount?: number;
  totalTokenCount?: number;
}

export type DiagnosticCacheSource = 'offline_phrasebook' | 'exact_cache' | 'none';
export type DiagnosticBackgroundPassState =
  | 'off'
  | 'skipped_one_call'
  | 'scheduled'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface DiagnosticEntry {
  timestamp: number;
  turnId?: string;
  logicalCallCount: number;
  httpAttemptCount: number;
  generateContentAttempts?: number;
  discoveryRequests?: number;
  retryCount: number;
  fallbackCount?: number;
  model: string;
  status: number | null;
  latencyMs: number;
  cacheHit: boolean;
  cacheSource?: DiagnosticCacheSource;
  backgroundPass?: DiagnosticBackgroundPassState;
  deadlineBudgetMs?: number;
  deadlineRemainingMs?: number;
  sttSource?: string;
  task?: DiagnosticTaskLabel;
  audioDurationMs?: number;
  audioApproxBytes?: number;
  stages?: DiagnosticStageSpans;
  usageMetadata?: DiagnosticUsageMetadata;
  guardrailWarnings?: string[];
  errorCategory?: string;
}

const ringBuffer: DiagnosticEntry[] = [];
let turnCounter = 0;

/**
 * Generate an opaque random per-turn identifier (never derived from user speech,
 * transcript text, file paths, or API keys).
 */
export function generateOpaqueTurnId(): string {
  turnCounter = (turnCounter + 1) % 1_000_000;
  try {
    const g = globalThis as { crypto?: { getRandomValues?: (arr: Uint8Array) => Uint8Array } };
    if (g?.crypto?.getRandomValues) {
      const bytes = new Uint8Array(6);
      g.crypto.getRandomValues(bytes);
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      return `turn_${hex}`;
    }
  } catch {
    // fallback below
  }
  const rand = Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, '0');
  return `turn_${Date.now().toString(36)}_${turnCounter.toString(36)}_${rand}`;
}

/**
 * Redact API keys, Bearer tokens, URLs, local file URIs, and overly long text
 * from error messages before logging or diagnostics display.
 */
export function sanitizeErrorForLog(err: unknown, maxLen: number = 96): string {
  let raw = '';
  if (err && typeof err === 'object') {
    const e = err as { code?: unknown; name?: unknown; status?: unknown; message?: unknown };
    const code = typeof e.code === 'string' ? e.code.trim() : '';
    const status = typeof e.status === 'number' ? `HTTP_${e.status}` : '';
    const name = typeof e.name === 'string' && e.name !== 'Error' ? e.name.trim() : '';
    const msg = typeof e.message === 'string' ? e.message : '';
    raw = [code || name, status, msg].filter(Boolean).join(': ') || 'UNKNOWN_ERROR';
  } else if (typeof err === 'string') {
    raw = err;
  } else {
    raw = 'UNKNOWN_ERROR';
  }

  return raw
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._~+/-]{6,}/gi, 'Bearer [REDACTED]')
    .replace(/([?&](?:key|token|auth|api_key)=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/(?:file|content|https?):\/\/[^\s"'<>]+/gi, '[REDACTED_URI]')
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, maxLen) || 'UNKNOWN_ERROR';
}

const ALLOWED_STAGE_KEYS: (keyof DiagnosticStageSpans)[] = [
  'audio_file_validation_ms',
  'audio_encoding_or_upload_preparation_ms',
  'model_capability_discovery_ms',
  'gemini_request_ms',
  'gemini_fallback_or_retry_ms',
  'database_persist_ms',
  'end_to_end_stop_to_result_ms',
];

function boundSafeCode(value: unknown, maxLen: number = 64): string {
  return String(value ?? '').replace(/[\r\n]/g, ' ').trim().slice(0, maxLen);
}

function nonNegInt(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  return Math.max(0, Math.round(value));
}

function sanitizeStages(raw?: DiagnosticStageSpans): DiagnosticStageSpans | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: DiagnosticStageSpans = {};
  let hasAny = false;
  for (const key of ALLOWED_STAGE_KEYS) {
    const val = nonNegInt(raw[key]);
    if (val !== undefined) {
      out[key] = val;
      hasAny = true;
    }
  }
  return hasAny ? out : undefined;
}

function sanitizeUsage(raw?: DiagnosticUsageMetadata): DiagnosticUsageMetadata | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const promptTokenCount = nonNegInt(raw.promptTokenCount);
  const candidatesTokenCount = nonNegInt(raw.candidatesTokenCount);
  const thoughtsTokenCount = nonNegInt(raw.thoughtsTokenCount);
  const totalTokenCount = nonNegInt(raw.totalTokenCount);
  if (
    promptTokenCount === undefined &&
    candidatesTokenCount === undefined &&
    thoughtsTokenCount === undefined &&
    totalTokenCount === undefined
  ) {
    return undefined;
  }
  return {
    promptTokenCount,
    candidatesTokenCount,
    thoughtsTokenCount,
    totalTokenCount,
  };
}

/**
 * Append a strictly non-sensitive, allowlisted diagnostic entry to the 50-entry in-memory ring buffer.
 */
export function appendDiagnostic(entry: DiagnosticEntry): void {
  const sanitized: DiagnosticEntry = {
    timestamp: Number(entry.timestamp) || Date.now(),
    turnId: entry.turnId ? boundSafeCode(entry.turnId, 36) : undefined,
    logicalCallCount: Number(entry.logicalCallCount) || 0,
    httpAttemptCount: Number(entry.httpAttemptCount) || 0,
    generateContentAttempts: nonNegInt(entry.generateContentAttempts),
    discoveryRequests: nonNegInt(entry.discoveryRequests),
    retryCount: Number(entry.retryCount) || 0,
    fallbackCount: nonNegInt(entry.fallbackCount),
    model: boundSafeCode(entry.model || 'unknown', 64),
    status: entry.status ?? null,
    latencyMs: Math.max(0, Math.round(Number(entry.latencyMs) || 0)),
    cacheHit: Boolean(entry.cacheHit),
    cacheSource: entry.cacheSource ? (boundSafeCode(entry.cacheSource, 24) as DiagnosticCacheSource) : undefined,
    backgroundPass: entry.backgroundPass
      ? (boundSafeCode(entry.backgroundPass, 24) as DiagnosticBackgroundPassState)
      : undefined,
    deadlineBudgetMs: nonNegInt(entry.deadlineBudgetMs),
    deadlineRemainingMs: nonNegInt(entry.deadlineRemainingMs),
    sttSource: entry.sttSource ? boundSafeCode(entry.sttSource, 32) : undefined,
    task: entry.task ? (boundSafeCode(entry.task, 40) as DiagnosticTaskLabel) : undefined,
    audioDurationMs: nonNegInt(entry.audioDurationMs),
    audioApproxBytes: nonNegInt(entry.audioApproxBytes),
    stages: sanitizeStages(entry.stages),
    usageMetadata: sanitizeUsage(entry.usageMetadata),
    guardrailWarnings: Array.isArray(entry.guardrailWarnings)
      ? entry.guardrailWarnings.slice(0, 10).map((w) => boundSafeCode(w, 64)).filter(Boolean)
      : undefined,
    errorCategory: entry.errorCategory ? sanitizeErrorForLog(entry.errorCategory, 64) : undefined,
  };

  ringBuffer.push(sanitized);
  if (ringBuffer.length > MAX_DIAGNOSTIC_ENTRIES) {
    ringBuffer.splice(0, ringBuffer.length - MAX_DIAGNOSTIC_ENTRIES);
  }
}

export function getDiagnostics(): DiagnosticEntry[] {
  return ringBuffer.map((e) => ({
    ...e,
    stages: e.stages ? { ...e.stages } : undefined,
    usageMetadata: e.usageMetadata ? { ...e.usageMetadata } : undefined,
    guardrailWarnings: e.guardrailWarnings ? [...e.guardrailWarnings] : undefined,
  }));
}

export function clearDiagnostics(): void {
  ringBuffer.length = 0;
}

export interface DiagnosticsReportMeta {
  platformOs?: string;
  appVersion?: string;
}

/**
 * Format a strictly sanitized plain-text report from in-memory diagnostics.
 * Never includes API keys, Bearer tokens, URLs, file URIs, prompts, or user speech.
 */
export function formatDiagnosticsReport(
  entries: DiagnosticEntry[] = getDiagnostics(),
  meta?: DiagnosticsReportMeta
): string {
  const headerMeta = [
    meta?.platformOs ? `os=${boundSafeCode(meta.platformOs, 16)}` : null,
    meta?.appVersion ? `app=${boundSafeCode(meta.appVersion, 24)}` : null,
  ]
    .filter(Boolean)
    .join(' ');
  const metaSuffix = headerMeta ? ` [${headerMeta}]` : '';
  if (!entries || entries.length === 0) {
    return `DaiDai Cloud-Only Diagnostics Report${metaSuffix}: no events recorded.`;
  }
  const lines = [`DaiDai Cloud-Only Diagnostics Report (${entries.length} events)${metaSuffix}`];
  for (const d of entries.slice(-25).reverse()) {
    const iso = new Date(d.timestamp).toISOString();
    const parts = [
      iso,
      d.turnId ? `turn=${d.turnId}` : null,
      d.task || 'other',
      `model=${d.model}`,
      `status=${d.status ?? '-'}`,
      `latencyMs=${d.latencyMs}`,
      `calls=${d.logicalCallCount}/${d.httpAttemptCount}`,
      d.generateContentAttempts !== undefined ? `genCalls=${d.generateContentAttempts}` : null,
      d.discoveryRequests !== undefined ? `discovery=${d.discoveryRequests}` : null,
      `retry=${d.retryCount}`,
      d.fallbackCount !== undefined ? `fallback=${d.fallbackCount}` : null,
    ].filter((p): p is string => Boolean(p));
    if (d.cacheHit) parts.push('cacheHit=true');
    if (d.cacheSource) parts.push(`cacheSource=${d.cacheSource}`);
    if (d.backgroundPass) parts.push(`bgPass=${d.backgroundPass}`);
    if (d.deadlineBudgetMs !== undefined) parts.push(`budgetMs=${d.deadlineBudgetMs}`);
    if (d.deadlineRemainingMs !== undefined) parts.push(`remMs=${d.deadlineRemainingMs}`);
    if (d.sttSource) parts.push(`sttSource=${d.sttSource}`);
    if (d.audioDurationMs !== undefined) parts.push(`audioMs=${d.audioDurationMs}`);
    if (d.audioApproxBytes !== undefined) parts.push(`audioBytes=${d.audioApproxBytes}`);
    if (d.stages) {
      const stageSummary = Object.entries(d.stages)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => `${k}:${v}`)
        .join(',');
      if (stageSummary) parts.push(`stages={${stageSummary}}`);
    }
    if (d.usageMetadata?.totalTokenCount !== undefined) {
      parts.push(`tokens=${d.usageMetadata.totalTokenCount}`);
    }
    if (d.errorCategory) parts.push(`err=${d.errorCategory}`);
    if (d.guardrailWarnings && d.guardrailWarnings.length > 0) {
      parts.push(`warn=${d.guardrailWarnings.join('|')}`);
    }
    lines.push(parts.join(' | '));
  }
  return lines.join('\n');
}
