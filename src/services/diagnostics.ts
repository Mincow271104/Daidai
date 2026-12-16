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
  | 'ai_chat_flash'
  | 'ai_chat_reasoning'
  | 'field_term_suggestions'
  | 'word_context'
  | 'topic_classification'
  | 'chunk_analysis'
  | 'dialogue_generation'
  | 'quest_generation'
  | 'other';

export interface DiagnosticStageSpans {
  audio_file_validation_ms?: number;
  audio_encoding_or_upload_preparation_ms?: number;
  model_capability_discovery_ms?: number;
  gemini_request_ms?: number;
  gemini_fallback_or_retry_ms?: number;
  parse_validation_ms?: number;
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

const ALLOWLISTED_TASKS = new Set<DiagnosticTaskLabel>([
  'audio_stt_baseline',
  'audio_translation_baseline',
  'audio_study_single_call',
  'audio_conversation_single_call',
  'background_enrichment',
  'ai_chat_voice_stt',
  'text_analysis',
  'text_translation',
  'ai_chat',
  'ai_chat_flash',
  'ai_chat_reasoning',
  'field_term_suggestions',
  'word_context',
  'topic_classification',
  'chunk_analysis',
  'dialogue_generation',
  'quest_generation',
  'other',
]);

const ALLOWLISTED_CACHE_SOURCES = new Set<DiagnosticCacheSource>([
  'offline_phrasebook',
  'exact_cache',
  'none',
]);

const ALLOWLISTED_BG_STATES = new Set<DiagnosticBackgroundPassState>([
  'off',
  'skipped_one_call',
  'scheduled',
  'completed',
  'failed',
  'cancelled',
]);

const ALLOWLISTED_STT_SOURCES = new Set<string>(['gemini', 'offline', 'local', 'unknown']);

const ALLOWLISTED_ERROR_CODES = new Set<string>([
  'DEADLINE_EXCEEDED',
  'REQUEST_ABORTED',
  'API_MISSING_KEY',
  'SECURESTORE_UNAVAILABLE',
  'NETWORK_OFFLINE',
  'MODELS_BUSY',
  'HTTP_400',
  'HTTP_401',
  'HTTP_403',
  'HTTP_429_BILLING',
  'HTTP_429_QUOTA',
  'INVALID_AI_CHAT_RESPONSE',
  'INVALID_TRANSLATION_RESPONSE',
  'SUGGEST_TERMS_INVALID',
  'SUGGEST_TERMS_ALL_INVALID',
  'MAX_TOKENS_TRUNCATION',
  'NO_SPEECH_DETECTED',
  'EMPTY_INPUT',
  'AI_CHAT_ERROR',
  'REC_PERMISSION_DENIED',
  'REC_START_FAILED',
  'REC_STOP_FAILED',
  'REC_TOO_SHORT',
  'REC_FILE_MISSING',
  'REC_FILE_EMPTY',
  'REC_PREPARATION_FAILED',
  'REC_MEDIA_RESET',
  'REC_INACTIVE',
  'JSON_PARSE_ERROR',
  'UNKNOWN_ERROR',
]);

const ALLOWLISTED_ERROR_NAMES = new Set<string>([
  'AbortError',
  'TypeError',
  'SyntaxError',
  'RangeError',
  'TimeoutError',
]);

const ALLOWLISTED_ERROR_CATEGORIES = new Set<string>([
  'aborted',
  'deadline_exceeded',
  'network_failure',
  'http_429_short_lived_rpm',
  'http_429_project_wide',
  'http_429_billing_or_tier',
  'http_429_ambiguous',
  'timeout',
  'overload_503',
  'rate_limit_429',
  'auth_error',
  'bad_request',
  'validation_failed',
  'vocab_term_validation',
  'max_tokens_truncation',
  'truncation_recovery',
  'parse_error',
  'unknown_error',
]);

const ALLOWLISTED_GUARDRAIL_WARNINGS = new Set<string>([
  'tw_contains_possible_simplified_characters',
  'natural_tw_contains_possible_simplified_characters',
  'missing_pinyin_for_chinese_output',
  'missing_natural_pinyin_for_chinese_output',
  'pinyin_syllable_count_heuristic_mismatch',
  'mainland_lexical_ruanjian_prefer_ruanti',
  'mainland_lexical_chongdianbao_prefer_xingdongdianyuan',
  'mainland_lexical_youpan_prefer_suishendie',
  'mainland_lexical_gongjiao_prefer_gongche',
  'mainland_lexical_dache_prefer_dajichengche',
  'mainland_lexical_shipin_prefer_yingpian',
  'mainland_lexical_xinxi_prefer_xunxi',
  'mainland_lexical_yinhangka_prefer_jinrongka_or_tikuanka',
]);

const SAFE_MODEL_ID_RE = /^(?:gemini-[a-z0-9._-]{1,48}|offline_phrasebook|exact_cache|discovery|exhausted|unknown)$/i;
const SAFE_TURN_ID_RE = /^turn_[a-z0-9_]{4,32}$/i;

function allowlistModel(value: unknown): string {
  const s = boundSafeCode(value, 64);
  return SAFE_MODEL_ID_RE.test(s) ? s : 'unknown';
}

function allowlistErrorCategory(value: unknown): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const s = boundSafeCode(value, 64);
  if (ALLOWLISTED_ERROR_CATEGORIES.has(s) || /^http_\d{3}$/.test(s)) {
    return s;
  }
  return sanitizeErrorForLog(s);
}

/**
 * Strict allowlist error sanitizer for logs and diagnostics.
 * Emits ONLY known internal error codes, HTTP status codes, or fixed error names.
 * Never preserves arbitrary Error.message text, raw strings, URLs, URIs, or secrets.
 */
export function sanitizeErrorForLog(err: unknown): string {
  if (err && typeof err === 'object') {
    const e = err as { code?: unknown; name?: unknown; status?: unknown };
    const parts: string[] = [];
    if (typeof e.code === 'string') {
      const code = e.code.trim();
      if (ALLOWLISTED_ERROR_CODES.has(code) || /^HTTP_\d{3}$/.test(code)) {
        parts.push(code);
      }
    }
    if (typeof e.status === 'number' && Number.isInteger(e.status) && e.status >= 100 && e.status <= 599) {
      const statusTag = `HTTP_${e.status}`;
      if (!parts.includes(statusTag)) {
        parts.push(statusTag);
      }
    }
    if (parts.length > 0) {
      return parts.join(':');
    }
    if (typeof e.name === 'string') {
      const name = e.name.trim();
      if (ALLOWLISTED_ERROR_NAMES.has(name)) {
        return name;
      }
    }
    return 'UNKNOWN_ERROR';
  }
  if (typeof err === 'string') {
    const s = err.trim();
    if (ALLOWLISTED_ERROR_CODES.has(s) || ALLOWLISTED_ERROR_CATEGORIES.has(s) || /^HTTP_\d{3}$/i.test(s)) {
      return s;
    }
  }
  return 'UNKNOWN_ERROR';
}

const ALLOWED_STAGE_KEYS: (keyof DiagnosticStageSpans)[] = [
  'audio_file_validation_ms',
  'audio_encoding_or_upload_preparation_ms',
  'model_capability_discovery_ms',
  'gemini_request_ms',
  'gemini_fallback_or_retry_ms',
  'parse_validation_ms',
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
    turnId: entry.turnId && SAFE_TURN_ID_RE.test(String(entry.turnId)) ? String(entry.turnId) : undefined,
    logicalCallCount: nonNegInt(entry.logicalCallCount) ?? 0,
    httpAttemptCount: nonNegInt(entry.httpAttemptCount) ?? 0,
    generateContentAttempts: nonNegInt(entry.generateContentAttempts),
    discoveryRequests: nonNegInt(entry.discoveryRequests),
    retryCount: nonNegInt(entry.retryCount) ?? 0,
    fallbackCount: nonNegInt(entry.fallbackCount),
    model: allowlistModel(entry.model),
    status:
      typeof entry.status === 'number' && Number.isInteger(entry.status) && entry.status >= 100 && entry.status <= 599
        ? entry.status
        : null,
    latencyMs: Math.max(0, Math.round(Number(entry.latencyMs) || 0)),
    cacheHit: Boolean(entry.cacheHit),
    cacheSource: entry.cacheSource && ALLOWLISTED_CACHE_SOURCES.has(entry.cacheSource) ? entry.cacheSource : undefined,
    backgroundPass:
      entry.backgroundPass && ALLOWLISTED_BG_STATES.has(entry.backgroundPass)
        ? entry.backgroundPass
        : undefined,
    deadlineBudgetMs: nonNegInt(entry.deadlineBudgetMs),
    deadlineRemainingMs: nonNegInt(entry.deadlineRemainingMs),
    sttSource: entry.sttSource && ALLOWLISTED_STT_SOURCES.has(entry.sttSource) ? entry.sttSource : undefined,
    task: entry.task && ALLOWLISTED_TASKS.has(entry.task) ? entry.task : undefined,
    audioDurationMs: nonNegInt(entry.audioDurationMs),
    audioApproxBytes: nonNegInt(entry.audioApproxBytes),
    stages: sanitizeStages(entry.stages),
    usageMetadata: sanitizeUsage(entry.usageMetadata),
    guardrailWarnings: Array.isArray(entry.guardrailWarnings)
      ? entry.guardrailWarnings
          .slice(0, 14)
          .map((w) => boundSafeCode(w, 64))
          .filter(
            (w) =>
              ALLOWLISTED_GUARDRAIL_WARNINGS.has(w) ||
              /^dropped_invalid_terms:\d+$/.test(w) ||
              /^valid_terms:\d+$/.test(w) ||
              /^validation_err_(missing_original_term|missing_tw_traditional|invalid_pinyin_type|invalid_vi_type|term_must_be_object|invalid_root|truncation_incomplete):\d+$/.test(
                w
              ) ||
              /^finish_reason:[A-Z_]{1,24}$/.test(w) ||
              /^recovery:(attempted|succeeded|failed|partial_kept)$/.test(w) ||
              w === 'partial_reasoning:true' ||
              /^pass2_reason:[A-Z0-9_]{1,32}$/.test(w)
          )
      : undefined,
    errorCategory: allowlistErrorCategory(entry.errorCategory),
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
