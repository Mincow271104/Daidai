import * as FileSystem from 'expo-file-system/legacy';
import {
  AIAnalysisResult,
  AITerm,
  AISentenceItem,
  AIQuest,
  ChunkAnalysisItem,
  DialogueTurn,
  DialogueTurnResponse,
  VocabularyItem,
  WordContextExplanation,
  SituationalPhraseResult,
  AiChatFeedback,
  PhraseRole,
} from '../types';
import { resolvePhraseRole, extractValidPhraseRole } from '../utils/aiChatUi';
import { buildOptions, buildOptionsWithMeta, buildOptionsWithPinyin, OptionWithMeta, shuffle } from '../utils/shuffle';
import { getField } from '../constants/fields';
import { getTopic } from '../constants/topics';
import { cleanChineseText, splitPinyinIntoSyllables, normalizeSearchText } from '../utils/similarity';
import {
  getCache,
  setCache,
  deleteCacheByPrefix,
  getFuzzyCache,
  setFuzzyCache,
  findOfflinePhraseFuzzy,
  findOfflinePhraseChinese,
  getLegacySqlApiKeys,
  clearLegacySqlApiKeys,
  getAudioOneCallEnabled,
  getOtherVietnameseMeanings,
  getOtherSentences,
  getSentenceChunksPool,
  getAllVocabulary,
  getPhraseCorrections,
  lookupLocalVocabulary,
  getUserTopics,
} from '../database/repository';
import {
  loadAndMigrateGeminiKeys,
  getLastSecureStoreError,
} from './secureKeys';
import {
  executeGeminiJsonPost,
  getGeminiHttpDiagnostics,
} from './geminiTransport';
import { validateTaiwanOutput, normalizeSafeTraditionalCjk } from './guardrails';
import {
  validateTranslationResponse,
  validateAiChatResponse,
  validateAiQuest,
  validateVocabTerm,
  validateDialogueTurnResponse,
  sanitizeParentheticalHanziFromPinyin,
} from './validators';
import {
  SpeechRegister,
  ContextTurnInput,
  isContextDependentUtterance,
  selectEligibleContextTurns,
  buildContextFingerprint,
  buildInstantCacheKey,
} from './conversationContext';
import { AppLanguage } from '../i18n/types';
import { resolveAppLanguage } from '../i18n/locale';
import { getRuntimeAppLanguage } from '../i18n/runtime';
import { translate } from '../i18n';
import {
  getDefaultSystemInstruction,
  CHINESE_SPEECH_SYSTEM_INSTRUCTION,
  buildTranscribeSpeechInstruction,
  buildProcessAudioSpeechPrompt,
  buildProcessAudioOneCallPrompt,
  buildConversationAudioOneCallPrompt,
  buildAnalyzeTextPrompt,
  buildAnalyzeChunksPrompt,
  buildWordContextPrompt,
  buildClassifyTopicPrompt,
  buildAiChatHistorySection,
  buildAiChatFeedbackSection,
  buildAiChatFlashSystem,
  buildAiChatFlashUserPrompt,
  buildAiChatReasoningPass1System,
  buildAiChatReasoningPass1Prompt,
  buildAiChatReasoningPass2System,
  buildAiChatReasoningPass2Prompt,
  buildInstantTranslationPrompt,
  buildBackgroundPass2Prompt,
  buildFullDialogueScenarioPrompt,
  buildDialogueTurnPrompt,
  buildDistractorsPrompt,
  buildSuggestTermsPrompt,
} from './aiPrompts';
import { rankPhraseCorrections } from './feedbackRelevance';
import {
  getAvailableModelsForKey,
  invalidateModelCapabilitiesCache,
  setDefaultPersistentCapabilityStore,
} from './modelCapabilities';
import {
  appendDiagnostic,
  DiagnosticBackgroundPassState,
  DiagnosticStageSpans,
  DiagnosticTaskLabel,
  DiagnosticUsageMetadata,
  generateOpaqueTurnId,
  sanitizeErrorForLog,
} from './diagnostics';
import {
  shuffleReorderChunks,
  buildSelfCheckQuest,
  isUsableEnglishPrompt,
  getTrustedLocalEnglishGloss,
} from './offlineQuiz';
import {
  initializeQuotaLedger,
  recordGeminiRequest,
  recordGemini429,
  checkAndNotifyLastKeyQuota,
  getKeyQuotaInfo,
  isLastAvailableKey,
  KeyQuotaInfo,
  GEMINI_RPM_LIMIT,
  GEMINI_RPD_LIMIT,
  getNextPacificMidnight,
} from './quotaTracker';

export {
  getKeyQuotaInfo,
  isLastAvailableKey,
  KeyQuotaInfo,
  GEMINI_RPM_LIMIT,
  GEMINI_RPD_LIMIT,
  getNextPacificMidnight,
  getGeminiHttpDiagnostics,
};

// ─── Cấu hình API Keys & Xoay tua khi hết Quota (SecureStore BYOK) ───────────
let customUserKeys: string[] = [];
let keyInitPromise: Promise<void> | null = null;
let geminiFetchOverrideForTest: typeof fetch | undefined = undefined;

function snapshotLang(explicit?: AppLanguage): AppLanguage {
  return resolveAppLanguage(explicit ?? getRuntimeAppLanguage());
}

function taggedError(
  message: string,
  code: string,
  extra?: Record<string, unknown>
): Error {
  return Object.assign(new Error(message), { code, ...extra });
}

export function setGeminiFetchOverrideForTest(fetchFn?: typeof fetch): void {
  geminiFetchOverrideForTest = fetchFn;
}

export function setCustomUserKeys(keys: string[]): void {
  customUserKeys = keys.map((k) => k.trim()).filter(Boolean);
  invalidateModelCapabilitiesCache();
  console.log(`[Gemini] Đã nạp ${customUserKeys.length} API Key từ bộ nhớ an toàn`);
}

const CAP_CACHE_PREFIX = 'cap_models:v1:';

const persistentCapabilityStore = {
  async load(fp: string): Promise<{ models: string[]; expiresAt: number } | null> {
    try {
      const raw = await getCache(`${CAP_CACHE_PREFIX}${fp}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed === 'object' &&
        Array.isArray(parsed.models) &&
        typeof parsed.expiresAt === 'number' &&
        parsed.expiresAt > Date.now()
      ) {
        return { models: parsed.models, expiresAt: parsed.expiresAt };
      }
      return null;
    } catch {
      return null;
    }
  },
  async save(fp: string, entry: { models: string[]; expiresAt: number }): Promise<void> {
    try {
      await setCache(
        `${CAP_CACHE_PREFIX}${fp}`,
        JSON.stringify({ models: entry.models, expiresAt: entry.expiresAt })
      );
    } catch {
      // ignore if DB not yet initialized
    }
  },
  async clear(fp?: string): Promise<void> {
    try {
      if (!fp) {
        await deleteCacheByPrefix(CAP_CACHE_PREFIX);
        return;
      }
      await setCache(`${CAP_CACHE_PREFIX}${fp}`, JSON.stringify({ models: [], expiresAt: 0 }));
    } catch {
      // ignore
    }
  },
};

export function ensureGeminiKeysInitialized(): Promise<void> {
  if (!keyInitPromise) {
    setDefaultPersistentCapabilityStore(persistentCapabilityStore);
    keyInitPromise = (async () => {
      const res = await loadAndMigrateGeminiKeys({
        getLegacyKeys: getLegacySqlApiKeys,
        clearLegacyKeys: clearLegacySqlApiKeys,
      });
      setCustomUserKeys(res.keys);
      await initializeQuotaLedger(res.keys).catch(() => {});
    })().catch((err) => {
      console.warn('[Gemini] SecureStore initialization warning:', sanitizeErrorForLog(err));
    });
  }
  return keyInitPromise;
}

export function getGeminiKeys(): string[] {
  return Array.from(new Set(customUserKeys));
}

let currentKeyIndex = 0;

export function getActiveGeminiKey(): string {
  const keys = getGeminiKeys();
  if (keys.length === 0) return '';
  return keys[currentKeyIndex % keys.length];
}

export function rotateGeminiKey(): string {
  const keys = getGeminiKeys();
  if (keys.length <= 1) return getActiveGeminiKey();
  currentKeyIndex = (currentKeyIndex + 1) % keys.length;
  console.log(`[Gemini] 🔄 Đã tự động đổi sang API Key #${(currentKeyIndex % keys.length) + 1}/${keys.length}`);
  return getActiveGeminiKey();
}

export interface KeyValidationResult {
  valid: boolean;
  reason: string;
}

/**
 * Kiểm tra ngầm xem một Gemini API Key có hoạt động và hợp lệ không
 */
export async function testGeminiApiKey(
  key: string,
  appLanguage?: AppLanguage
): Promise<KeyValidationResult> {
  const reqLang = snapshotLang(appLanguage);
  const trimmed = key.trim();
  if (!trimmed) {
    return { valid: false, reason: translate(reqLang, 'services.keyEmpty') };
  }

  // Chặn nếu chuỗi có chứa khoảng trắng (như dán nhầm câu văn bản)
  if (/\s/.test(trimmed)) {
    return {
      valid: false,
      reason: translate(reqLang, 'services.keyWhitespace'),
    };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);
    const res = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1',
      {
        method: 'GET',
        headers: {
          'x-goog-api-key': trimmed,
        },
        signal: controller.signal,
      }
    );
    clearTimeout(timeout);

    if (res.status === 200) {
      return { valid: true, reason: translate(reqLang, 'services.keyValid') };
    }

    if (res.status === 400 || res.status === 403) {
      const data: any = await res.json().catch(() => ({}));
      const errReason = data?.error?.details?.[0]?.reason || data?.error?.status;
      if (errReason === 'API_KEY_INVALID') {
        return { valid: false, reason: translate(reqLang, 'services.keyInvalid') };
      }
      return { valid: false, reason: translate(reqLang, 'services.keyForbidden') };
    }

    if (res.status === 429) {
      return { valid: true, reason: translate(reqLang, 'services.keyValidRateLimited') };
    }

    return {
      valid: false,
      reason: translate(reqLang, 'services.keyServerStatus', { status: res.status }),
    };
  } catch (err: any) {
    if (err.name === 'AbortError') {
      return { valid: false, reason: translate(reqLang, 'services.keyTimeout') };
    }
    const msg = String(err?.message || '');
    if (msg.includes('Network request failed') || msg.includes('Failed to fetch')) {
      return { valid: false, reason: translate(reqLang, 'services.keyNoInternet') };
    }
    return { valid: false, reason: translate(reqLang, 'services.keyCheckFailed') };
  }
}

export interface GeminiModelCatalogEntry {
  id: string;
  lifecycle: 'ga' | 'alias' | 'preview' | 'experimental' | 'deprecated';
  officialFreeTier: boolean;
  apiSurface: 'generateContent' | 'other';
  retiredOrRestricted?: boolean;
  verifiedAt: string;
  lastSmokeTest?: { date: string; status: number | 'NET_ERR'; ok: boolean };
}

/**
 * Authoritative Free-Tier model metadata verified 2026-12-10 against official
 * Google Gemini API docs & live smoke tests (kept separate from runtime models.list).
 */
export const GEMINI_FREE_TIER_MODEL_CATALOG: readonly GeminiModelCatalogEntry[] = [
  { id: 'gemini-3.5-flash-lite', lifecycle: 'ga', officialFreeTier: true, apiSurface: 'generateContent', verifiedAt: '2026-12-10', lastSmokeTest: { date: '2026-12-10', status: 200, ok: true } },
  { id: 'gemini-flash-lite-latest', lifecycle: 'alias', officialFreeTier: true, apiSurface: 'generateContent', verifiedAt: '2026-12-10', lastSmokeTest: { date: '2026-12-10', status: 200, ok: true } },
  { id: 'gemini-3.6-flash', lifecycle: 'ga', officialFreeTier: true, apiSurface: 'generateContent', verifiedAt: '2026-12-10', lastSmokeTest: { date: '2026-12-10', status: 200, ok: true } },
  { id: 'gemini-4-hydrogen', lifecycle: 'ga', officialFreeTier: true, apiSurface: 'generateContent', verifiedAt: '2026-12-10', lastSmokeTest: { date: '2026-12-10', status: 200, ok: true } },
  { id: 'gemini-3.5-flash', lifecycle: 'ga', officialFreeTier: true, apiSurface: 'generateContent', verifiedAt: '2026-12-10', lastSmokeTest: { date: '2026-12-10', status: 200, ok: true } },
  { id: 'gemini-3.1-flash-lite', lifecycle: 'ga', officialFreeTier: true, apiSurface: 'generateContent', verifiedAt: '2026-12-10', lastSmokeTest: { date: '2026-12-10', status: 503, ok: false } },
  { id: 'gemini-3.8-flash', lifecycle: 'ga', officialFreeTier: true, apiSurface: 'generateContent', verifiedAt: '2026-12-10', lastSmokeTest: { date: '2026-12-10', status: 200, ok: true } },
  { id: 'gemini-3.7-flash', lifecycle: 'ga', officialFreeTier: true, apiSurface: 'generateContent', verifiedAt: '2026-12-10', lastSmokeTest: { date: '2026-12-10', status: 503, ok: false } },
  { id: 'gemini-flash-latest', lifecycle: 'alias', officialFreeTier: true, apiSurface: 'generateContent', verifiedAt: '2026-12-10', lastSmokeTest: { date: '2026-12-10', status: 503, ok: false } },
  { id: 'gemini-3-flash-preview', lifecycle: 'preview', officialFreeTier: true, apiSurface: 'generateContent', verifiedAt: '2026-12-10' },
  { id: 'gemini-4-carbon', lifecycle: 'ga', officialFreeTier: false, apiSurface: 'generateContent', verifiedAt: '2026-12-10' },
  { id: 'gemini-2.5-flash-lite', lifecycle: 'deprecated', officialFreeTier: true, apiSurface: 'generateContent', retiredOrRestricted: true, verifiedAt: '2026-12-10', lastSmokeTest: { date: '2026-12-10', status: 404, ok: false } },
  { id: 'gemini-2.5-flash', lifecycle: 'deprecated', officialFreeTier: false, apiSurface: 'generateContent', retiredOrRestricted: true, verifiedAt: '2026-12-10' },
];

const CATALOG_BY_ID = new Map(GEMINI_FREE_TIER_MODEL_CATALOG.map((e) => [e.id, e]));

export function isEligibleDefaultGeminiModel(modelId: string): boolean {
  const entry = CATALOG_BY_ID.get(modelId);
  if (!entry) return false;
  return (
    entry.officialFreeTier &&
    entry.apiSurface === 'generateContent' &&
    !entry.retiredOrRestricted &&
    (entry.lifecycle === 'ga' || entry.lifecycle === 'alias')
  );
}

export function selectAuthoritativeModelPool(candidates: readonly string[]): string[] {
  return Array.from(new Set(candidates.filter((id) => isEligibleDefaultGeminiModel(id))));
}

const AUTHORITATIVE_DEFAULT_MODELS: readonly string[] = [
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.6-flash',
  'gemini-4-hydrogen',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-3.8-flash',
  'gemini-3.7-flash',
  'gemini-flash-latest',
];

const MODEL_POOL: string[] = selectAuthoritativeModelPool([
  ...(process.env.EXPO_PUBLIC_GEMINI_MODEL ? [process.env.EXPO_PUBLIC_GEMINI_MODEL] : []),
  ...AUTHORITATIVE_DEFAULT_MODELS,
]);

// Authoritative AI Chat fallback pool: fast GA Flash-Lite primary + verified GA Flash/Hydrogen fallbacks
export const AI_CHAT_MODELS: string[] = selectAuthoritativeModelPool([
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.1-flash-lite',
  'gemini-3.6-flash',
  'gemini-4-hydrogen',
  'gemini-3.5-flash',
  'gemini-3.8-flash',
]);

export type ThinkingLevel = 'minimal' | 'low' | 'medium' | 'high';

export interface GeminiTaskProfile {
  name:
    | 'AUDIO_STT'
    | 'AUDIO_TO_TRANSLATION'
    | 'TEXT_TRANSLATION'
    | 'BACKGROUND_ENRICHMENT'
    | 'FIELD_TERM_SUGGESTIONS'
    | 'LIGHTWEIGHT_LOOKUP'
    | 'ROLEPLAY_GENERATION'
    | 'AI_CHAT'
    | 'AI_CHAT_REASONING';
  models: string[];
  thinkingLevel?: ThinkingLevel;
  timeoutMs: number;
  totalBudgetMs: number;
  maxAttempts: number;
}

/**
 * Explicit task-specific Cloud routing profiles separating latency-sensitive audio/translation,
 * Field suggestions, lightweight lookups, roleplay generation, and Flash/Reasoning chat.
 */
export const GEMINI_TASK_PROFILES: Record<GeminiTaskProfile['name'], GeminiTaskProfile> = {
  AUDIO_STT: {
    name: 'AUDIO_STT',
    models: selectAuthoritativeModelPool([
      ...(process.env.EXPO_PUBLIC_GEMINI_MODEL ? [process.env.EXPO_PUBLIC_GEMINI_MODEL] : []),
      'gemini-3.5-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-3.1-flash-lite',
      'gemini-3.6-flash',
      'gemini-3.8-flash',
    ]),
    thinkingLevel: 'minimal',
    timeoutMs: 12_000,
    totalBudgetMs: 18_000,
    maxAttempts: 4,
  },
  AUDIO_TO_TRANSLATION: {
    name: 'AUDIO_TO_TRANSLATION',
    models: selectAuthoritativeModelPool([
      ...(process.env.EXPO_PUBLIC_GEMINI_MODEL ? [process.env.EXPO_PUBLIC_GEMINI_MODEL] : []),
      'gemini-3.5-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-3.1-flash-lite',
      'gemini-3.6-flash',
      'gemini-3.8-flash',
      'gemini-4-hydrogen',
    ]),
    thinkingLevel: 'minimal',
    timeoutMs: 14_000,
    totalBudgetMs: 22_000,
    maxAttempts: 4,
  },
  TEXT_TRANSLATION: {
    name: 'TEXT_TRANSLATION',
    models: selectAuthoritativeModelPool([
      ...(process.env.EXPO_PUBLIC_GEMINI_MODEL ? [process.env.EXPO_PUBLIC_GEMINI_MODEL] : []),
      'gemini-3.5-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-3.1-flash-lite',
      'gemini-3.6-flash',
      'gemini-3.8-flash',
    ]),
    thinkingLevel: 'minimal',
    timeoutMs: 11_000,
    totalBudgetMs: 16_000,
    maxAttempts: 4,
  },
  BACKGROUND_ENRICHMENT: {
    name: 'BACKGROUND_ENRICHMENT',
    models: selectAuthoritativeModelPool([
      'gemini-3.5-flash-lite',
      'gemini-3.6-flash',
    ]),
    thinkingLevel: 'minimal',
    timeoutMs: 11_000,
    totalBudgetMs: 14_000,
    maxAttempts: 3,
  },
  FIELD_TERM_SUGGESTIONS: {
    name: 'FIELD_TERM_SUGGESTIONS',
    models: selectAuthoritativeModelPool([
      ...(process.env.EXPO_PUBLIC_GEMINI_MODEL ? [process.env.EXPO_PUBLIC_GEMINI_MODEL] : []),
      'gemini-3.5-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-3.1-flash-lite',
      'gemini-3.6-flash',
      'gemini-3.8-flash',
    ]),
    thinkingLevel: 'minimal',
    timeoutMs: 9_000,
    totalBudgetMs: 14_000,
    maxAttempts: 4,
  },
  LIGHTWEIGHT_LOOKUP: {
    name: 'LIGHTWEIGHT_LOOKUP',
    models: selectAuthoritativeModelPool([
      ...(process.env.EXPO_PUBLIC_GEMINI_MODEL ? [process.env.EXPO_PUBLIC_GEMINI_MODEL] : []),
      'gemini-3.5-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-3.1-flash-lite',
      'gemini-3.6-flash',
      'gemini-3.8-flash',
    ]),
    thinkingLevel: 'minimal',
    timeoutMs: 9_000,
    totalBudgetMs: 14_000,
    maxAttempts: 4,
  },
  ROLEPLAY_GENERATION: {
    name: 'ROLEPLAY_GENERATION',
    models: selectAuthoritativeModelPool([
      ...(process.env.EXPO_PUBLIC_GEMINI_MODEL ? [process.env.EXPO_PUBLIC_GEMINI_MODEL] : []),
      'gemini-3.5-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-3.1-flash-lite',
      'gemini-3.6-flash',
      'gemini-3.8-flash',
      'gemini-4-hydrogen',
    ]),
    thinkingLevel: 'minimal',
    timeoutMs: 12_000,
    totalBudgetMs: 18_000,
    maxAttempts: 4,
  },
  AI_CHAT: {
    name: 'AI_CHAT',
    models: AI_CHAT_MODELS,
    thinkingLevel: 'minimal',
    timeoutMs: 12_000,
    totalBudgetMs: 20_000,
    maxAttempts: 5,
  },
  AI_CHAT_REASONING: {
    name: 'AI_CHAT_REASONING',
    models: AI_CHAT_MODELS,
    thinkingLevel: 'low',
    timeoutMs: 16_000,
    totalBudgetMs: 36_000,
    maxAttempts: 6,
  },
};

/**
 * Map requested thinking level to a value officially supported by the target model.
 * Prevents HTTP 400 round-trips on models like gemini-3.8-flash / gemini-4-hydrogen
 * that reject `minimal` (official docs: low/medium/high only) and omits thinking on
 * dedicated transcribe models.
 */
export function resolveSupportedThinkingLevel(
  model: string,
  requested?: ThinkingLevel
): ThinkingLevel | undefined {
  if (!requested) return undefined;
  const id = model.trim().toLowerCase();
  if (id.includes('transcribe')) return undefined;
  if (id.startsWith('gemini-3.8-flash') || id.startsWith('gemini-4-')) {
    return requested === 'minimal' ? 'low' : requested;
  }
  if (
    id.startsWith('gemini-3.5-flash-lite') ||
    id.startsWith('gemini-3.6-flash') ||
    id.startsWith('gemini-3.1-flash-lite') ||
    id.startsWith('gemini-3-flash') ||
    id.startsWith('gemini-flash-lite')
  ) {
    return requested;
  }
  return requested === 'minimal' ? 'low' : requested;
}

function shouldAttachDeprecatedTemperature(model: string): boolean {
  const id = model.trim().toLowerCase();
  // Sampling params (temperature/top_p/top_k) are deprecated starting Gemini 3.5 Flash-Lite / 3.6+ and Gemini 4
  if (
    id.startsWith('gemini-3.5-') ||
    id.startsWith('gemini-3.6-') ||
    id.startsWith('gemini-3.7-') ||
    id.startsWith('gemini-3.8-') ||
    id.startsWith('gemini-4-') ||
    id.startsWith('gemini-flash-')
  ) {
    return false;
  }
  return true;
}

function extractUsageMetadata(data: any): DiagnosticUsageMetadata | undefined {
  const u = data?.usageMetadata;
  if (!u || typeof u !== 'object') return undefined;
  const promptTokenCount = typeof u.promptTokenCount === 'number' ? u.promptTokenCount : undefined;
  const candidatesTokenCount = typeof u.candidatesTokenCount === 'number' ? u.candidatesTokenCount : undefined;
  const thoughtsTokenCount = typeof u.thoughtsTokenCount === 'number' ? u.thoughtsTokenCount : undefined;
  const totalTokenCount = typeof u.totalTokenCount === 'number' ? u.totalTokenCount : undefined;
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

const FALLBACK_OVERLOAD_STATUSES = new Set([404, 500, 502, 503, 504]);
const MODEL_COOLDOWN_MS = 60_000;
const modelCooldownUntil = new Map<string, number>();

export function clearModelCooldownsForTest(): void {
  modelCooldownUntil.clear();
}

export function getModelCooldownRemainingMs(model: string, nowMs = Date.now()): number {
  const until = modelCooldownUntil.get(model) ?? 0;
  return until > nowMs ? until - nowMs : 0;
}

function markModelCooldown(model: string, durationMs = MODEL_COOLDOWN_MS, nowMs = Date.now()): void {
  modelCooldownUntil.set(model, nowMs + Math.max(1000, durationMs));
}

export function orderModelsByCooldown(models: readonly string[], nowMs = Date.now()): string[] {
  const ready: string[] = [];
  const cooling: string[] = [];
  const seen = new Set<string>();
  for (const m of models) {
    if (!m || seen.has(m)) continue;
    seen.add(m);
    const until = modelCooldownUntil.get(m) ?? 0;
    if (until > nowMs) {
      cooling.push(m);
    } else {
      if (until > 0) modelCooldownUntil.delete(m);
      ready.push(m);
    }
  }
  return [...ready, ...cooling];
}

export type Quota429Scope =
  | 'billing_or_tier'
  | 'project_wide'
  | 'model_specific'
  | 'short_lived_rpm'
  | 'ambiguous';

export interface Quota429Classification {
  scope: Quota429Scope;
  retryAfterMs: number | null;
}

function parseProtoDurationMs(raw: unknown): number | null {
  if (typeof raw !== 'string') return null;
  const m = raw.trim().match(/^(\d+(?:\.\d+)?)s$/i);
  if (!m) return null;
  const sec = Number(m[1]);
  return Number.isFinite(sec) && sec >= 0 ? Math.round(sec * 1000) : null;
}

export function classifyGemini429(bodyText: string, headerRetryAfterMs: number | null): Quota429Classification {
  let parsed: any = null;
  try {
    parsed = JSON.parse(bodyText);
  } catch {
    parsed = null;
  }

  const errObj = parsed?.error ?? parsed ?? {};
  const details: any[] = Array.isArray(errObj?.details) ? errObj.details : [];
  let retryAfterMs = headerRetryAfterMs;

  for (const d of details) {
    if (retryAfterMs === null && typeof d?.retryDelay === 'string') {
      retryAfterMs = parseProtoDurationMs(d.retryDelay);
    }
  }

  const msg = String(errObj?.message ?? bodyText ?? '').toLowerCase();

  // 1. Confirmed structured billing / tier restrictions (never treat generic "plan and billing details" footer alone as hard billing block)
  for (const d of details) {
    const reason = String(d?.reason ?? '').toUpperCase();
    if (reason.includes('BILLING') || reason.includes('TIER') || reason.includes('FREE_TIER_DISABLED')) {
      return { scope: 'billing_or_tier', retryAfterMs };
    }
  }
  if (
    msg.includes('free tier is not available') ||
    msg.includes('billing is disabled') ||
    msg.includes('billing_disabled') ||
    msg.includes('billing not enabled') ||
    msg.includes('billing must be enabled') ||
    msg.includes('enable billing') ||
    msg.includes('requires billing') ||
    msg.includes('billing account')
  ) {
    return { scope: 'billing_or_tier', retryAfterMs };
  }

  // 2. Structured QuotaFailure inspection
  const quotaFailure = details.find((d) => String(d?.['@type'] ?? '').includes('QuotaFailure'));
  if (quotaFailure && Array.isArray(quotaFailure.violations) && quotaFailure.violations.length > 0) {
    const v = quotaFailure.violations[0];
    const quotaId = String(v?.quotaId ?? '').toLowerCase();
    const quotaMetric = String(v?.quotaMetric ?? '').toLowerCase();
    const dims = v?.quotaDimensions && typeof v.quotaDimensions === 'object' ? v.quotaDimensions : {};
    const hasModelDim = typeof dims.model === 'string' && dims.model.trim().length > 0;

    if (quotaId.includes('perday') || quotaId.includes('daily') || quotaMetric.includes('per_day')) {
      return { scope: 'project_wide', retryAfterMs };
    }
    if (hasModelDim || quotaId.includes('permodel') || quotaMetric.includes('per_model')) {
      return { scope: 'model_specific', retryAfterMs };
    }
    if (quotaId.includes('perproject') || quotaMetric.includes('per_project') || quotaMetric.includes('free_tier_requests')) {
      return { scope: 'project_wide', retryAfterMs };
    }
  }

  // 3. Textual fallback signals
  if (msg.includes('per_model') || msg.includes('model_requests') || msg.includes('this model')) {
    return { scope: 'model_specific', retryAfterMs };
  }
  if (msg.includes('per minute') || msg.includes('per_minute') || msg.includes('rpm')) {
    return { scope: 'short_lived_rpm', retryAfterMs };
  }
  if (msg.includes('per_project') || msg.includes('per day') || msg.includes('daily') || msg.includes('generate_content_free_tier_requests')) {
    return { scope: 'project_wide', retryAfterMs };
  }
  if (retryAfterMs !== null && retryAfterMs > 5000) {
    return { scope: 'project_wide', retryAfterMs };
  }

  return { scope: 'ambiguous', retryAfterMs };
}

export function isProjectWideQuota429(bodyText: string, retryAfterMs: number | null): boolean {
  const { scope } = classifyGemini429(bodyText, retryAfterMs);
  return scope === 'project_wide' || scope === 'billing_or_tier' || scope === 'ambiguous';
}

// ─── Schemas ───────────────────────────────────────────────────────────────

const TERM_ITEM_SCHEMA = {
  type: 'OBJECT',
  properties: {
    original_term: { type: 'STRING' },
    tw_traditional: { type: 'STRING' },
    pinyin: {
      type: 'STRING',
      description:
        'Tone-marked Latin Hanyu Pinyin with spaced syllables matching tw_traditional (NEVER include Hanzi characters or Chinese parenthetical notes).',
    },
    vi: { type: 'STRING' },
  },
  required: ['original_term', 'tw_traditional', 'pinyin'],
};

const SENTENCE_ITEM_SCHEMA = {
  type: 'OBJECT',
  properties: {
    sentence_en: { type: 'STRING' },
    sentence_tw: { type: 'STRING' },
    pinyin: { type: 'STRING' },
    vi: { type: 'STRING' },
    topic: { type: 'STRING' },
    chunks: { type: 'ARRAY', items: { type: 'STRING' } },
    terms: { type: 'ARRAY', items: TERM_ITEM_SCHEMA },
  },
  required: ['sentence_en', 'sentence_tw', 'pinyin', 'vi', 'topic', 'chunks', 'terms'],
};

const ANALYSIS_SCHEMA = {
  type: 'OBJECT',
  properties: {
    items: { type: 'ARRAY', items: SENTENCE_ITEM_SCHEMA },
  },
  required: ['items'],
};

const AUDIO_ANALYSIS_SCHEMA = {
  type: 'OBJECT',
  properties: {
    transcribed_text: { type: 'STRING' },
    items: { type: 'ARRAY', items: SENTENCE_ITEM_SCHEMA },
  },
  required: ['transcribed_text', 'items'],
};

export interface TranscribeResult {
  text: string;
  pinyin?: string;
  source: 'gemini';
  error?: string;
}

const CHUNKS_SCHEMA = {
  type: 'OBJECT',
  properties: {
    chunks: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          tw: { type: 'STRING' },
          pinyin: { type: 'STRING' },
          vi: { type: 'STRING' },
          en: { type: 'STRING' },
        },
        required: ['tw', 'pinyin', 'vi'],
      },
    },
  },
  required: ['chunks'],
};

const WORD_CONTEXT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    word: { type: 'STRING' },
    pinyin: { type: 'STRING' },
    vi_in_context: { type: 'STRING' },
    en_in_context: { type: 'STRING' },
    general_meaning: { type: 'STRING' },
    general_meaning_vi: { type: 'STRING' },
    general_meaning_en: { type: 'STRING' },
    example_tw: { type: 'STRING' },
    example_pinyin: { type: 'STRING' },
    example_vi: { type: 'STRING' },
    example_en: { type: 'STRING' },
  },
  required: ['word', 'pinyin', 'vi_in_context', 'en_in_context', 'general_meaning'],
};

const CONVERSATION_AUDIO_ONE_CALL_SCHEMA = {
  type: 'OBJECT',
  properties: {
    spoken_text: { type: 'STRING' },
    topic: { type: 'STRING' },
    translation_tw: { type: 'STRING' },
    pinyin: { type: 'STRING' },
    translation_vi: { type: 'STRING' },
    translation_en: { type: 'STRING' },
    chunks: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['spoken_text', 'topic', 'translation_tw', 'pinyin', 'translation_vi'],
};

const INSTANT_TRANSLATION_SCHEMA = {
  type: 'OBJECT',
  properties: {
    topic: { type: 'STRING' },
    translation_tw: { type: 'STRING' },
    pinyin: { type: 'STRING' },
    translation_vi: { type: 'STRING' },
    translation_en: { type: 'STRING' },
    chunks: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['topic', 'translation_tw', 'pinyin', 'translation_vi'],
};

const BACKGROUND_ANALYSIS_SCHEMA = {
  type: 'OBJECT',
  properties: {
    chunks: { type: 'ARRAY', items: { type: 'STRING' } },
    terms: { type: 'ARRAY', items: TERM_ITEM_SCHEMA },
    natural_note: { type: 'STRING' },
  },
  required: ['chunks', 'terms'],
};

const DIALOGUE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    character_tw: { type: 'STRING' },
    character_pinyin: { type: 'STRING' },
    character_vi: { type: 'STRING' },
    character_en: { type: 'STRING' },
    options: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          tw: { type: 'STRING' },
          pinyin: { type: 'STRING' },
          vi: { type: 'STRING' },
          en: { type: 'STRING' },
          explanation: { type: 'STRING' },
          explanation_en: { type: 'STRING' },
        },
        required: ['tw', 'pinyin', 'vi', 'en'],
      },
    },
    is_final: { type: 'BOOLEAN' },
  },
  required: ['character_tw', 'character_pinyin', 'character_vi', 'character_en', 'options'],
};

const FULL_DIALOGUE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    user_role_name: { type: 'STRING' },
    partner_role_name: { type: 'STRING' },
    turns: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          character_name: { type: 'STRING' },
          character_tw: { type: 'STRING' },
          character_pinyin: { type: 'STRING' },
          character_vi: { type: 'STRING' },
          character_en: { type: 'STRING' },
          options: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                tw: { type: 'STRING' },
                pinyin: { type: 'STRING' },
                vi: { type: 'STRING' },
                en: { type: 'STRING' },
                explanation: { type: 'STRING' },
                explanation_en: { type: 'STRING' },
              },
              required: ['tw', 'pinyin', 'vi', 'en'],
            },
          },
          correct_index: { type: 'INTEGER' },
          is_final: { type: 'BOOLEAN' },
        },
        required: ['character_tw', 'character_pinyin', 'character_vi', 'character_en', 'options'],
      },
    },
  },
  required: ['turns', 'user_role_name', 'partner_role_name'],
};

const DISTRACTOR_SCHEMA = {
  type: 'OBJECT',
  properties: {
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: { i: { type: 'INTEGER' }, wrong: { type: 'ARRAY', items: { type: 'STRING' } } },
        required: ['i', 'wrong'],
      },
    },
  },
  required: ['items'],
};

// Default system prompts & bilingual instructions are managed in ./aiPrompts

// ─── Tự động phục hồi JSON khi bị đứt đoạn / thiếu token (JSON Auto-Repair) ──
function repairTruncatedJson(str: string): string {
  let inString = false;
  let escape = false;
  const stack: string[] = [];

  for (let i = 0; i < str.length; i++) {
    const char = str[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (char === '\\') {
      escape = true;
      continue;
    }
    if (char === '"') {
      inString = !inString;
      continue;
    }
    if (!inString) {
      if (char === '{' || char === '[') {
        stack.push(char);
      } else if (char === '}') {
        if (stack.length > 0 && stack[stack.length - 1] === '{') stack.pop();
      } else if (char === ']') {
        if (stack.length > 0 && stack[stack.length - 1] === '[') stack.pop();
      }
    }
  }

  let repaired = str.trim();
  // Nếu kết thúc giữa chừng trong một chuỗi chưa đóng ngoặc kép -> đóng lại
  if (inString) {
    repaired += '"';
  }

  // Loại bỏ dấu phẩy thừa ở cuối trước khi đóng ngoặc
  repaired = repaired.replace(/,\s*$/, '');

  // Đóng tất cả các ngoặc nhọn hoặc vuông còn mở theo thứ tự ngược lại
  while (stack.length > 0) {
    const open = stack.pop();
    if (open === '{') repaired += '}';
    else if (open === '[') repaired += ']';
  }

  return repaired;
}

interface JsonParseMeta<T> {
  parsed: T;
  repaired: boolean;
}

function cleanAndParseJsonWithMeta<T>(raw: string): JsonParseMeta<T> {
  let text = String(raw || '').trim();
  // Bỏ markdown fences ```json ... ```
  if (text.startsWith('```')) {
    text = text.replace(/^```[a-zA-Z]*\s*/, '').replace(/```\s*$/, '').trim();
  }

  // Cắt từ ký tự mở JSON đầu tiên { hoặc [
  const firstBrace = text.indexOf('{');
  const firstBracket = text.indexOf('[');
  let startIdx = -1;
  if (firstBrace !== -1 && firstBracket !== -1) {
    startIdx = Math.min(firstBrace, firstBracket);
  } else if (firstBrace !== -1) {
    startIdx = firstBrace;
  } else if (firstBracket !== -1) {
    startIdx = firstBracket;
  }

  if (startIdx > 0) {
    text = text.slice(startIdx);
  }

  // Cắt tới ký tự đóng JSON cuối cùng } hoặc ] nếu có
  const lastBrace = text.lastIndexOf('}');
  const lastBracket = text.lastIndexOf(']');
  const endIdx = Math.max(lastBrace, lastBracket);
  if (endIdx !== -1 && endIdx < text.length - 1) {
    text = text.slice(0, endIdx + 1);
  }

  // 1. Thử parse trực tiếp
  try {
    return { parsed: JSON.parse(text) as T, repaired: false };
  } catch (initialErr) {
    // 2. Tự động phục hồi JSON nếu bị đứt đoạn giữa chừng
    try {
      const repaired = repairTruncatedJson(text);
      return { parsed: JSON.parse(repaired) as T, repaired: true };
    } catch {
      throw initialErr;
    }
  }
}

function cleanAndParseJson<T>(raw: string): T {
  return cleanAndParseJsonWithMeta<T>(raw).parsed;
}

export interface GeminiCallOptions {
  overrideModels?: string[];
  thinkingLevel?: ThinkingLevel;
  lang?: AppLanguage;
  taskProfile?: GeminiTaskProfile;
  task?: DiagnosticTaskLabel;
  timeoutMs?: number;
  totalBudgetMs?: number;
  deadlineAtMs?: number;
  maxAttempts?: number;
  nowFn?: () => number;
  signal?: AbortSignal;
  turnId?: string;
  backgroundPass?: DiagnosticBackgroundPassState;
  audioDurationMs?: number;
  audioApproxBytes?: number;
  externalStages?: DiagnosticStageSpans;
  sttSource?: string;
  skipSuccessDiagnostic?: boolean;
}

interface GeminiResponseMeta {
  turnId: string;
  model: string;
  status: number;
  finishReason: string;
  repaired: boolean;
  truncated: boolean;
  latencyMs: number;
  discoveryMs: number;
  requestMs: number;
  fallbackMs: number;
  httpAttemptCount: number;
  discoveryRequests: number;
  retryCount: number;
  fallbackCount: number;
  usageMetadata?: DiagnosticUsageMetadata;
  guardrailWarnings?: string[];
}

// ─── Lõi gọi Gemini: Tự động đổi key & model khi lỗi hoặc hết quota ──────────
async function callGemini<T>(
  parts: any[],
  schema: object,
  maxTokens: number,
  customSystem?: string,
  options?: GeminiCallOptions | string[]
): Promise<T> {
  const { data } = await callGeminiWithMeta<T>(parts, schema, maxTokens, customSystem, options);
  return data;
}

async function callGeminiWithMeta<T>(
  parts: any[],
  schema: object,
  maxTokens: number,
  customSystem?: string,
  options?: GeminiCallOptions | string[]
): Promise<{ data: T; meta: GeminiResponseMeta }> {
  let overrideModels: string[] | undefined;
  let thinkingLevel: ThinkingLevel | undefined;
  let explicitLang: AppLanguage | undefined;
  let taskProfile: GeminiTaskProfile | undefined;
  let taskLabel: DiagnosticTaskLabel | undefined;
  let requestTimeoutMs = 14000;
  let totalBudgetMs = 25000;
  let explicitDeadlineAtMs: number | undefined;
  let maxAttempts = 6;
  let nowFn: () => number = Date.now;
  let signal: AbortSignal | undefined;
  let turnId: string | undefined;
  let backgroundPass: DiagnosticBackgroundPassState | undefined;
  let audioDurationMs: number | undefined;
  let audioApproxBytes: number | undefined;
  let externalStages: DiagnosticStageSpans | undefined;
  let sttSource: string | undefined;
  let skipSuccessDiagnostic = false;

  if (Array.isArray(options)) {
    overrideModels = options;
  } else if (options && typeof options === 'object') {
    overrideModels = options.overrideModels;
    taskProfile = options.taskProfile;
    thinkingLevel = options.thinkingLevel ?? taskProfile?.thinkingLevel;
    explicitLang = options.lang;
    taskLabel = options.task;
    requestTimeoutMs = options.timeoutMs ?? taskProfile?.timeoutMs ?? 14000;
    totalBudgetMs = options.totalBudgetMs ?? taskProfile?.totalBudgetMs ?? 25000;
    explicitDeadlineAtMs = options.deadlineAtMs;
    maxAttempts = options.maxAttempts ?? taskProfile?.maxAttempts ?? 6;
    nowFn = options.nowFn ?? Date.now;
    signal = options.signal;
    turnId = options.turnId;
    backgroundPass = options.backgroundPass;
    audioDurationMs = options.audioDurationMs;
    audioApproxBytes = options.audioApproxBytes;
    externalStages = options.externalStages;
    sttSource = options.sttSource;
    skipSuccessDiagnostic = Boolean(options.skipSuccessDiagnostic);
  }
  const reqLang = snapshotLang(explicitLang);
  const resolvedTurnId = turnId ?? generateOpaqueTurnId();
  const callStartedAt = nowFn();
  const deadlineAtMs = explicitDeadlineAtMs ?? (callStartedAt + Math.max(1, totalBudgetMs));
  const remainingBudgetMs = () => deadlineAtMs - nowFn();

  await ensureGeminiKeysInitialized();
  const secureErr = getLastSecureStoreError();
  const keys = getGeminiKeys();
  if (keys.length === 0) {
    if (secureErr) {
      throw taggedError(
        translate(reqLang, 'services.apiSecureStoreError', { detail: secureErr }),
        'SECURESTORE_UNAVAILABLE'
      );
    }
    throw taggedError(
      translate(reqLang, 'services.apiMissingKeyDirect'),
      'API_MISSING_KEY'
    );
  }

  // Chuẩn hóa parts: nếu có inline_data (snake_case) thì đổi thành inlineData (camelCase)
  const normalizedParts = parts.map((p) => {
    if (p?.inline_data) {
      return {
        inlineData: {
          mimeType: p.inline_data.mime_type ?? p.inline_data.mimeType,
          data: p.inline_data.data,
        },
      };
    }
    return p;
  });

  let lastError = '';
  let hadQuotaExceeded = false;
  let lastRetryAfterSec: number | null = null;
  let logicalCallCount = 1;
  let httpAttemptCount = 0;
  let discoveryRequests = 0;
  let retryCount = 0;
  let fallbackCount = 0;
  let discoveryMsTotal = 0;
  let priorAttemptMsTotal = 0;
  const baseModels =
    overrideModels && overrideModels.length > 0
      ? [...overrideModels]
      : taskProfile && taskProfile.models.length > 0
        ? [...taskProfile.models]
        : [...MODEL_POOL];

  const diagBase = () => ({
    timestamp: nowFn(),
    turnId: resolvedTurnId,
    logicalCallCount,
    httpAttemptCount,
    generateContentAttempts: httpAttemptCount,
    discoveryRequests,
    retryCount,
    fallbackCount,
    cacheHit: false,
    cacheSource: 'none' as const,
    backgroundPass,
    deadlineBudgetMs: totalBudgetMs,
    deadlineRemainingMs: Math.max(0, remainingBudgetMs()),
    sttSource,
    task: taskLabel,
    audioDurationMs,
    audioApproxBytes,
  });

  const throwIfAbortedOrExpired = (currentModel: string = 'none'): void => {
    if (signal?.aborted) {
      appendDiagnostic({
        ...diagBase(),
        model: currentModel,
        status: null,
        latencyMs: nowFn() - callStartedAt,
        stages: {
          ...externalStages,
          model_capability_discovery_ms: discoveryMsTotal,
          gemini_fallback_or_retry_ms: priorAttemptMsTotal,
        },
        errorCategory: 'aborted',
      });
      throw taggedError(
        translate(reqLang, 'services.apiDeadlineExceeded'),
        'REQUEST_ABORTED',
        { nonRetryableGeminiError: true }
      );
    }
    if (remainingBudgetMs() <= 0) {
      appendDiagnostic({
        ...diagBase(),
        model: currentModel,
        status: null,
        latencyMs: nowFn() - callStartedAt,
        stages: {
          ...externalStages,
          model_capability_discovery_ms: discoveryMsTotal,
          gemini_fallback_or_retry_ms: priorAttemptMsTotal,
        },
        errorCategory: 'deadline_exceeded',
      });
      throw taggedError(
        translate(reqLang, 'services.apiDeadlineExceeded'),
        'DEADLINE_EXCEEDED',
        { nonRetryableGeminiError: true }
      );
    }
  };

  const transportHooks = {
    recordAttempt: (key: string) => {
      recordGeminiRequest(key);
      checkAndNotifyLastKeyQuota(keys, key);
    },
    recordRateLimit: (key: string, bodyText: string) => {
      recordGemini429(key, bodyText);
    },
    fetchImpl: geminiFetchOverrideForTest,
  };

  // Lặp qua tất cả API Keys có sẵn (nếu key hiện tại lỗi hoặc hết quota, chuyển sang key tiếp theo)
  const totalKeysToTry = Math.max(1, keys.length);
  let abortKeyRotation = false;
  for (let k = 0; k < totalKeysToTry; k++) {
    if (abortKeyRotation) break;
    if (httpAttemptCount >= maxAttempts) break;
    throwIfAbortedOrExpired('discovery');
    const currentKey = getActiveGeminiKey();
    const discStart = nowFn();
    const capResult = await getAvailableModelsForKey(currentKey, baseModels, {
      fetchImpl: geminiFetchOverrideForTest,
      nowMs: nowFn(),
      timeoutMs: Math.min(2500, remainingBudgetMs()),
      signal,
    });
    discoveryRequests += capResult.discoveryRequests;
    discoveryMsTotal += nowFn() - discStart;
    throwIfAbortedOrExpired('discovery');
    if (!capResult.compatible || capResult.models.length === 0) {
      lastError = 'No compatible configured Gemini models available for this API key.';
      if (keys.length > 1 && k < totalKeysToTry - 1) {
        fallbackCount += 1;
        rotateGeminiKey();
        continue;
      }
      break;
    }
    const activeModels = orderModelsByCooldown(capResult.models);
    const attemptedModelsThisKey = new Set<string>();
    let keySucceeded = false;
    let quotaHitOnThisKey = false;

    for (let i = 0; i < activeModels.length; i++) {
      if (httpAttemptCount >= maxAttempts) break;
      const model = activeModels[i];
      if (attemptedModelsThisKey.has(model)) {
        continue;
      }
      throwIfAbortedOrExpired(model);
      attemptedModelsThisKey.add(model);
      if (i > 0 || k > 0) {
        fallbackCount += 1;
      }

      const resolvedThinking = resolveSupportedThinkingLevel(model, thinkingLevel);
      const generationConfig: any = {
        responseMimeType: 'application/json',
        responseSchema: schema,
        // Đặt tối thiểu 1024 token để đảm bảo JSON sinh ra không bao giờ bị cắt cụt
        maxOutputTokens: maxTokens > 0 ? Math.max(1024, maxTokens) : 2048,
      };
      if (shouldAttachDeprecatedTemperature(model)) {
        generationConfig.temperature = 0.1;
      }
      if (resolvedThinking) {
        generationConfig.thinkingConfig = {
          thinkingLevel: resolvedThinking,
        };
      }

      const attemptStartedAt = nowFn();
      try {
        const attemptTimeoutMs = Math.max(1, Math.min(requestTimeoutMs, remainingBudgetMs()));
        httpAttemptCount += 1;
        const res = await executeGeminiJsonPost(
          {
            model,
            apiKey: currentKey,
            timeoutMs: attemptTimeoutMs,
            isRetry: false,
            signal,
            nowMs: nowFn(),
            body: {
              system_instruction: { parts: [{ text: customSystem ?? getDefaultSystemInstruction(reqLang) }] },
              contents: [{ role: 'user', parts: normalizedParts }],
              generationConfig,
            },
          },
          transportHooks
        );
        const attemptMs = nowFn() - attemptStartedAt;

        if (!res.ok) {
          const body = res.text;
          lastError = `${model} (HTTP ${res.status})`;
          priorAttemptMsTotal += attemptMs;

          // Nếu lỗi 400 do model dự phòng không hỗ trợ thinkingConfig/thinkingLevel, thử lại riêng không có thinking
          if (
            res.status === 400 &&
            resolvedThinking &&
            (body.includes('thinkingConfig') || body.includes('thinkingLevel') || body.includes('Unknown field')) &&
            httpAttemptCount < maxAttempts &&
            remainingBudgetMs() > 0 &&
            !signal?.aborted
          ) {
            console.warn(`[Gemini] Model ${model} không hỗ trợ thinkingLevel="${resolvedThinking}". Tự động thử lại không kèm thinkingConfig...`);
            httpAttemptCount += 1;
            retryCount += 1;
            const retryStart = nowFn();
            const retryTimeoutMs = Math.max(1, Math.min(requestTimeoutMs, remainingBudgetMs()));
            const retryRes = await executeGeminiJsonPost(
              {
                model,
                apiKey: currentKey,
                timeoutMs: retryTimeoutMs,
                isRetry: true,
                signal,
                nowMs: nowFn(),
                body: {
                  system_instruction: { parts: [{ text: customSystem ?? getDefaultSystemInstruction(reqLang) }] },
                  contents: [{ role: 'user', parts: normalizedParts }],
                  generationConfig: {
                    ...generationConfig,
                    thinkingConfig: undefined,
                  },
                },
              },
              transportHooks
            );
            const retryMs = nowFn() - retryStart;
            if (retryRes.ok) {
              const retryData: any = JSON.parse(retryRes.text);
              const retryFinishReason = String(retryData?.candidates?.[0]?.finishReason ?? 'UNKNOWN');
              const retryRaw = retryData?.candidates?.[0]?.content?.parts?.[0]?.text;
              if (retryRaw) {
                const { parsed, repaired } = cleanAndParseJsonWithMeta<T>(retryRaw);
                let warnings: string[] | undefined;
                if (parsed && typeof parsed === 'object') {
                  const guard = validateTaiwanOutput(parsed as any);
                  if (!guard.valid) {
                    warnings = guard.warnings;
                    console.warn('[TaiwanGuard]', guard.warnings.join(', '));
                  }
                }
                const usageMetadata = extractUsageMetadata(retryData);
                const latencyMs = nowFn() - callStartedAt;
                if (!skipSuccessDiagnostic) {
                  appendDiagnostic({
                    ...diagBase(),
                    model,
                    status: retryRes.status,
                    latencyMs,
                    stages: {
                      ...externalStages,
                      model_capability_discovery_ms: discoveryMsTotal,
                      gemini_request_ms: retryMs,
                      gemini_fallback_or_retry_ms: priorAttemptMsTotal,
                    },
                    usageMetadata,
                    guardrailWarnings: warnings,
                  });
                }
                keySucceeded = true;
                return {
                  data: parsed,
                  meta: {
                    turnId: resolvedTurnId,
                    model,
                    status: retryRes.status,
                    finishReason: retryFinishReason,
                    repaired,
                    truncated: repaired || retryFinishReason === 'MAX_TOKENS',
                    latencyMs,
                    discoveryMs: discoveryMsTotal,
                    requestMs: retryMs,
                    fallbackMs: priorAttemptMsTotal,
                    httpAttemptCount,
                    discoveryRequests,
                    retryCount,
                    fallbackCount,
                    usageMetadata,
                    guardrailWarnings: warnings,
                  },
                };
              }
            }
            priorAttemptMsTotal += retryMs;
          }

          if (res.status === 401 || res.status === 403) {
            appendDiagnostic({
              ...diagBase(),
              model,
              status: res.status,
              latencyMs: nowFn() - callStartedAt,
              stages: {
                ...externalStages,
                model_capability_discovery_ms: discoveryMsTotal,
                gemini_fallback_or_retry_ms: priorAttemptMsTotal,
              },
              errorCategory: `http_${res.status}`,
            });
            throw taggedError(
              translate(reqLang, 'services.apiUnauthorizedStatus', { status: res.status }),
              `HTTP_${res.status}`,
              { nonRetryableGeminiError: true }
            );
          }

          if (res.status === 400) {
            appendDiagnostic({
              ...diagBase(),
              model,
              status: res.status,
              latencyMs: nowFn() - callStartedAt,
              stages: {
                ...externalStages,
                model_capability_discovery_ms: discoveryMsTotal,
                gemini_fallback_or_retry_ms: priorAttemptMsTotal,
              },
              errorCategory: 'http_400',
            });
            throw taggedError(
              translate(reqLang, 'services.apiBadRequest400'),
              'HTTP_400',
              { nonRetryableGeminiError: true }
            );
          }

          if (res.status === 429) {
            hadQuotaExceeded = true;
            quotaHitOnThisKey = true;
            const classified429 = classifyGemini429(body, res.retryAfterMs);
            const effectiveRetryMs = classified429.retryAfterMs;
            if (effectiveRetryMs !== null) {
              lastRetryAfterSec = Math.max(1, Math.ceil(effectiveRetryMs / 1000));
            }
            markModelCooldown(model, effectiveRetryMs ?? MODEL_COOLDOWN_MS);
            checkAndNotifyLastKeyQuota(keys, currentKey);
            appendDiagnostic({
              ...diagBase(),
              model,
              status: res.status,
              latencyMs: nowFn() - callStartedAt,
              stages: {
                ...externalStages,
                model_capability_discovery_ms: discoveryMsTotal,
                gemini_fallback_or_retry_ms: priorAttemptMsTotal,
              },
              errorCategory: `http_429_${classified429.scope}`,
            });
            if (classified429.scope === 'billing_or_tier') {
              throw taggedError(
                translate(reqLang, 'services.apiBilling429'),
                'HTTP_429_BILLING',
                { nonRetryableGeminiError: true }
              );
            }
            if (classified429.scope === 'project_wide' || classified429.scope === 'ambiguous') {
              console.warn(`[Gemini] Dừng xoay vòng model/key do 429 (${classified429.scope}) trên ${model}.`);
              abortKeyRotation = true;
              break;
            }
            throwIfAbortedOrExpired(model);
            if (classified429.scope === 'short_lived_rpm') {
              if (keys.length > 1) {
                console.warn(`[Gemini] Key #${(currentKeyIndex % keys.length) + 1} chạm RPM (429) trên ${model}. Đổi sang key tiếp theo...`);
                rotateGeminiKey();
                break;
              }
              if (effectiveRetryMs !== null && effectiveRetryMs > 2000) {
                console.warn(`[Gemini] RPM cooldown ${effectiveRetryMs}ms trên ${model}; dừng xoay vòng model.`);
                break;
              }
            }
            if (effectiveRetryMs !== null && effectiveRetryMs > 0 && effectiveRetryMs <= 2000) {
              if (effectiveRetryMs >= remainingBudgetMs()) {
                appendDiagnostic({
                  ...diagBase(),
                  model,
                  status: null,
                  latencyMs: nowFn() - callStartedAt,
                  stages: {
                    ...externalStages,
                    model_capability_discovery_ms: discoveryMsTotal,
                    gemini_fallback_or_retry_ms: priorAttemptMsTotal,
                  },
                  errorCategory: 'deadline_exceeded',
                });
                throw taggedError(
                  translate(reqLang, 'services.apiDeadlineExceeded'),
                  'DEADLINE_EXCEEDED',
                  { nonRetryableGeminiError: true }
                );
              }
              await new Promise<void>((resolve) => {
                const t = setTimeout(resolve, effectiveRetryMs);
                if (signal) {
                  const onAbort = () => {
                    clearTimeout(t);
                    resolve();
                  };
                  signal.addEventListener('abort', onAbort, { once: true });
                }
              });
              throwIfAbortedOrExpired(model);
            }
            continue;
          }

          if (FALLBACK_OVERLOAD_STATUSES.has(res.status)) {
            if (res.status >= 500) {
              markModelCooldown(model, res.retryAfterMs ?? MODEL_COOLDOWN_MS, nowFn());
            }
            appendDiagnostic({
              ...diagBase(),
              model,
              status: res.status,
              latencyMs: nowFn() - callStartedAt,
              stages: {
                ...externalStages,
                model_capability_discovery_ms: discoveryMsTotal,
                gemini_fallback_or_retry_ms: priorAttemptMsTotal,
              },
              errorCategory: `http_${res.status}`,
            });
            console.warn(`[Gemini] Model ${model} gặp lỗi HTTP ${res.status}, chuyển model kế tiếp...`);
            continue;
          }
          appendDiagnostic({
            ...diagBase(),
            model,
            status: res.status,
            latencyMs: nowFn() - callStartedAt,
            stages: {
              ...externalStages,
              model_capability_discovery_ms: discoveryMsTotal,
              gemini_fallback_or_retry_ms: priorAttemptMsTotal,
            },
            errorCategory: `http_${res.status}`,
          });
          throw taggedError(
            translate(reqLang, 'services.apiHttpStatus', { status: res.status }),
            `HTTP_${res.status}`,
            { nonRetryableGeminiError: true }
          );
        }

        const data: any = JSON.parse(res.text);
        const finishReason = String(data?.candidates?.[0]?.finishReason ?? 'UNKNOWN');
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!raw) {
          priorAttemptMsTotal += attemptMs;
          lastError = `${model}: phản hồi rỗng (${finishReason})`;
          console.warn(`[Gemini] ${lastError}, chuyển model...`);
          continue;
        }

        try {
          const { parsed, repaired } = cleanAndParseJsonWithMeta<T>(raw);
          let warnings: string[] | undefined;
          if (parsed && typeof parsed === 'object') {
            const guard = validateTaiwanOutput(parsed as any);
            if (!guard.valid) {
              warnings = guard.warnings;
              console.warn('[TaiwanGuard]', guard.warnings.join(', '));
            }
          }
          const usageMetadata = extractUsageMetadata(data);
          const latencyMs = nowFn() - callStartedAt;
          if (!skipSuccessDiagnostic) {
            appendDiagnostic({
              ...diagBase(),
              model,
              status: res.status,
              latencyMs,
              stages: {
                ...externalStages,
                model_capability_discovery_ms: discoveryMsTotal,
                gemini_request_ms: attemptMs,
                gemini_fallback_or_retry_ms: priorAttemptMsTotal,
              },
              usageMetadata,
              guardrailWarnings: warnings,
            });
          }
          // Đưa model thành công lên đầu danh sách cục bộ
          if (i > 0) {
            activeModels.splice(i, 1);
            activeModels.unshift(model);
          }
          keySucceeded = true;
          return {
            data: parsed,
            meta: {
              turnId: resolvedTurnId,
              model,
              status: res.status,
              finishReason,
              repaired,
              truncated: repaired || finishReason === 'MAX_TOKENS',
              latencyMs,
              discoveryMs: discoveryMsTotal,
              requestMs: attemptMs,
              fallbackMs: priorAttemptMsTotal,
              httpAttemptCount,
              discoveryRequests,
              retryCount,
              fallbackCount,
              usageMetadata,
              guardrailWarnings: warnings,
            },
          };
        } catch (parseErr: any) {
          priorAttemptMsTotal += attemptMs;
          lastError = `${model} parse error`;
          console.warn(`[Gemini] Model ${model} sinh JSON lỗi (${sanitizeErrorForLog(parseErr)}), chuyển model...`);
          continue;
        }
      } catch (e: any) {
        if (e?.nonRetryableGeminiError) {
          throw e;
        }
        priorAttemptMsTotal += nowFn() - attemptStartedAt;
        throwIfAbortedOrExpired(model);
        // Apply temporary cooldown on model timeout (only when NOT cancelled by caller signal)
        if (!signal?.aborted && (e?.name === 'AbortError' || e?.code === 'TIMEOUT')) {
          markModelCooldown(model, MODEL_COOLDOWN_MS, nowFn());
        }
        const safeCode = sanitizeErrorForLog(e);
        const rawMsg = typeof e?.message === 'string' ? e.message : '';
        lastError = `${model}: ${safeCode}`;
        if (rawMsg.includes('Network request failed') || rawMsg.includes('Failed to fetch')) {
          appendDiagnostic({
            ...diagBase(),
            model,
            status: null,
            latencyMs: nowFn() - callStartedAt,
            stages: {
              ...externalStages,
              model_capability_discovery_ms: discoveryMsTotal,
              gemini_fallback_or_retry_ms: priorAttemptMsTotal,
            },
            errorCategory: 'network_failure',
          });
          throw taggedError(
            translate(reqLang, 'services.apiNoInternet'),
            'NETWORK_OFFLINE'
          );
        }
        console.warn(`[Gemini] Model ${model} gặp ngoại lệ (${safeCode}), đang đổi model...`);
      }
    }

    if (keySucceeded) break;

    // Nếu toàn bộ model trên key hiện tại đều thất bại và còn key khác:
    // Tự động xoay sang key tiếp theo ngay lập tức thay vì dừng lại!
    if (!quotaHitOnThisKey && keys.length > 1 && k < totalKeysToTry - 1) {
      console.warn(`[Gemini] Key #${(currentKeyIndex % keys.length) + 1} gặp lỗi trên các model, tự động chuyển sang API Key #${((currentKeyIndex + 1) % keys.length) + 1}...`);
      rotateGeminiKey();
    }
  }

  throwIfAbortedOrExpired('exhausted');

  if (hadQuotaExceeded) {
    throw taggedError(
      lastRetryAfterSec
        ? translate(reqLang, 'services.apiQuotaExceededRetry', { seconds: lastRetryAfterSec })
        : translate(reqLang, 'services.apiQuotaExceededNoRetry'),
      'HTTP_429_QUOTA',
      { retryAfterSec: lastRetryAfterSec }
    );
  }

  throw taggedError(translate(reqLang, 'services.apiModelsBusy'), 'MODELS_BUSY');
}

// ─── Bộ lọc ảo giác & Cloud Audio -> Base64 ─────────────────────────────
const WHISPER_HALLUCINATIONS = [
  /hãy\s+subscribe\s+cho\s+kênh/i,
  /đăng\s+ký\s+kênh.*để\s+không\s+bỏ\s+lỡ/i,
  /ghiền\s+mì\s+gõ/i,
  /la\s+la\s+school/i,
  /đừng\s+quên\s+(like|subscribe|đăng\s+ký)/i,
  /cảm\s+ơn\s+các\s+bạn\s+đã\s+(theo\s+dõi|xem)/i,
  /chúc\s+các\s+bạn\s+(một\s+ngày|vui\s+vẻ|xem\s+video)/i,
  /hẹn\s+gặp\s+lại\s+các\s+bạn/i,
  /subtitles?\s+by/i,
  /thanks\s+for\s+watching/i,
  /please\s+(subscribe|like)/i,
  /like\s+and\s+subscribe/i,
];

export function isWhisperHallucination(text: string): boolean {
  if (!text) return true;
  const trimmed = text.trim();
  return WHISPER_HALLUCINATIONS.some((re) => re.test(trimmed));
}

// ─── Audio → base64 ─────────────────────────────────────────────────────────
async function assertValidAudioFile(
  uri: string,
  reqLang: AppLanguage = 'vi'
): Promise<{ approxBytes?: number; validationMs: number }> {
  const start = Date.now();
  if (!uri || !uri.trim()) {
    throw taggedError(translate(reqLang, 'services.recorderFileMissing'), 'REC_FILE_MISSING');
  }
  let approxBytes: number | undefined;
  if (typeof FileSystem.getInfoAsync === 'function') {
    const info = await FileSystem.getInfoAsync(uri);
    if (info && !info.exists) {
      throw taggedError(translate(reqLang, 'services.recorderFileMissing'), 'REC_FILE_MISSING');
    }
    if (info && typeof (info as any).size === 'number') {
      if ((info as any).size <= 0) {
        throw taggedError(translate(reqLang, 'services.recorderFileEmpty'), 'REC_FILE_EMPTY');
      }
      approxBytes = (info as any).size;
    }
  }
  return { approxBytes, validationMs: Math.max(0, Date.now() - start) };
}

async function audioUriToBase64(uri: string, reqLang: AppLanguage = 'vi') {
  const { approxBytes: statBytes, validationMs } = await assertValidAudioFile(uri, reqLang);
  const encStart = Date.now();
  const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
  const encodingMs = Math.max(0, Date.now() - encStart);
  const ext = uri.split('.').pop()?.toLowerCase() ?? 'm4a';
  const mimeMap: Record<string, string> = {
    m4a: 'audio/m4a', mp4: 'audio/mp4', wav: 'audio/wav', aac: 'audio/aac', webm: 'audio/webm', ogg: 'audio/ogg',
  };
  const approxBytes = statBytes ?? Math.floor((base64.length * 3) / 4);
  return { base64, mimeType: mimeMap[ext] ?? 'audio/m4a', approxBytes, validationMs, encodingMs };
}

/**
 * Nhận diện giọng nói thuần Gemini Cloud (không sử dụng Local GPU/Whisper).
 * Hỗ trợ tiếng Trung Phồn thể Đài Loan, tiếng Việt, tiếng Anh và code-switching.
 */
function assertTurnNotExpiredOrAborted(
  reqLang: AppLanguage,
  deadlineAtMs: number | undefined,
  nowFn: () => number,
  signal?: AbortSignal
): void {
  if (signal?.aborted) {
    throw taggedError(translate(reqLang, 'services.apiDeadlineExceeded'), 'REQUEST_ABORTED', {
      nonRetryableGeminiError: true,
    });
  }
  if (deadlineAtMs !== undefined && deadlineAtMs - nowFn() <= 0) {
    throw taggedError(translate(reqLang, 'services.apiDeadlineExceeded'), 'DEADLINE_EXCEEDED', {
      nonRetryableGeminiError: true,
    });
  }
}

export async function transcribeSpeech(
  uri: string,
  targetLang?: string,
  _fieldKey?: string,
  durationMs?: number,
  appLanguage?: AppLanguage,
  options?: {
    turnId?: string;
    deadlineAtMs?: number;
    totalBudgetMs?: number;
    signal?: AbortSignal;
    nowFn?: () => number;
  }
): Promise<TranscribeResult | null> {
  const reqLang = snapshotLang(appLanguage);
  const nowFn = options?.nowFn ?? Date.now;
  const effectiveDeadline =
    options?.deadlineAtMs ??
    (options?.totalBudgetMs !== undefined ? nowFn() + options.totalBudgetMs : undefined);
  assertTurnNotExpiredOrAborted(reqLang, effectiveDeadline, nowFn, options?.signal);
  await ensureGeminiKeysInitialized();
  assertTurnNotExpiredOrAborted(reqLang, effectiveDeadline, nowFn, options?.signal);
  const { base64, mimeType, approxBytes, validationMs, encodingMs } = await audioUriToBase64(uri, reqLang);
  assertTurnNotExpiredOrAborted(reqLang, effectiveDeadline, nowFn, options?.signal);
  if (!getActiveGeminiKey()) return null;

  try {
    const isShortAudio = typeof durationMs === 'number' && durationMs > 0 && durationMs <= 1800;
    const customSystemToUse = targetLang === 'zh' ? CHINESE_SPEECH_SYSTEM_INSTRUCTION : undefined;
    const instruction = buildTranscribeSpeechInstruction(reqLang, targetLang, isShortAudio);

    const speechSchema = {
      type: 'OBJECT',
      properties: {
        text: { type: 'STRING' },
        pinyin: { type: 'STRING' },
        transcribed_text: { type: 'STRING' },
      },
    };

    const res = await callGemini<{ text?: string; pinyin?: string; transcribed_text?: string }>(
      [
        { text: instruction },
        { inlineData: { mimeType, data: base64 } },
      ],
      speechSchema,
      isShortAudio ? 180 : 250,
      customSystemToUse,
      {
        lang: reqLang,
        taskProfile: GEMINI_TASK_PROFILES.AUDIO_STT,
        task: targetLang === 'vi' ? 'ai_chat_voice_stt' : 'audio_stt_baseline',
        turnId: options?.turnId,
        deadlineAtMs: options?.deadlineAtMs,
        totalBudgetMs: options?.totalBudgetMs,
        signal: options?.signal,
        nowFn: options?.nowFn,
        audioDurationMs: durationMs,
        audioApproxBytes: approxBytes,
        sttSource: 'gemini',
        externalStages: {
          audio_file_validation_ms: validationMs,
          audio_encoding_or_upload_preparation_ms: encodingMs,
        },
      }
    );
    let text = (res?.text || res?.transcribed_text || '').trim();

    // Chặn triệt để nếu đang nhận diện tiếng Trung mà AI hallucinate ra tiếng Việt
    if (targetLang === 'zh') {
      const hasVietnamese = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(text);
      if (hasVietnamese) {
        console.warn('[Gemini Cloud STT] Blocked non-Mandarin hallucination output.');
        return null;
      }
      text = cleanChineseText(text);
    }

    if (text && !isWhisperHallucination(text)) {
      const pinyinResult = res?.pinyin ? String(res.pinyin).trim() : undefined;
      return { text, pinyin: pinyinResult, source: 'gemini' };
    }
  } catch (err: any) {
    console.warn('[Gemini Cloud STT] Audio transcription error:', sanitizeErrorForLog(err));
    if (err?.code || /API Key|quota|429|401|internet|timeout|REC_FILE|DEADLINE/i.test(String(err?.message || ''))) {
      throw err;
    }
  }

  return null;
}

// ─── Tách câu tại máy (0 token) ─────────────────────────────────────────────
export function splitIntoSentences(text: string): string[] {
  if (!text || !text.trim()) return [];

  // Tách theo dấu chấm, chấm hỏi, chấm than hoặc xuống dòng
  const rawSentences = text
    .split(/[\n.?!]+/)
    .map((s) => s.trim())
    .filter((s) => {
      // Bỏ câu rỗng hoặc dưới 2 từ
      const wordCount = s.split(/\s+/).filter(Boolean).length;
      return wordCount >= 2;
    });

  // Tối đa 5 câu mỗi lần, mỗi câu tối đa 300 ký tự
  return rawSentences.slice(0, 5).map((s) => s.slice(0, 300));
}

// ─── Làm sạch và chuẩn hóa khẩu ngữ bản xứ (Natural TW Sanitizers) ───────────
export function sanitizeNaturalTw(naturalTw?: string): string | undefined {
  if (!naturalTw) return undefined;
  let text = cleanChineseText(naturalTw.trim());
  // Bỏ dấu ngoặc giải thích (ví dụ: 哈囉（最常見的口語...） -> 哈囉)
  text = text.replace(/（[^）]*）|\([^)]*\)/g, '').trim();
  // Nếu có xuống dòng, chỉ lấy dòng đầu
  if (text.includes('\n')) {
    text = text.split('\n')[0].trim();
  }
  // Nếu quá dài (> 35 chữ), chỉ lấy vế/câu đầu tiên kết thúc bằng dấu câu
  if (text.length > 35) {
    const match = text.match(/^[^。！？!?,，]+[。！？!?,，]?/);
    if (match && match[0].trim().length >= 2) {
      text = match[0].trim();
    } else {
      text = text.slice(0, 30).trim();
    }
  }
  return text || undefined;
}

export function sanitizeNaturalPinyin(pinyin?: string): string | undefined {
  if (!pinyin) return undefined;
  let text = pinyin.trim().replace(/（[^）]*）|\([^)]*\)/g, '').trim();
  if (text.includes('\n')) {
    text = text.split('\n')[0].trim();
  }
  return text || undefined;
}

export function sanitizeNaturalNote(note?: string): string | undefined {
  if (!note) return undefined;
  let text = note.trim();
  if (text.includes('\n')) {
    text = text.split('\n')[0].trim();
  }
  if (text.length > 120) {
    text = text.slice(0, 117).trim() + '...';
  }
  return text || undefined;
}

// ─── Kiểm tra kết quả câu tại máy ──────────────────────────────────────────
function validateAndCleanSentenceItem(item: any): AISentenceItem | null {
  if (!item?.sentence_tw || !item?.sentence_en) return null;

  const sentence_en = String(item.sentence_en).trim();
  const sentence_tw = normalizeSafeTraditionalCjk(String(item.sentence_tw).trim());
  const pinyin = String(item.pinyin || '').trim();
  const vi = String(item.vi || '').trim();
  const topic = getTopic(item.topic).key;

  // Kiểm tra chunks: ghép lại phải bằng sentence_tw đã làm sạch
  let chunks: string[] = [];
  if (Array.isArray(item.chunks) && item.chunks.length >= 2 && item.chunks.length <= 6) {
    const validChunks = item.chunks
      .map((c: any) => normalizeSafeTraditionalCjk(String(c).trim()))
      .filter(Boolean);
    const joinedCleaned = cleanChineseText(validChunks.join(''));
    const targetCleaned = cleanChineseText(sentence_tw);
    if (joinedCleaned === targetCleaned) {
      chunks = validChunks;
    }
  }

  // Lọc và làm sạch terms
  const terms: AITerm[] = [];
  if (Array.isArray(item.terms)) {
    const seen = new Set<string>();
    for (const t of item.terms) {
      if (t?.original_term && t?.tw_traditional) {
        const orig = String(t.original_term).trim();
        const tw = normalizeSafeTraditionalCjk(String(t.tw_traditional).trim());
        const key = orig.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          terms.push({
            original_term: orig,
            tw_traditional: tw,
            pinyin: String(t.pinyin || '').trim(),
            vi: t.vi ? String(t.vi).trim() : undefined,
          });
        }
      }
    }
  }

  return {
    sentence_en,
    sentence_tw,
    pinyin,
    vi,
    topic,
    chunks,
    terms,
  };
}

// ─── API Phân tích câu & Phân loại thông minh ──────────────────────────────

/** Phân tích văn bản (dán hoặc đã nhận diện) với 1 lần gọi Gemini duy nhất */
export async function analyzeText(
  text: string,
  fieldKey: string,
  spokenPinyin?: string,
  appLanguage?: AppLanguage,
  options?: {
    task?: DiagnosticTaskLabel;
    turnId?: string;
    deadlineAtMs?: number;
    totalBudgetMs?: number;
    signal?: AbortSignal;
    nowFn?: () => number;
    backgroundPass?: DiagnosticBackgroundPassState;
  }
): Promise<AIAnalysisResult> {
  const reqLang = snapshotLang(appLanguage);
  const normalized = text.trim().toLowerCase().replace(/\s+/g, ' ');
  const cacheKey = spokenPinyin
    ? `b3:v1:${reqLang}:analyze2:${fieldKey}:${normalized}:${spokenPinyin.trim().toLowerCase()}`
    : `b3:v1:${reqLang}:analyze2:${fieldKey}:${normalized}`;

  // Kiểm tra SQLite cache (locale-isolated; no fallback to legacy unscoped key)
  try {
    const cached = await getCache(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached) as AIAnalysisResult;
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.items) && parsed.items.length > 0) {
        return parsed;
      }
    }
  } catch {
    // bỏ qua lỗi đọc cache
  }

  // Kiểm tra Offline Phrasebook (0ms, 0 token)
  try {
    const hasChinese = /[\u4e00-\u9fa5]/.test(text);
    const offline = hasChinese
      ? await findOfflinePhraseChinese(text.trim())
      : await findOfflinePhraseFuzzy(text.trim());
    if (offline) {
      return {
        items: [
          {
            sentence_en: offline.en || text.trim(),
            sentence_tw: offline.tw,
            pinyin: offline.pinyin,
            vi: offline.vi,
            topic: offline.category,
            chunks: [offline.tw],
            terms: [],
          },
        ],
        terms: [],
      };
    }
  } catch {
    // bỏ qua
  }

  const trimmed = text.trim();
  const sentences = splitIntoSentences(trimmed);
  const inputToAnalyze = sentences.length > 0 ? sentences.join('\n- ') : trimmed;
  const isSingleWordOrShort =
    sentences.length <= 1 &&
    trimmed.length <= 6 &&
    !/[\n.?!,，。？！]/.test(trimmed) &&
    trimmed.split(/\s+/).length <= 3;
  const field = getField(fieldKey, undefined, reqLang);

  let topicsListDesc =
    reqLang === 'en'
      ? 'other (Other), work (Work), daily (Daily Life), food (Food), shopping (Shopping), travel (Travel), greeting (Greetings), feelings (Feelings), health (Health)'
      : 'other (Khác), work (Công sở), daily (Đời sống), food (Ăn uống), shopping (Mua sắm), travel (Di chuyển), greeting (Chào hỏi), feelings (Cảm xúc), health (Sức khỏe)';
  try {
    const userTopics = await getUserTopics();
    if (userTopics && userTopics.length > 0) {
      topicsListDesc = userTopics
        .map((t) => `${t.key} (${t.is_default === false ? t.label : getTopic(t.key, reqLang).label})`)
        .join(', ');
    }
  } catch {}

  const promptText = buildAnalyzeTextPrompt({
    lang: reqLang,
    fieldKey,
    fieldLabel: field.label,
    fieldPrompt: field.prompt,
    trimmedInput: trimmed,
    inputToAnalyze,
    isSingleWordOrShort,
    topicsListDesc,
    spokenPinyin,
  });

  const tokenBudget = isSingleWordOrShort
    ? 450
    : Math.min(1400, Math.max(600, sentences.length * 280));
  const rawResult = await callGemini<{ items: any[] }>(
    [{ text: promptText }],
    ANALYSIS_SCHEMA,
    tokenBudget,
    undefined,
    {
      lang: reqLang,
      taskProfile: GEMINI_TASK_PROFILES.TEXT_TRANSLATION,
      task: options?.task ?? 'text_analysis',
      turnId: options?.turnId,
      deadlineAtMs: options?.deadlineAtMs,
      totalBudgetMs: options?.totalBudgetMs,
      signal: options?.signal,
      nowFn: options?.nowFn,
      backgroundPass: options?.backgroundPass,
    }
  );

  const cleanedItems: AISentenceItem[] = [];
  const allTerms: AITerm[] = [];
  const seenTermKeys = new Set<string>();

  for (const rawItem of rawResult?.items ?? []) {
    const valid = validateAndCleanSentenceItem(rawItem);
    if (valid) {
      cleanedItems.push(valid);
      for (const t of valid.terms) {
        const k = t.original_term.toLowerCase();
        if (!seenTermKeys.has(k)) {
          seenTermKeys.add(k);
          allTerms.push(t);
        }
      }
    }
  }

  const finalResult: AIAnalysisResult = {
    items: cleanedItems,
    terms: allTerms,
  };

  // Lưu cache
  if (cleanedItems.length > 0) {
    try {
      await setCache(cacheKey, JSON.stringify(finalResult));
    } catch {
      // bỏ qua lỗi cache
    }
  }

  return finalResult;
}

/**
 * One-call Cloud multimodal audio learning analysis candidate (experimental feature flag).
 * Sends audio once using AUDIO_ANALYSIS_SCHEMA to obtain both faithful source transcript
 * (`transcribed_text`) and bilingual structured items in a single Gemini request.
 */
export async function processAudioOneCall(
  audioUri: string,
  fieldKey: string,
  durationMs?: number,
  appLanguage?: AppLanguage,
  options?: {
    turnId?: string;
    deadlineAtMs?: number;
    totalBudgetMs?: number;
    signal?: AbortSignal;
    nowFn?: () => number;
  }
): Promise<AIAnalysisResult> {
  const reqLang = snapshotLang(appLanguage);
  const nowFn = options?.nowFn ?? Date.now;
  const effectiveDeadline =
    options?.deadlineAtMs ??
    (options?.totalBudgetMs !== undefined ? nowFn() + options.totalBudgetMs : undefined);
  assertTurnNotExpiredOrAborted(reqLang, effectiveDeadline, nowFn, options?.signal);
  const { base64, mimeType, approxBytes, validationMs, encodingMs } = await audioUriToBase64(audioUri, reqLang);
  assertTurnNotExpiredOrAborted(reqLang, effectiveDeadline, nowFn, options?.signal);
  const isShortAudio = typeof durationMs === 'number' && durationMs > 0 && durationMs <= 1800;
  const field = getField(fieldKey, undefined, reqLang);

  let topicsListDesc =
    reqLang === 'en'
      ? 'other (Other), work (Work), daily (Daily Life), food (Food), shopping (Shopping), travel (Travel), greeting (Greetings), feelings (Feelings), health (Health)'
      : 'other (Khác), work (Công sở), daily (Đời sống), food (Ăn uống), shopping (Mua sắm), travel (Di chuyển), greeting (Chào hỏi), feelings (Cảm xúc), health (Sức khỏe)';
  try {
    const userTopics = await getUserTopics();
    if (userTopics && userTopics.length > 0) {
      topicsListDesc = userTopics
        .map((t) => `${t.key} (${t.is_default === false ? t.label : getTopic(t.key, reqLang).label})`)
        .join(', ');
    }
  } catch {}

  const promptText = buildProcessAudioOneCallPrompt({
    lang: reqLang,
    fieldKey,
    fieldLabel: field.label,
    fieldPrompt: field.prompt,
    isShortAudio,
    topicsListDesc,
  });

  const rawResult = await callGemini<{ transcribed_text?: string; items?: any[] }>(
    [
      { text: promptText },
      { inlineData: { mimeType, data: base64 } },
    ],
    AUDIO_ANALYSIS_SCHEMA,
    isShortAudio ? 750 : 1400,
    undefined,
    {
      lang: reqLang,
      taskProfile: GEMINI_TASK_PROFILES.AUDIO_TO_TRANSLATION,
      task: 'audio_study_single_call',
      turnId: options?.turnId,
      deadlineAtMs: options?.deadlineAtMs,
      totalBudgetMs: options?.totalBudgetMs,
      signal: options?.signal,
      nowFn: options?.nowFn,
      backgroundPass: 'skipped_one_call',
      audioDurationMs: durationMs,
      audioApproxBytes: approxBytes,
      sttSource: 'gemini',
      externalStages: {
        audio_file_validation_ms: validationMs,
        audio_encoding_or_upload_preparation_ms: encodingMs,
      },
    }
  );

  const rawTranscript = typeof rawResult?.transcribed_text === 'string' ? rawResult.transcribed_text.trim() : '';
  const spokenText = normalizeSafeTraditionalCjk(rawTranscript);
  if (!spokenText || isWhisperHallucination(spokenText)) {
    return {
      transcribed_text: '',
      items: [],
      terms: [],
      source: 'gemini',
    };
  }

  const cleanedItems: AISentenceItem[] = [];
  const allTerms: AITerm[] = [];
  const seenTermKeys = new Set<string>();
  for (const rawItem of rawResult?.items ?? []) {
    const valid = validateAndCleanSentenceItem(rawItem);
    if (valid) {
      cleanedItems.push(valid);
      for (const t of valid.terms) {
        const k = t.original_term.toLowerCase();
        if (!seenTermKeys.has(k)) {
          seenTermKeys.add(k);
          allTerms.push(t);
        }
      }
    }
  }

  return {
    transcribed_text: spokenText,
    items: cleanedItems,
    terms: allTerms,
    source: 'gemini',
  };
}

/**
 * Xử lý âm thanh ghi âm thuần Cloud (Gemini Multimodal).
 * Mặc định giữ tuyến 2 bước ổn định (`AUDIO_STT` + `TEXT_TRANSLATION` có cache/phrasebook);
 * chuyển sang one-call (`processAudioOneCall`) khi bật feature flag thử nghiệm `audio_one_call_enabled`.
 */
export async function processAudio(
  audioUri: string,
  fieldKey: string,
  durationMs?: number,
  appLanguage?: AppLanguage,
  options?: {
    oneCall?: boolean;
    turnId?: string;
    deadlineAtMs?: number;
    totalBudgetMs?: number;
    signal?: AbortSignal;
    nowFn?: () => number;
    bypassLocalShortcuts?: boolean;
  }
): Promise<AIAnalysisResult> {
  const reqLang = snapshotLang(appLanguage);
  const nowFn = options?.nowFn ?? Date.now;
  const turnId = options?.turnId ?? generateOpaqueTurnId();
  const totalBudgetMs = options?.totalBudgetMs ?? GEMINI_TASK_PROFILES.AUDIO_TO_TRANSLATION.totalBudgetMs;
  const deadlineAtMs = options?.deadlineAtMs ?? (nowFn() + totalBudgetMs);
  const useOneCall =
    options?.oneCall !== undefined
      ? options.oneCall
      : await getAudioOneCallEnabled().catch(() => false);
  if (useOneCall) {
    return processAudioOneCall(audioUri, fieldKey, durationMs, reqLang, {
      turnId,
      deadlineAtMs,
      totalBudgetMs,
      signal: options?.signal,
      nowFn,
    });
  }

  const isShortAudio = typeof durationMs === 'number' && durationMs > 0 && durationMs <= 1800;
  assertTurnNotExpiredOrAborted(reqLang, deadlineAtMs, nowFn, options?.signal);
  const { base64, mimeType, approxBytes, validationMs, encodingMs } = await audioUriToBase64(audioUri, reqLang);
  assertTurnNotExpiredOrAborted(reqLang, deadlineAtMs, nowFn, options?.signal);

  // Bước 1: Phiên âm lời nói qua Gemini Cloud (`AUDIO_STT`)
  const speechRes = await callGemini<{ text: string; pinyin?: string }>(
    [
      { text: buildProcessAudioSpeechPrompt(reqLang, isShortAudio) },
      { inlineData: { mimeType, data: base64 } },
    ],
    { type: 'OBJECT', properties: { text: { type: 'STRING' }, pinyin: { type: 'STRING' } }, required: ['text'] },
    isShortAudio ? 180 : 300,
    undefined,
    {
      lang: reqLang,
      taskProfile: GEMINI_TASK_PROFILES.AUDIO_STT,
      task: 'audio_stt_baseline',
      turnId,
      deadlineAtMs,
      totalBudgetMs,
      signal: options?.signal,
      nowFn,
      audioDurationMs: durationMs,
      audioApproxBytes: approxBytes,
      sttSource: 'gemini',
      externalStages: {
        audio_file_validation_ms: validationMs,
        audio_encoding_or_upload_preparation_ms: encodingMs,
      },
    }
  );

  const spokenText = speechRes?.text?.trim() ?? '';
  const spokenPinyin = speechRes?.pinyin?.trim();
  if (!spokenText || isWhisperHallucination(spokenText)) {
    return {
      transcribed_text: '',
      items: [],
      terms: [],
      source: 'gemini',
    };
  }

  // Bước 2: Kiểm tra Offline Phrasebook 0-token trước khi gọi analyzeText
  if (!options?.bypassLocalShortcuts) {
    try {
      const hasChinese = /[\u4e00-\u9fa5]/.test(spokenText);
      const offline = hasChinese
        ? await findOfflinePhraseChinese(spokenText)
        : await findOfflinePhraseFuzzy(spokenText);
      if (offline) {
        return {
          transcribed_text: spokenText,
          items: [
            {
              sentence_en: offline.en || spokenText,
              sentence_tw: offline.tw,
              pinyin: offline.pinyin,
              vi: offline.vi,
              topic: offline.category,
              chunks: [offline.tw],
              terms: [],
            },
          ],
          terms: [],
          source: 'offline',
        };
      }
    } catch {
      // bỏ qua lỗi tra phrasebook
    }
  }

  // Phân tích ngữ nghĩa chuyên ngành bằng analyzeText (có cache SQLite, chuẩn hóa Phồn thể)
  const analysis = await analyzeText(spokenText, fieldKey, spokenPinyin, reqLang, {
    task: 'audio_translation_baseline',
    turnId,
    deadlineAtMs,
    totalBudgetMs,
    signal: options?.signal,
    nowFn,
  });
  return {
    ...analysis,
    transcribed_text: spokenText,
    source: 'gemini',
  };
}

// ─── Phân tích cụm từ theo yêu cầu (On-demand Chunk Breakdown) ─────────────

export async function analyzeChunks(
  sentenceTw: string,
  existingChunks?: string[],
  appLanguage?: AppLanguage,
  options?: {
    signal?: AbortSignal;
    deadlineAtMs?: number;
    totalBudgetMs?: number;
    turnId?: string;
    nowFn?: () => number;
  }
): Promise<ChunkAnalysisItem[]> {
  const reqLang = snapshotLang(appLanguage);
  const normSentence = cleanChineseText(sentenceTw);
  const cacheKey = `b3:v1:${reqLang}:chunks:${normSentence}`;

  // Kiểm tra cache SQLite (locale-isolated; no legacy fallback)
  try {
    const cached = await getCache(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached) as ChunkAnalysisItem[];
      if (
        Array.isArray(parsed) &&
        parsed.length > 0 &&
        parsed.every((c) => c && typeof c.tw === 'string' && typeof c.pinyin === 'string')
      ) {
        return parsed;
      }
    }
  } catch {
    // bỏ qua
  }

  const promptText = buildAnalyzeChunksPrompt(reqLang, sentenceTw, existingChunks);

  const res = await callGemini<{ chunks: ChunkAnalysisItem[] }>(
    [{ text: promptText }],
    CHUNKS_SCHEMA,
    500,
    undefined,
    {
      lang: reqLang,
      taskProfile: GEMINI_TASK_PROFILES.LIGHTWEIGHT_LOOKUP,
      task: 'chunk_analysis',
      signal: options?.signal,
      deadlineAtMs: options?.deadlineAtMs,
      totalBudgetMs: options?.totalBudgetMs,
      turnId: options?.turnId,
      nowFn: options?.nowFn,
    }
  );

  const result = (res.chunks ?? []).filter((c) => c && typeof c.tw === 'string' && c.tw.trim());
  if (result.length > 0) {
    try {
      await setCache(cacheKey, JSON.stringify(result));
    } catch {
      // bỏ qua
    }
  }

  return result;
}

// ─── Giải thích từ trong ngữ cảnh cụ thể (In-Context Word Explanation) ──────

export async function explainWordInContext(
  word: string,
  fullSentence: string,
  fieldKey?: string,
  forceAI: boolean = false,
  appLanguage?: AppLanguage,
  options?: {
    signal?: AbortSignal;
    deadlineAtMs?: number;
    totalBudgetMs?: number;
    turnId?: string;
    nowFn?: () => number;
  }
): Promise<WordContextExplanation> {
  const reqLang = snapshotLang(appLanguage);
  const nowFn = options?.nowFn ?? Date.now;
  assertTurnNotExpiredOrAborted(reqLang, options?.deadlineAtMs, nowFn, options?.signal);
  const normWord = cleanChineseText(word.trim());
  const normSentence = cleanChineseText(fullSentence.trim());
  const cacheKey = `b3:v1:${reqLang}:wordctx:${normWord}:${normSentence}`;

  // 1. Kiểm tra cache SQLite (0ms, 0 API quota; locale-isolated, no unscoped fallback)
  if (!forceAI) {
    try {
      const cached = await getCache(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached) as WordContextExplanation;
        if (parsed && typeof parsed === 'object' && parsed.word && (parsed.vi_in_context || parsed.en_in_context)) {
          return { ...parsed, is_local: false };
        }
      }
    } catch {
      // bỏ qua lỗi đọc cache
    }

    // 2. Tra cứu kho từ vựng nội bộ (Local-First: 0ms, 0 token)
    try {
      const localVocab = await lookupLocalVocabulary(normWord || word.trim());
      if (localVocab) {
        const trustedEn = getTrustedLocalEnglishGloss(localVocab);
        const viFallback = localVocab.vi || localVocab.original_term || '';
        return {
          word: localVocab.tw_traditional || normWord,
          pinyin: localVocab.pinyin || '',
          vi_in_context: viFallback,
          en_in_context: trustedEn,
          general_meaning: reqLang === 'en' ? trustedEn : viFallback,
          general_meaning_vi: viFallback,
          general_meaning_en: trustedEn || undefined,
          example_tw: localVocab.context_sentence || undefined,
          example_vi: localVocab.context_note || undefined,
          example_en: undefined,
          is_local: true,
        };
      }
    } catch {
      // Tiếp tục xuống gọi Gemini nếu lỗi đọc DB
    }
  }

  // 3. Gọi Gemini API phân tích ngữ cảnh sâu
  const field = fieldKey ? getField(fieldKey, undefined, reqLang) : undefined;
  const promptText = buildWordContextPrompt(
    reqLang,
    word.trim(),
    fullSentence.trim(),
    field?.label,
    field?.prompt
  );

  try {
    const res = await callGemini<WordContextExplanation>(
      [{ text: promptText }],
      WORD_CONTEXT_SCHEMA,
      650,
      undefined,
      {
        lang: reqLang,
        taskProfile: GEMINI_TASK_PROFILES.LIGHTWEIGHT_LOOKUP,
        task: 'word_context',
        signal: options?.signal,
        deadlineAtMs: options?.deadlineAtMs,
        totalBudgetMs: options?.totalBudgetMs,
        turnId: options?.turnId,
        nowFn: options?.nowFn,
      }
    );

    const gm = res?.general_meaning?.trim() || '';
    const gmVi = res?.general_meaning_vi?.trim() || (reqLang === 'vi' ? gm : '');
    const gmEn = res?.general_meaning_en?.trim() || (reqLang === 'en' ? gm : '');

    const result: WordContextExplanation = {
      word: res?.word?.trim() || normWord,
      pinyin: res?.pinyin?.trim() || '',
      vi_in_context: res?.vi_in_context?.trim() || '',
      en_in_context: res?.en_in_context?.trim() || '',
      general_meaning: (reqLang === 'en' ? gmEn || gm : gmVi || gm) || gm,
      general_meaning_vi: gmVi || undefined,
      general_meaning_en: gmEn || undefined,
      example_tw: res?.example_tw ? res.example_tw.trim() : undefined,
      example_pinyin: res?.example_pinyin?.trim(),
      example_vi: res?.example_vi?.trim(),
      example_en: res?.example_en?.trim() || undefined,
      is_local: false,
    };

    if (result.vi_in_context || result.en_in_context) {
      try {
        await setCache(cacheKey, JSON.stringify(result));
      } catch {
        // bỏ qua lỗi cache
      }
    }

    return result;
  } catch (err: any) {
    if (err?.code === 'REQUEST_ABORTED' || options?.signal?.aborted) {
      throw err;
    }
    // 4. Fallback offline nếu mạng lỗi, không làm crash ứng dụng
    const offlineMsg = translate(reqLang, 'services.wordContextOfflineNote');
    return {
      word: normWord,
      pinyin: '',
      vi_in_context: `(Offline) ${normWord}`,
      en_in_context: `(Offline) ${normWord}`,
      general_meaning: offlineMsg,
      general_meaning_vi: reqLang === 'vi' ? offlineMsg : undefined,
      general_meaning_en: reqLang === 'en' ? offlineMsg : undefined,
      is_local: true,
    };
  }
}

// ─── Tự động phân loại Chủ đề thông minh với AI (Smart Topic Classifier) ────

/**
 * Tự động phân tích nội dung (từ hoặc câu) và đề xuất chủ đề phù hợp nhất.
 * Quét toàn bộ chủ đề của người dùng (custom topics + default topics).
 * Mặc định trả về 'other' ("Khác") nếu không có chủ đề nào trùng khớp hoặc AI không xác định được.
 */
export async function classifyTopicForContent(
  content: string,
  contextSentence?: string,
  appLanguage?: AppLanguage,
  options?: {
    signal?: AbortSignal;
    deadlineAtMs?: number;
    totalBudgetMs?: number;
    turnId?: string;
    nowFn?: () => number;
  }
): Promise<string> {
  const reqLang = snapshotLang(appLanguage);
  const nowFn = options?.nowFn ?? Date.now;
  assertTurnNotExpiredOrAborted(reqLang, options?.deadlineAtMs, nowFn, options?.signal);
  const trimmed = (content || '').trim();
  if (!trimmed) return 'other';

  try {
    const topics = await getUserTopics();
    const candidateKeys = new Set(topics.map((t) => t.key.toLowerCase()));

    // 1. Cache (strictly locale-neutral topic_key validated against candidateKeys)
    const cacheKey = `topic_clf:${normalizeSearchText(trimmed).slice(0, 40)}`;
    const cached = await getCache(cacheKey);
    if (cached && candidateKeys.has(cached.toLowerCase())) {
      return cached.toLowerCase();
    }

    // 2. Khớp nhanh từ khóa cục bộ nếu nội dung chứa trực tiếp tên chủ đề (vi hoặc en / custom label)
    const normContent = normalizeSearchText(trimmed + ' ' + (contextSentence || ''));
    for (const t of topics) {
      if (t.key === 'other') continue;
      const candidateLabels = [t.label];
      if (t.is_default !== false) {
        candidateLabels.push(getTopic(t.key, 'vi').label, getTopic(t.key, 'en').label);
      }
      if (candidateLabels.some((lbl) => {
        const normLabel = normalizeSearchText(lbl);
        return normLabel.length >= 3 && normContent.includes(normLabel);
      })) {
        await setCache(cacheKey, t.key);
        return t.key;
      }
    }

    assertTurnNotExpiredOrAborted(reqLang, options?.deadlineAtMs, nowFn, options?.signal);

    // 3. Gọi Gemini phân loại thông minh
    const topicPromptList = topics
      .map((t) => `- "${t.key}": ${t.is_default === false ? t.label : getTopic(t.key, reqLang).label}`)
      .join('\n');
    const prompt = buildClassifyTopicPrompt(reqLang, trimmed, contextSentence, topicPromptList);

    const res = await callGemini<{ topic_key?: string }>(
      [{ text: prompt }],
      {
        type: 'OBJECT',
        properties: {
          topic_key: { type: 'STRING' },
        },
        required: ['topic_key'],
      },
      256,
      undefined,
      {
        lang: reqLang,
        taskProfile: GEMINI_TASK_PROFILES.LIGHTWEIGHT_LOOKUP,
        task: 'topic_classification',
        signal: options?.signal,
        deadlineAtMs: options?.deadlineAtMs,
        totalBudgetMs: options?.totalBudgetMs,
        turnId: options?.turnId,
        nowFn: options?.nowFn,
      }
    );

    const picked = (res?.topic_key || '').trim().toLowerCase();
    const finalTopic = candidateKeys.has(picked) ? picked : 'other';

    await setCache(cacheKey, finalTopic);
    return finalTopic;
  } catch (err: any) {
    if (err?.code === 'REQUEST_ABORTED' || options?.signal?.aborted) {
      throw err;
    }
    console.warn('classifyTopicForContent error, fallback to other:', sanitizeErrorForLog(err));
    return 'other';
  }
}

// ─── Trợ lý Diễn đạt theo Ngữ cảnh thực tế (Tư duy người Đài Loan) ─────────

// ─── Trợ lý AI Chatbot chuyên sâu tiếng Trung Phồn thể Đài Loan ───────────────

const SIMPLIFIED_TO_TRADITIONAL: Record<string, string> = {
  '还': '還',
  '里': '裡',
  '裏': '裡',
  '移动': '移動',
  '动': '動',
  '时': '時',
  '后': '後',
  '么': '麼',
  '请': '請',
  '问': '問',
  '给': '給',
  '说': '說',
  '车': '車',
  '站': '站',
  '门': '門',
  '开': '開',
  '关': '關',
  '帮': '幫',
  '让': '讓',
  '挤': '擠',
  '过': '過',
  '这': '這',
  '个': '個',
  '点': '點',
  '边': '邊',
  '样': '樣',
  '对': '對',
  '谢': '謝',
  '会': '會',
  '没': '沒',
  '态': '態',
  '度': '度',
  '识': '識',
  '发': '發',
  '现': '現',
  '线': '線',
};

/**
 * Phễu làm sạch tiếng Trung Phồn thể Đài Loan (0ms, Local Fail-Safe):
 * - Tự động đổi Giản thể sang Phồn thể
 * - Tách bỏ liên từ '- 或者 -', '/', '或是' nếu model lỡ nối nhiều câu
 * - Tẩy sạch từ tiếng Anh hoặc ghi chú tiếng Việt lọt vào câu tiếng Trung
 */
export function cleanChineseSentence(text: string): string {
  if (!text) return '';
  let cleaned = normalizeSafeTraditionalCjk(text.trim());
  // 1. Chuyển đổi các chữ Giản thể thường gặp sang Phồn thể Đài Loan (bảo toàn ASCII/tiếng Anh)
  for (const [simp, trad] of Object.entries(SIMPLIFIED_TO_TRADITIONAL)) {
    cleaned = cleaned.replaceAll(simp, trad);
  }
  // 2. Tách nếu có liên từ '- 或者 -' hoặc '/' hay '或是'
  if (/[-–—]\s*或者\s*[-–—]|\/|\s+或是\s+/.test(cleaned)) {
    const parts = cleaned.split(/[-–—]\s*或者\s*[-–—]|\/|\s+或是\s+/);
    if (parts.length > 0 && parts[0].trim()) {
      cleaned = parts[0].trim();
    }
  }
  // 3. Loại bỏ các phần chú thích tiếng Việt trong ngoặc nếu bị lọt vào câu tiếng Trung
  // (không xóa các cụm ASCII/tiếng Anh hợp lệ như (API) hoặc code-switching như LINE Pay, Slack)
  cleaned = cleaned.replace(/\([^)]*[À-ỹ][^)]*\)/g, '');
  // 4. Loại bỏ khoảng trắng tùy tiện giữa các chữ Hán, giữ nguyên khoảng trắng quanh từ tiếng Anh
  while (/([\u4e00-\u9fa5])\s+([\u4e00-\u9fa5])/.test(cleaned)) {
    cleaned = cleaned.replace(/([\u4e00-\u9fa5])\s+([\u4e00-\u9fa5])/g, '$1$2');
  }
  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  return cleaned;
}

export interface AiChatReply {
  content: string; // Nội dung hội thoại / giải thích theo appLanguage
  tw?: string; // Câu hoặc từ vựng Phồn thể chuẩn Đài Loan (nếu có)
  pinyin?: string; // Bính âm có dấu thanh
  vi?: string; // Nghĩa tiếng Việt của câu/từ
  en?: string; // Nghĩa tiếng Anh của câu/từ
  explanation?: string; // Lưu ý ngữ pháp / văn hóa Đài súc tích
  phrase_role?: PhraseRole; // Vai trò: 'recommended' | 'quote' | 'analysis' | 'vocab'
  metadata?: string; // JSON chuỗi của AiChatMetadata (dành cho chế độ Reasoning & EN gloss)
}

export function buildAiChatResponseSchema(lang: AppLanguage = 'vi') {
  const isEn = lang === 'en';
  return {
    type: 'OBJECT',
    properties: {
      tw: { type: 'STRING' },
      pinyin: {
        type: 'STRING',
        description: isEn
          ? 'Accurate Latin Hanyu Pinyin with tone marks corresponding 1-for-1 to each Hanzi in "tw" (e.g., "Qǐngwèn..."). Never put Hanzi here or assign corrected-sentence Pinyin to an unedited string in "tw".'
          : 'Phiên âm chữ La-tinh Hanyu Pinyin có dấu thanh điệu chuẩn xác, tương ứng 1-1 với chính xác từng chữ Hán trong trường "tw" (ví dụ: "Qǐngwèn..."). Tuyệt đối KHÔNG ĐƯỢC điền chữ Hán vào trường này và KHÔNG ĐƯỢC lấy bính âm của câu đã sửa hay câu khác gán vào.',
      },
      vi: { type: 'STRING' },
      en: {
        type: 'STRING',
        description: isEn
          ? 'Concise natural English translation of "tw" (or "" when "tw" is empty).'
          : 'Nghĩa tiếng Anh ngắn gọn của "tw" (hoặc "" nếu "tw" rỗng).',
      },
      explanation: { type: 'STRING' },
      content: { type: 'STRING' },
      phrase_role: {
        type: 'STRING',
        enum: ['recommended', 'quote', 'analysis', 'vocab'],
        description: isEn
          ? "Role of 'tw': 'recommended' (suggested learner line), 'quote' (quoted line from colleague/partner), 'analysis' (learner sentence being analyzed), 'vocab' (single term or culture/theory Q&A)."
          : "Vai trò của 'tw': 'recommended' (câu khuyên người học nói), 'quote' (câu trích dẫn lời đối tác/người khác), 'analysis' (câu đang mổ xẻ phân tích lỗi/ngữ pháp), 'vocab' (từ vựng đơn lẻ hoặc câu hỏi lý thuyết/văn hóa).",
      },
    },
    required: ['content'],
  };
}

export type Pass2FallbackReason =
  | 'DEADLINE_EXCEEDED'
  | 'TIMEOUT'
  | 'SERVICE_UNAVAILABLE'
  | 'RATE_LIMITED'
  | 'BILLING_ERROR'
  | 'AUTH_ERROR'
  | 'BAD_REQUEST'
  | 'INVALID_RESPONSE'
  | 'NETWORK_ERROR'
  | 'PASS2_FAILED';

export function resolvePartialReasoningNoticeKey(
  reason?: string
):
  | 'aiChat.partialReasoningNote'
  | 'aiChat.partialReasoningServiceNote'
  | 'aiChat.partialReasoningAuthBillingNote'
  | 'aiChat.partialReasoningValidationNote' {
  switch (reason) {
    case 'SERVICE_UNAVAILABLE':
    case 'RATE_LIMITED':
    case 'NETWORK_ERROR':
      return 'aiChat.partialReasoningServiceNote';
    case 'BILLING_ERROR':
    case 'AUTH_ERROR':
      return 'aiChat.partialReasoningAuthBillingNote';
    case 'BAD_REQUEST':
    case 'INVALID_RESPONSE':
    case 'PASS2_FAILED':
      return 'aiChat.partialReasoningValidationNote';
    case 'DEADLINE_EXCEEDED':
    case 'TIMEOUT':
    default:
      return 'aiChat.partialReasoningNote';
  }
}

export function classifyReasoningPass2Failure(
  err: any,
  remainingMs: number
): { code: Pass2FallbackReason; errorCategory: string; status: number | null } {
  const errCode = String(err?.code || '');
  const errStatus = typeof err?.status === 'number' ? err.status : null;
  const errName = String(err?.name || '');
  const errMsg = String(err?.message || '');

  if (errCode === 'DEADLINE_EXCEEDED' || remainingMs <= 0) {
    return { code: 'DEADLINE_EXCEEDED', errorCategory: 'deadline_exceeded', status: 504 };
  }
  if (errCode === 'HTTP_429_BILLING') {
    return { code: 'BILLING_ERROR', errorCategory: 'http_429_billing_or_tier', status: 429 };
  }
  if (errCode === 'HTTP_429_QUOTA' || errStatus === 429) {
    return { code: 'RATE_LIMITED', errorCategory: 'rate_limit_429', status: 429 };
  }
  if (errCode === 'HTTP_401' || errCode === 'HTTP_403' || errStatus === 401 || errStatus === 403) {
    return { code: 'AUTH_ERROR', errorCategory: 'auth_error', status: errStatus ?? 403 };
  }
  if (errCode === 'HTTP_400' || errStatus === 400) {
    return { code: 'BAD_REQUEST', errorCategory: 'bad_request', status: 400 };
  }
  if (
    errCode === 'INVALID_AI_CHAT_RESPONSE' ||
    errCode === 'JSON_PARSE_ERROR' ||
    errName === 'SyntaxError'
  ) {
    return { code: 'INVALID_RESPONSE', errorCategory: 'validation_failed', status: errStatus ?? 200 };
  }
  if (errName === 'AbortError' || errName === 'TimeoutError' || errCode === 'HTTP_TIMEOUT') {
    return { code: 'TIMEOUT', errorCategory: 'timeout', status: 504 };
  }
  if (
    errCode === 'MODELS_BUSY' ||
    errStatus === 500 ||
    errStatus === 502 ||
    errStatus === 503 ||
    errStatus === 504
  ) {
    return { code: 'SERVICE_UNAVAILABLE', errorCategory: 'overload_503', status: errStatus ?? 503 };
  }
  if (
    errCode === 'NETWORK_OFFLINE' ||
    errMsg.includes('Network request failed') ||
    errMsg.includes('Failed to fetch')
  ) {
    return { code: 'NETWORK_ERROR', errorCategory: 'network_failure', status: null };
  }
  return { code: 'PASS2_FAILED', errorCategory: 'unknown_error', status: errStatus };
}

function sanitizeAiChatPinyin(rawPinyin: unknown): string {
  const { pinyin } = sanitizeParentheticalHanziFromPinyin(String(rawPinyin ?? ''));
  const cleaned = pinyin.trim();
  if (!cleaned || /[\u4e00-\u9fa5]/.test(cleaned)) {
    return '';
  }
  return cleaned;
}

function buildAiChatReasoningSchema(lang: AppLanguage, includeAuditNotes: boolean) {
  const isEnLang = lang === 'en';
  const baseProperties: Record<string, any> = {
    thought_summary: {
      type: 'STRING',
      description: isEnLang
        ? 'Concise pedagogical note for the learner explaining expression choice or context nuances.'
        : 'Giải thích sư phạm súc tích dành cho người học về lý do chọn cách diễn đạt hoặc lưu ý ngữ cảnh.',
    },
    content: { type: 'STRING' },
    primary_phrase: {
      type: 'OBJECT',
      properties: {
        tw: { type: 'STRING' },
        pinyin: {
          type: 'STRING',
          description: isEnLang
            ? 'Accurate Latin Hanyu Pinyin with tone marks corresponding 1-for-1 to each Hanzi in "tw" (e.g., "Qǐngwèn..."). Never put Hanzi here or assign corrected-sentence Pinyin to an unedited string in "tw".'
            : 'Phiên âm chữ La-tinh Hanyu Pinyin có dấu thanh điệu chuẩn xác, tương ứng 1-1 với chính xác từng chữ Hán trong trường "tw" (ví dụ: "Qǐngwèn..."). Tuyệt đối KHÔNG ĐƯỢC điền chữ Hán vào trường này và KHÔNG ĐƯỢC lấy bính âm của câu đã sửa hay câu khác gán vào.',
        },
        vi: { type: 'STRING' },
        en: { type: 'STRING' },
        explanation: { type: 'STRING' },
        role: {
          type: 'STRING',
          enum: ['recommended', 'quote', 'analysis', 'vocab'],
          description: isEnLang
            ? "Role of 'tw': 'recommended' (suggested learner line), 'quote' (quoted line from colleague/partner), 'analysis' (learner sentence being analyzed), 'vocab' (single term or culture/theory Q&A)."
            : "Vai trò của 'tw': 'recommended' (câu khuyên người học nói), 'quote' (câu trích dẫn lời đối tác/người khác), 'analysis' (câu đang mổ xẻ phân tích lỗi/ngữ pháp), 'vocab' (từ vựng đơn lẻ hoặc câu hỏi lý thuyết/văn hóa).",
        },
      },
      required: ['tw', 'pinyin', 'vi', 'explanation'],
    },
    variations: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          tw: { type: 'STRING' },
          pinyin: { type: 'STRING' },
          vi: { type: 'STRING' },
          en: { type: 'STRING' },
          tag: { type: 'STRING' },
        },
        required: ['tw', 'pinyin', 'vi', 'tag'],
      },
    },
    key_words: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          word: { type: 'STRING' },
          pinyin: { type: 'STRING' },
          meaning: { type: 'STRING' },
        },
        required: ['word', 'pinyin', 'meaning'],
      },
    },
    cultural_insight: { type: 'STRING' },
  };

  const baseRequired = [
    'thought_summary',
    'content',
    'primary_phrase',
    'variations',
    'key_words',
    'cultural_insight',
  ];

  if (includeAuditNotes) {
    return {
      type: 'OBJECT',
      properties: {
        audit_notes: {
          type: 'STRING',
          description: isEnLang
            ? 'Internal technical audit log (list issues detected and corrected, or confirm the draft meets standards).'
            : 'Nhật ký kiểm định kỹ thuật nội bộ (liệt kê các lỗi được phát hiện và đã sửa, hoặc xác nhận bản nháp đã chuẩn).',
        },
        ...baseProperties,
      },
      required: ['audit_notes', ...baseRequired],
    };
  }

  return {
    type: 'OBJECT',
    properties: baseProperties,
    required: baseRequired,
  };
}

function normalizeAiChatStructuredResult(
  parsed: any,
  reqLang: AppLanguage,
  partial?: { partialReasoning: boolean; pass2FallbackReason: Pass2FallbackReason }
): AiChatReply {
  const rawTw = (parsed?.primary_phrase?.tw || '').trim();
  const primaryTw = rawTw ? normalizeSafeTraditionalCjk(cleanChineseSentence(rawTw)) : '';
  const primaryPinyin = sanitizeAiChatPinyin(parsed?.primary_phrase?.pinyin);
  const primaryVi = (parsed?.primary_phrase?.vi || '').trim();
  const primaryEn = (parsed?.primary_phrase?.en || '').trim();
  const primaryExp = (parsed?.primary_phrase?.explanation || '').trim();

  const variations = Array.isArray(parsed?.variations)
    ? parsed.variations
        .map((v: any) => ({
          tw: normalizeSafeTraditionalCjk(cleanChineseSentence(v?.tw || '')),
          pinyin: sanitizeAiChatPinyin(v?.pinyin),
          vi: (v?.vi || '').trim(),
          en: (v?.en || '').trim(),
          tag: (v?.tag || '').trim(),
        }))
        .filter((v: any) => !!v.tw)
    : [];

  const keyWords = Array.isArray(parsed?.key_words)
    ? parsed.key_words
        .map((k: any) => ({
          word: normalizeSafeTraditionalCjk(cleanChineseSentence(k?.word || '')),
          pinyin: sanitizeAiChatPinyin(k?.pinyin),
          meaning: (k?.meaning || '').trim(),
        }))
        .filter((k: any) => !!k.word)
    : [];

  const chatCheck = validateAiChatResponse({
    content: parsed?.content,
    tw: primaryTw,
    pinyin: primaryPinyin,
  });
  if (!chatCheck.valid) {
    throw taggedError(
      `${translate(reqLang, 'services.aiChatInvalidStructure')} (${chatCheck.errors.join(', ')})`,
      'INVALID_AI_CHAT_RESPONSE'
    );
  }

  // Nếu primaryTw rỗng thì pinyin, vi, en, explanation cũng rỗng (ẩn hoàn toàn thẻ trên giao diện)
  const finalTw = primaryTw;
  const finalPinyin = finalTw ? primaryPinyin : '';
  const finalVi = finalTw ? primaryVi : '';
  const finalEn = finalTw ? primaryEn : '';
  const finalExp = finalTw ? primaryExp : '';

  const primaryRole =
    extractValidPhraseRole({
      phrase_role: parsed?.primary_phrase?.role ?? parsed?.primary_phrase?.phrase_role,
    }) || resolvePhraseRole({ tw: finalTw, content: parsed?.content });

  const metadata = JSON.stringify({
    ...(finalEn ? { en: finalEn } : {}),
    thought_summary: (parsed?.thought_summary || '').trim(),
    variations,
    key_words: keyWords,
    cultural_insight: (parsed?.cultural_insight || '').trim(),
    phrase_role: primaryRole,
    ...(partial?.partialReasoning
      ? {
          partial_reasoning: true,
          pass2_fallback_reason: partial.pass2FallbackReason,
        }
      : {}),
  });

  return {
    content: String(parsed?.content || '').trim(),
    tw: finalTw,
    pinyin: finalPinyin,
    vi: finalVi,
    en: finalEn,
    explanation: finalExp,
    phrase_role: primaryRole,
    metadata,
  };
}

export const AI_CHAT_RESPONSE_SCHEMA = buildAiChatResponseSchema('vi');

/**
 * Gửi tin nhắn tới Trợ lý AI Chatbot chuyên tiếng Trung Phồn thể Đài Loan.
 * - Giới hạn phạm vi: chỉ hỗ trợ tiếng Trung Phồn thể, từ chối câu hỏi ngoài lề <15 từ.
 * - Rolling context: chỉ lấy tối đa 4 tin nhắn gần nhất.
 * - Tự động học từ feedback sửa lỗi trước đây của người dùng.
 */
export async function sendAiChatMessage(
  userQuery: string,
  history: { role: 'user' | 'assistant'; content: string }[] = [],
  recentFeedbacks: AiChatFeedback[] = [],
  mode: 'flash' | 'reasoning' = 'flash',
  appLanguage?: AppLanguage,
  options?: {
    signal?: AbortSignal;
    deadlineAtMs?: number;
    totalBudgetMs?: number;
    turnId?: string;
    nowFn?: () => number;
  }
): Promise<AiChatReply> {
  const reqLang = snapshotLang(appLanguage);
  const nowFn = options?.nowFn ?? Date.now;
  const query = (userQuery || '').trim();
  if (!query) {
    throw taggedError(translate(reqLang, 'services.aiChatEmptyQuery'), 'AI_CHAT_EMPTY_QUERY');
  }

  const isReasoning = mode === 'reasoning';
  const profile = isReasoning ? GEMINI_TASK_PROFILES.AI_CHAT_REASONING : GEMINI_TASK_PROFILES.AI_CHAT;
  const totalBudgetMs = options?.totalBudgetMs ?? profile.totalBudgetMs;
  const deadlineAtMs = options?.deadlineAtMs ?? (nowFn() + totalBudgetMs);
  const turnId = options?.turnId ?? generateOpaqueTurnId();
  assertTurnNotExpiredOrAborted(reqLang, deadlineAtMs, nowFn, options?.signal);

  // 1. Rolling context window: chỉ gửi tối đa 4 tin nhắn gần nhất (2 lượt hỏi-đáp)
  const historySection = buildAiChatHistorySection(reqLang, history);

  // 2. Tích hợp dữ liệu học hỏi từ phản hồi / sửa lỗi trước đây của người dùng
  const feedbackSection = buildAiChatFeedbackSection(reqLang, recentFeedbacks);

  try {
    // ══════════════════════════════════════════════════════════════════════════
    // ⚡ CHẾ ĐỘ 1: FLASH (Siêu tốc, task-focused, thinkingLevel: 'minimal')
    // ══════════════════════════════════════════════════════════════════════════
    if (!isReasoning) {
      const flashSystem = buildAiChatFlashSystem(reqLang, feedbackSection);

      const reply = await callGemini<AiChatReply>(
        [{ text: buildAiChatFlashUserPrompt(reqLang, historySection, query) }],
        buildAiChatResponseSchema(reqLang),
        1200,
        flashSystem,
        {
          taskProfile: GEMINI_TASK_PROFILES.AI_CHAT,
          task: 'ai_chat_flash',
          thinkingLevel: 'minimal',
          lang: reqLang,
          signal: options?.signal,
          deadlineAtMs,
          totalBudgetMs,
          turnId,
          nowFn,
        }
      );

      if (reply && typeof reply === 'object') {
        reply.tw = reply.tw ? normalizeSafeTraditionalCjk(cleanChineseSentence(reply.tw)) : '';
        if (!reply.tw) {
          reply.pinyin = '';
          reply.vi = '';
          reply.en = '';
          reply.explanation = '';
        } else {
          reply.en = typeof reply.en === 'string' ? reply.en.trim() : '';
        }
        if (typeof reply.pinyin === 'string') {
          if (/[\u4e00-\u9fa5]/.test(reply.pinyin)) {
            reply.pinyin = '';
          } else {
            reply.pinyin = reply.pinyin.trim();
          }
        }
      }

      const flashCheck = validateAiChatResponse({
        content: reply?.content,
        tw: reply?.tw,
        pinyin: reply?.pinyin,
      });
      if (!flashCheck.valid) {
        throw taggedError(
          `${translate(reqLang, 'services.aiChatInvalidStructure')} (${flashCheck.errors.join(', ')})`,
          'INVALID_AI_CHAT_RESPONSE'
        );
      }

      const validRole = extractValidPhraseRole(reply);
      reply.phrase_role = validRole ?? (reply.tw
        ? resolvePhraseRole({ tw: reply.tw, content: reply.content })
        : 'vocab');
      if (reply.en && !reply.metadata) {
        reply.metadata = JSON.stringify({
          en: reply.en,
          phrase_role: reply.phrase_role,
        });
      }
      return reply;
    }

    // ══════════════════════════════════════════════════════════════════════════
    // 🧠 CHẾ ĐỘ 2: REASONING (2 lượt chia sẻ cùng 1 turn deadline)
    // ══════════════════════════════════════════════════════════════════════════
    // LƯỢT 1: Tạo bản phác thảo có cấu trúc learner-safe (giới hạn <= 14s để chừa ngân sách Lượt 2)
    const pass1System = buildAiChatReasoningPass1System(reqLang, feedbackSection);
    const pass1Budget = Math.min(14_000, Math.max(5_000, Math.floor(totalBudgetMs * 0.42)));
    const pass1DeadlineAtMs = Math.min(deadlineAtMs, nowFn() + pass1Budget);
    const pass1Schema = buildAiChatReasoningSchema(reqLang, false);

    let pass1Raw: any = null;
    let pass1Model = 'unknown';
    let pass1Normalized: AiChatReply | null = null;
    let pass1DraftForPass2 = '';

    const p1Result = await callGeminiWithMeta<any>(
      [{ text: buildAiChatReasoningPass1Prompt(reqLang, historySection, query) }],
      pass1Schema,
      2800,
      pass1System,
      {
        taskProfile: GEMINI_TASK_PROFILES.AI_CHAT_REASONING,
        task: 'ai_chat_reasoning',
        thinkingLevel: 'low',
        lang: reqLang,
        signal: options?.signal,
        deadlineAtMs: pass1DeadlineAtMs,
        totalBudgetMs: pass1Budget,
        maxAttempts: 3,
        turnId,
        nowFn,
      }
    );

    pass1Raw = p1Result.data;
    pass1Model = p1Result.meta?.model || 'unknown';

    if (pass1Raw && typeof pass1Raw === 'object' && typeof pass1Raw.content === 'string') {
      // Xác thực cấu trúc Pass 1 ngay để bảo đảm fallback (nếu Pass 2 lỗi) luôn hữu ích & đúng schema
      pass1Normalized = normalizeAiChatStructuredResult(pass1Raw, reqLang);
      pass1DraftForPass2 = JSON.stringify({
        thought_summary: pass1Raw.thought_summary || '',
        content: pass1Normalized.content,
        primary_phrase: {
          tw: pass1Normalized.tw,
          pinyin: pass1Normalized.pinyin,
          vi: pass1Normalized.vi,
          en: pass1Normalized.en,
          explanation: pass1Normalized.explanation,
          role: pass1Normalized.phrase_role,
        },
        variations: JSON.parse(pass1Normalized.metadata || '{}').variations || [],
        key_words: JSON.parse(pass1Normalized.metadata || '{}').key_words || [],
        cultural_insight: JSON.parse(pass1Normalized.metadata || '{}').cultural_insight || '',
      });
    } else {
      const legacyDraft = (typeof pass1Raw === 'string' ? pass1Raw : pass1Raw?.draft || '').trim();
      if (!legacyDraft) {
        throw taggedError(
          translate(reqLang, 'services.aiChatInvalidStructure'),
          'INVALID_AI_CHAT_RESPONSE'
        );
      }
      pass1DraftForPass2 = legacyDraft;
    }

    // Kiểm tra caller abort hoặc hết tổng ngân sách trước khi mở Lượt 2
    if (options?.signal?.aborted) {
      throw taggedError(translate(reqLang, 'services.apiDeadlineExceeded'), 'REQUEST_ABORTED', {
        nonRetryableGeminiError: true,
      });
    }

    const MIN_PASS2_REMAINING_MS = 4_000;
    const remainingForPass2 = deadlineAtMs - nowFn();
    if (remainingForPass2 < MIN_PASS2_REMAINING_MS) {
      if (pass1Normalized) {
        appendDiagnostic({
          timestamp: nowFn(),
          turnId,
          logicalCallCount: 1,
          httpAttemptCount: 0,
          retryCount: 0,
          model: pass1Model,
          status: 504,
          latencyMs: Math.max(0, totalBudgetMs - Math.max(0, remainingForPass2)),
          cacheHit: false,
          task: 'ai_chat_reasoning',
          errorCategory: 'deadline_exceeded',
          guardrailWarnings: ['partial_reasoning:true', 'pass2_reason:DEADLINE_EXCEEDED'],
        });
        return normalizeAiChatStructuredResult(pass1Raw, reqLang, {
          partialReasoning: true,
          pass2FallbackReason: 'DEADLINE_EXCEEDED',
        });
      }
      throw taggedError(translate(reqLang, 'services.apiDeadlineExceeded'), 'DEADLINE_EXCEEDED', {
        nonRetryableGeminiError: true,
      });
    }

    // LƯỢT 2: Kiểm định độc lập trong phần ngân sách còn lại của turn
    const pass2System = buildAiChatReasoningPass2System(reqLang);
    const pass2Schema = buildAiChatReasoningSchema(reqLang, true);
    const pass2Prompt = buildAiChatReasoningPass2Prompt(reqLang, query, pass1DraftForPass2);
    const pass2MaxAttempts = Math.min(4, Math.max(2, Math.floor(remainingForPass2 / 4_000)));

    let parsed: any;
    try {
      const p2Result = await callGeminiWithMeta<any>(
        [{ text: pass2Prompt }],
        pass2Schema,
        3500,
        pass2System,
        {
          taskProfile: GEMINI_TASK_PROFILES.AI_CHAT_REASONING,
          task: 'ai_chat_reasoning',
          thinkingLevel: 'medium',
          lang: reqLang,
          signal: options?.signal,
          deadlineAtMs,
          totalBudgetMs: Math.max(1, remainingForPass2),
          maxAttempts: pass2MaxAttempts,
          turnId,
          nowFn,
        }
      );
      parsed = p2Result.data;

      // Không ghi audit_notes chứa nội dung người dùng vào console log kể cả ở chế độ phát triển
      if (typeof __DEV__ !== 'undefined' && __DEV__ && parsed?.audit_notes) {
        console.log('[Reasoning Audit Delta] Audit pass completed.');
      }

      // LƯỢT 3: Phễu lọc an toàn bằng Code (Programmatic Sanitizer + Safe S2T + Schema Validation)
      return normalizeAiChatStructuredResult(parsed, reqLang);
    } catch (p2Err: any) {
      if (p2Err?.code === 'REQUEST_ABORTED' || options?.signal?.aborted) {
        throw p2Err;
      }
      if (pass1Normalized) {
        const failure = classifyReasoningPass2Failure(p2Err, deadlineAtMs - nowFn());
        appendDiagnostic({
          timestamp: nowFn(),
          turnId,
          logicalCallCount: 1,
          httpAttemptCount: 0,
          retryCount: 0,
          model: pass1Model,
          status: failure.status,
          latencyMs: Math.max(0, totalBudgetMs - Math.max(0, deadlineAtMs - nowFn())),
          cacheHit: false,
          task: 'ai_chat_reasoning',
          errorCategory: failure.errorCategory,
          guardrailWarnings: ['partial_reasoning:true', `pass2_reason:${failure.code}`],
        });
        return normalizeAiChatStructuredResult(pass1Raw, reqLang, {
          partialReasoning: true,
          pass2FallbackReason: failure.code,
        });
      }
      throw p2Err;
    }
  } catch (err: any) {
    if (err?.code === 'REQUEST_ABORTED' || options?.signal?.aborted) {
      throw err;
    }
    console.error('sendAiChatMessage error:', sanitizeErrorForLog(err));
    throw taggedError(
      translate(reqLang, 'services.aiChatReplyError', {
        detail: err?.message || translate(reqLang, 'services.aiChatConnectionError'),
      }),
      err?.code || 'AI_CHAT_ERROR',
      {
        nonRetryableGeminiError: err?.nonRetryableGeminiError,
        retryAfterSec: err?.retryAfterSec,
      }
    );
  }
}

export async function generateSituationalPhrases(
  contextDescription: string,
  appLanguage?: AppLanguage
): Promise<SituationalPhraseResult> {
  const reqLang = snapshotLang(appLanguage);
  const prompt =
    reqLang === 'en'
      ? `Natural Taiwanese Mandarin expression for this situation: "${contextDescription}"`
      : `Cách diễn đạt chuẩn Đài Loan trong ngữ cảnh: "${contextDescription}"`;
  const res = await sendAiChatMessage(prompt, [], [], 'flash', reqLang);
  return {
    tw: res.tw || '',
    pinyin: res.pinyin || '',
    vi: res.vi || '',
    chunks: res.tw ? [res.tw] : [],
    cultural_note: res.explanation || res.content || '',
    suggested_topic: 'other',
  };
}

// ─── Dịch siêu tốc 2 thì (Instant 2-Pass Translation) ──────────────────────

export interface InstantTranslationResult {
  spoken_text: string;
  translation_tw: string;
  pinyin: string;
  translation_vi: string;
  translation_en: string;
  chunks?: string[];
  source: 'offline' | 'local' | 'gemini';
}

export interface BackgroundAnalysisResult {
  chunks: string[];
  terms: AITerm[];
  natural_note?: string;
}

/**
 * Pass 1: Dịch tức thì siêu tốc (~0.5s - 0.7s)
 * - Kiểm tra trước Offline Phrasebook & Fuzzy Cache (0ms, 0 tokens)
 * - Prompt tối giản, 0 thinking tokens, trả về chữ Phồn thể + Pinyin ngay lập tức
 */
export async function translateInstantFirstPass(
  spokenText: string,
  sender: 'me' | 'partner',
  fieldKey: string = 'daily',
  options?: {
    register?: SpeechRegister;
    contextTurns?: ContextTurnInput[];
    sessionId?: string;
    nowMs?: number;
    lang?: AppLanguage;
    turnId?: string;
    deadlineAtMs?: number;
    totalBudgetMs?: number;
    signal?: AbortSignal;
    nowFn?: () => number;
    backgroundPass?: DiagnosticBackgroundPassState;
    bypassLocalShortcuts?: boolean;
  }
): Promise<InstantTranslationResult> {
  const reqLang = snapshotLang(options?.lang);
  const trimmed = spokenText.trim();
  if (!trimmed) {
    throw taggedError(translate(reqLang, 'services.emptyInput'), 'EMPTY_INPUT');
  }

  const field = getField(fieldKey, undefined, reqLang);
  const register: SpeechRegister = options?.register === 'casual' ? 'casual' : 'polite';
  const nowMs = options?.nowMs ?? Date.now();
  const isCtxDependent = isContextDependentUtterance(trimmed, sender);
  const eligibleContext = isCtxDependent
    ? selectEligibleContextTurns(options?.contextTurns ?? [], options?.sessionId, trimmed, nowMs)
    : [];
  const usedContext = eligibleContext.length > 0;
  const contextFingerprint = usedContext ? buildContextFingerprint(eligibleContext) : 'none';

  // 1. Kiểm tra Offline Phrasebook hai chiều chỉ khi câu độc lập (không phụ thuộc ngữ cảnh)
  if (!usedContext && !options?.bypassLocalShortcuts) {
    if (sender === 'me') {
      const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
      if (wordCount <= 3) {
        try {
          const match = await findOfflinePhraseFuzzy(trimmed);
          if (match) {
            console.log('[FastTrack] Offline Phrasebook match (VI).');
            appendDiagnostic({
              timestamp: (options?.nowFn ?? Date.now)(),
              turnId: options?.turnId,
              logicalCallCount: 0,
              httpAttemptCount: 0,
              generateContentAttempts: 0,
              discoveryRequests: 0,
              retryCount: 0,
              fallbackCount: 0,
              model: 'offline_phrasebook',
              status: null,
              latencyMs: 0,
              cacheHit: true,
              cacheSource: 'offline_phrasebook',
              backgroundPass: options?.backgroundPass,
              task: 'audio_translation_baseline',
            });
            return {
              spoken_text: trimmed,
              translation_tw: match.tw,
              pinyin: match.pinyin,
              translation_vi: match.vi,
              translation_en: match.en || trimmed,
              source: 'offline',
            };
          }
        } catch {
          // bỏ qua lỗi tra offline
        }
      }
    } else {
      const cleanedTw = cleanChineseText(trimmed);
      if (cleanedTw && cleanedTw.length <= 4) {
        try {
          const match = await findOfflinePhraseChinese(trimmed);
          if (match) {
            console.log('[FastTrack] Offline Phrasebook match (TW).');
            appendDiagnostic({
              timestamp: (options?.nowFn ?? Date.now)(),
              turnId: options?.turnId,
              logicalCallCount: 0,
              httpAttemptCount: 0,
              generateContentAttempts: 0,
              discoveryRequests: 0,
              retryCount: 0,
              fallbackCount: 0,
              model: 'offline_phrasebook',
              status: null,
              latencyMs: 0,
              cacheHit: true,
              cacheSource: 'offline_phrasebook',
              backgroundPass: options?.backgroundPass,
              task: 'audio_translation_baseline',
            });
            return {
              spoken_text: trimmed,
              translation_tw: match.tw,
              pinyin: match.pinyin,
              translation_vi: match.vi,
              translation_en: match.en || '',
              source: 'offline',
            };
          }
        } catch {
          // bỏ qua lỗi tra offline
        }
      }
    }
  }

  // 2. Kiểm tra Exact Cache cách ly theo ngôn ngữ, hướng nói, lĩnh vực, register và context fingerprint
  const exactKey = buildInstantCacheKey({
    sender,
    fieldKey,
    normalizedText: trimmed.toLowerCase().replace(/\s+/g, ' '),
    register,
    contextFingerprint,
    lang: reqLang,
  });
  try {
    const cachedStr = await getCache(exactKey);
    if (cachedStr) {
      const cached = JSON.parse(cachedStr);
      if (cached && typeof cached === 'object' && typeof cached.translation_tw === 'string' && cached.translation_tw.trim()) {
        console.log('[FastTrack] Exact Cache match.');
        appendDiagnostic({
          timestamp: (options?.nowFn ?? Date.now)(),
          turnId: options?.turnId,
          logicalCallCount: 0,
          httpAttemptCount: 0,
          generateContentAttempts: 0,
          discoveryRequests: 0,
          retryCount: 0,
          fallbackCount: 0,
          model: 'exact_cache',
          status: null,
          latencyMs: 0,
          cacheHit: true,
          cacheSource: 'exact_cache',
          backgroundPass: options?.backgroundPass,
          task: 'audio_translation_baseline',
        });
        return {
          ...cached,
          spoken_text: trimmed,
          source: 'local',
        };
      }
    }
  } catch {
    // bỏ qua lỗi cache
  }

  // 3. Lấy góp ý bản xứ Đài Loan theo độ liên quan ngữ nghĩa (tối đa 3 mục phù hợp)
  let corrections: Awaited<ReturnType<typeof getPhraseCorrections>> = [];
  try {
    const candidatePool = await getPhraseCorrections(25, fieldKey);
    corrections = rankPhraseCorrections(trimmed, candidatePool, fieldKey, 3);
  } catch {
    // ignore
  }

  // 4. Gọi Gemini với Prompt thông minh theo reqLang
  const promptText = buildInstantTranslationPrompt({
    lang: reqLang,
    sender,
    fieldLabel: field.label,
    fieldPrompt: field.prompt,
    trimmed,
    eligibleContext,
    register,
    corrections,
  });

  const res = await callGemini<{
    topic?: string;
    translation_tw: string;
    pinyin: string;
    translation_vi: string;
    translation_en?: string;
    chunks?: string[];
  }>(
    [{ text: promptText }],
    INSTANT_TRANSLATION_SCHEMA,
    800,
    undefined,
    {
      lang: reqLang,
      taskProfile: GEMINI_TASK_PROFILES.TEXT_TRANSLATION,
      task: 'audio_translation_baseline',
      turnId: options?.turnId,
      deadlineAtMs: options?.deadlineAtMs,
      totalBudgetMs: options?.totalBudgetMs,
      signal: options?.signal,
      nowFn: options?.nowFn,
      backgroundPass: options?.backgroundPass,
    }
  );

  const validation = validateTranslationResponse(res);
  if (!validation.valid) {
    throw taggedError(
      `${translate(reqLang, 'services.invalidTranslationResponse')} (${validation.errors.join(', ')})`,
      'INVALID_TRANSLATION_RESPONSE'
    );
  }

  const cleanTw = normalizeSafeTraditionalCjk((res?.translation_tw || trimmed).trim());
  let validChunks: string[] = [];
  if (Array.isArray(res?.chunks)) {
    const rawChunks = res.chunks.map((c) => normalizeSafeTraditionalCjk(String(c).trim())).filter(Boolean);
    if (rawChunks.length > 0) {
      const joinedCleaned = cleanChineseText(rawChunks.join(''));
      const targetCleaned = cleanChineseText(cleanTw);
      if (joinedCleaned === targetCleaned) {
        validChunks = rawChunks;
      }
    }
  }

  const result: InstantTranslationResult = {
    spoken_text: trimmed,
    translation_tw: cleanTw,
    pinyin: res?.pinyin?.trim() || '',
    translation_vi: (res?.translation_vi?.trim()) || (sender === 'me' && reqLang === 'vi' ? trimmed : ''),
    translation_en: (res?.translation_en?.trim()) || (sender === 'me' && reqLang === 'en' ? trimmed : ''),
    chunks: validChunks.length > 0 ? validChunks : [cleanTw],
    source: 'gemini',
  };

  // Lưu vào Exact Cache an toàn (100% khớp chuỗi nguyên vẹn)
  try {
    await setCache(exactKey, JSON.stringify(result));
  } catch {
    // ignore
  }

  return result;
}

/**
 * Pass 2: Phân tích ngầm sau khi đã hiển thị bản dịch
 * - Bóc tách thuật ngữ chuyên ngành (IT, Y tế...)
 * - Cắt cụm từ chunks để ghép câu
 */
export async function analyzeBackgroundSecondPass(
  spokenText: string,
  translationTw: string,
  fieldKey: string = 'daily',
  sender: 'me' | 'partner' = 'me',
  appLanguage?: AppLanguage,
  options?: {
    turnId?: string;
    deadlineAtMs?: number;
    totalBudgetMs?: number;
    signal?: AbortSignal;
    nowFn?: () => number;
  }
): Promise<BackgroundAnalysisResult> {
  const reqLang = snapshotLang(appLanguage);
  const cacheKey = `b3:v1:${reqLang}:bg_analysis_${sender}_${fieldKey}_${spokenText.trim()}`;
  try {
    const cachedStr = await getCache(cacheKey);
    if (cachedStr) {
      const parsed = JSON.parse(cachedStr);
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.chunks) && Array.isArray(parsed.terms)) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }

  const field = getField(fieldKey, undefined, reqLang);
  const promptText = buildBackgroundPass2Prompt(
    reqLang,
    translationTw,
    spokenText,
    field.label
  );

  try {
    const res = await callGemini<BackgroundAnalysisResult>(
      [{ text: promptText }],
      BACKGROUND_ANALYSIS_SCHEMA,
      350,
      undefined,
      {
        lang: reqLang,
        taskProfile: GEMINI_TASK_PROFILES.BACKGROUND_ENRICHMENT,
        task: 'background_enrichment',
        turnId: options?.turnId,
        deadlineAtMs: options?.deadlineAtMs,
        totalBudgetMs: options?.totalBudgetMs,
        signal: options?.signal,
        nowFn: options?.nowFn,
        backgroundPass: 'scheduled',
      }
    );

    const safeChunks = Array.isArray(res?.chunks) ? res.chunks : [];
    const safeTerms = Array.isArray(res?.terms) ? res.terms : [];

    const result: BackgroundAnalysisResult = {
      chunks: safeChunks,
      terms: safeTerms,
      natural_note: res?.natural_note || undefined,
    };

    await setCache(cacheKey, JSON.stringify(result));
    return result;
  } catch (err) {
    console.warn('[Background 2nd Pass] Ignored background enrichment error:', sanitizeErrorForLog(err));
    return {
      chunks: [],
      terms: [],
    };
  }
}

/**
 * Experimental single-call Cloud audio Conversation turn (opt-in feature-flagged candidate).
 * Sends recorded audio directly to Gemini once to capture verbatim `spoken_text` plus
 * Taiwan Traditional Chinese translation, Pinyin, bilingual glosses, and validated chunks
 * with zero local GPU probing and zero follow-up automatic enrichment call.
 */
export async function translateAudioTurnOneCall(
  audioUri: string,
  sender: 'me' | 'partner',
  fieldKey: string = 'daily',
  options?: {
    durationMs?: number;
    register?: SpeechRegister;
    contextTurns?: ContextTurnInput[];
    sessionId?: string;
    nowMs?: number;
    lang?: AppLanguage;
    turnId?: string;
    deadlineAtMs?: number;
    totalBudgetMs?: number;
    signal?: AbortSignal;
    nowFn?: () => number;
  }
): Promise<InstantTranslationResult> {
  const reqLang = snapshotLang(options?.lang);
  const nowFn = options?.nowFn ?? Date.now;
  const effectiveDeadline =
    options?.deadlineAtMs ??
    (options?.totalBudgetMs !== undefined ? nowFn() + options.totalBudgetMs : undefined);
  assertTurnNotExpiredOrAborted(reqLang, effectiveDeadline, nowFn, options?.signal);
  const { base64, mimeType, approxBytes, validationMs, encodingMs } = await audioUriToBase64(audioUri, reqLang);
  assertTurnNotExpiredOrAborted(reqLang, effectiveDeadline, nowFn, options?.signal);

  const field = getField(fieldKey, undefined, reqLang);
  const register: SpeechRegister = options?.register === 'casual' ? 'casual' : 'polite';
  const nowMs = options?.nowMs ?? Date.now();
  const eligibleContext = selectEligibleContextTurns(
    options?.contextTurns ?? [],
    options?.sessionId,
    '',
    nowMs
  );

  let corrections: Awaited<ReturnType<typeof getPhraseCorrections>> = [];
  try {
    const candidatePool = await getPhraseCorrections(25, fieldKey);
    corrections = rankPhraseCorrections('', candidatePool, fieldKey, 3);
  } catch {
    // ignore
  }

  const promptText = buildConversationAudioOneCallPrompt({
    lang: reqLang,
    sender,
    fieldKey,
    fieldLabel: field.label,
    fieldPrompt: field.prompt,
    eligibleContext,
    register,
    corrections,
  });

  const res = await callGemini<{
    spoken_text?: string;
    topic?: string;
    translation_tw?: string;
    pinyin?: string;
    translation_vi?: string;
    translation_en?: string;
    chunks?: string[];
  }>(
    [
      { text: promptText },
      { inlineData: { mimeType, data: base64 } },
    ],
    CONVERSATION_AUDIO_ONE_CALL_SCHEMA,
    900,
    sender === 'partner' ? CHINESE_SPEECH_SYSTEM_INSTRUCTION : undefined,
    {
      lang: reqLang,
      taskProfile: GEMINI_TASK_PROFILES.AUDIO_TO_TRANSLATION,
      task: 'audio_conversation_single_call',
      turnId: options?.turnId,
      deadlineAtMs: options?.deadlineAtMs,
      totalBudgetMs: options?.totalBudgetMs,
      signal: options?.signal,
      nowFn: options?.nowFn,
      backgroundPass: 'skipped_one_call',
      audioDurationMs: options?.durationMs,
      audioApproxBytes: approxBytes,
      sttSource: 'gemini',
      externalStages: {
        audio_file_validation_ms: validationMs,
        audio_encoding_or_upload_preparation_ms: encodingMs,
      },
    }
  );

  const rawSpoken = typeof res?.spoken_text === 'string' ? res.spoken_text.trim() : '';
  const spokenText = sender === 'partner' ? cleanChineseText(rawSpoken) : normalizeSafeTraditionalCjk(rawSpoken);
  if (!spokenText || isWhisperHallucination(spokenText)) {
    throw taggedError(translate(reqLang, 'services.noSpeechDetected'), 'NO_SPEECH_DETECTED');
  }
  if (sender === 'partner') {
    const hasVietnamese = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(rawSpoken);
    if (hasVietnamese) {
      throw taggedError(translate(reqLang, 'services.noSpeechDetected'), 'NO_SPEECH_DETECTED');
    }
  }

  const validation = validateTranslationResponse(res);
  if (!validation.valid) {
    throw taggedError(
      `${translate(reqLang, 'services.invalidTranslationResponse')} (${validation.errors.join(', ')})`,
      'INVALID_TRANSLATION_RESPONSE'
    );
  }

  const cleanTw = normalizeSafeTraditionalCjk((res?.translation_tw || spokenText).trim());
  let validChunks: string[] = [];
  if (Array.isArray(res?.chunks)) {
    const rawChunks = res.chunks.map((c) => normalizeSafeTraditionalCjk(String(c).trim())).filter(Boolean);
    if (rawChunks.length > 0) {
      const joinedCleaned = cleanChineseText(rawChunks.join(''));
      const targetCleaned = cleanChineseText(cleanTw);
      if (joinedCleaned === targetCleaned) {
        validChunks = rawChunks;
      }
    }
  }

  return {
    spoken_text: spokenText,
    translation_tw: cleanTw,
    pinyin: String(res?.pinyin || '').trim(),
    translation_vi: String(res?.translation_vi || '').trim() || (sender === 'me' && reqLang === 'vi' ? spokenText : ''),
    translation_en: String(res?.translation_en || '').trim() || (sender === 'me' && reqLang === 'en' ? spokenText : ''),
    chunks: validChunks.length > 0 ? validChunks : [cleanTw],
    source: 'gemini',
  };
}

// ─── Tối ưu 1: Gom kịch bản toàn bộ 3-4 lượt trong 1 lần gọi (Tiết kiệm 80% Quota) ──

export async function generateFullDialogueScenario(
  scenarioPrompt: string,
  topic?: string,
  userSpecifiedRole?: string,
  appLanguage?: AppLanguage,
  options?: {
    signal?: AbortSignal;
    deadlineAtMs?: number;
    totalBudgetMs?: number;
    turnId?: string;
    nowFn?: () => number;
  }
): Promise<DialogueTurn[]> {
  const reqLang = snapshotLang(appLanguage);
  // Lấy tối đa 3 luật của người bản xứ liên quan
  let corrections: Awaited<ReturnType<typeof getPhraseCorrections>> = [];
  try {
    corrections = await getPhraseCorrections(3);
  } catch {
    // ignore
  }

  const promptText = buildFullDialogueScenarioPrompt({
    lang: reqLang,
    scenarioPrompt,
    topic,
    userSpecifiedRole,
    corrections,
  });

  const res = await callGemini<{ user_role_name: string; partner_role_name: string; turns: any[] }>(
    [{ text: promptText }],
    FULL_DIALOGUE_SCHEMA,
    1800,
    undefined,
    {
      lang: reqLang,
      taskProfile: GEMINI_TASK_PROFILES.ROLEPLAY_GENERATION,
      task: 'dialogue_generation',
      signal: options?.signal,
      deadlineAtMs: options?.deadlineAtMs,
      totalBudgetMs: options?.totalBudgetMs,
      turnId: options?.turnId,
      nowFn: options?.nowFn,
    }
  );

  const rawTurns = res?.turns || [];
  if (rawTurns.length === 0) {
    throw taggedError(translate(reqLang, 'services.dialogueCreateFailed'), 'DIALOGUE_EMPTY');
  }

  const uRole =
    res.user_role_name ||
    userSpecifiedRole ||
    translate(reqLang, 'dialogueSummary.defaultUserRole');
  const pRole =
    res.partner_role_name ||
    translate(reqLang, 'dialogueSummary.defaultPartnerRole');

  // Xử lý và trộn options ở từng turn (client-side, 0 token)
  return rawTurns.map((turn, tIdx) => {
    const check = validateDialogueTurnResponse(turn);
    if (!check.valid) {
      throw taggedError(
        translate(reqLang, 'services.dialogueInvalidTurn', { index: tIdx + 1 }),
        'DIALOGUE_INVALID_TURN'
      );
    }
    const isLastTurn = tIdx === rawTurns.length - 1;
    const rawOpts: any[] = Array.isArray(turn.options) ? turn.options : [];
    const charName = turn.character_name || pRole;

    const bestOpt = rawOpts[0] || {
      tw: '好的，沒問題！',
      pinyin: 'hǎo de, méi wèn tí!',
      vi: 'Được rồi, không vấn đề gì!',
      en: 'Alright, no problem!',
      explanation:
        reqLang === 'en'
          ? 'A polite and natural response in Taiwanese conversation.'
          : 'Câu phản hồi lịch sự, tự nhiên trong giao tiếp Đài Loan.',
      explanation_en: 'A polite and natural response in Taiwanese conversation.',
    };
    const cleaned = rawOpts.map((o) => {
      const exp = typeof o.explanation === 'string' && o.explanation.trim() ? o.explanation.trim() : undefined;
      const expEn =
        typeof o.explanation_en === 'string' && o.explanation_en.trim()
          ? o.explanation_en.trim()
          : reqLang === 'en'
            ? exp
            : undefined;
      return {
        tw: normalizeSafeTraditionalCjk(cleanChineseText(o.tw || '')),
        pinyin: String(o.pinyin || '').trim(),
        vi: String(o.vi || '').trim(),
        en: String(o.en || '').trim(),
        explanation: exp,
        explanation_en: expEn,
      };
    });
    const shuffled = shuffle(cleaned);
    const bestNormTw = normalizeSafeTraditionalCjk(cleanChineseText(bestOpt.tw));
    const correctIdx = shuffled.findIndex((o) => o.tw === bestNormTw);

    return {
      character_tw: normalizeSafeTraditionalCjk(cleanChineseText(turn.character_tw || '')),
      character_pinyin: String(turn.character_pinyin || '').trim(),
      character_vi: String(turn.character_vi || '').trim(),
      character_en: String(turn.character_en || '').trim(),
      character_name: charName,
      user_role_name: uRole,
      options: shuffled,
      correct_index: correctIdx !== -1 ? correctIdx : 0,
      is_final: isLastTurn || !!turn.is_final,
    };
  });
}

// ─── Hội thoại nhập vai theo từng lượt (Fallback tương thích) ─────────────

export async function generateDialogueTurn(
  scenarioPrompt: string,
  history: { role: 'character' | 'user'; text: string }[],
  userSpecifiedRole?: string,
  appLanguage?: AppLanguage,
  options?: {
    signal?: AbortSignal;
    deadlineAtMs?: number;
    totalBudgetMs?: number;
    turnId?: string;
    nowFn?: () => number;
  }
): Promise<DialogueTurn> {
  const reqLang = snapshotLang(appLanguage);
  const partnerLbl = reqLang === 'en' ? 'AI Partner' : 'Đối tác AI';
  const userLbl = reqLang === 'en' ? 'User' : 'Người dùng';
  const recentHistory = history
    .slice(-4)
    .map((h) => `${h.role === 'character' ? partnerLbl : userLbl}: ${h.text}`)
    .join('\n');

  const promptText = buildDialogueTurnPrompt(
    reqLang,
    scenarioPrompt,
    recentHistory,
    userSpecifiedRole
  );

  const res = await callGemini<DialogueTurnResponse>(
    [{ text: promptText }],
    DIALOGUE_SCHEMA,
    600,
    undefined,
    {
      lang: reqLang,
      taskProfile: GEMINI_TASK_PROFILES.ROLEPLAY_GENERATION,
      task: 'dialogue_generation',
      signal: options?.signal,
      deadlineAtMs: options?.deadlineAtMs,
      totalBudgetMs: options?.totalBudgetMs,
      turnId: options?.turnId,
      nowFn: options?.nowFn,
    }
  );

  const rawOptions = (res.options ?? []).map((o) => {
    const exp = typeof o.explanation === 'string' && o.explanation.trim() ? o.explanation.trim() : undefined;
    const expEn =
      typeof o.explanation_en === 'string' && o.explanation_en.trim()
        ? o.explanation_en.trim()
        : reqLang === 'en'
          ? exp
          : undefined;
    return {
      ...o,
      explanation: exp,
      explanation_en: expEn,
    };
  });
  const bestOption = rawOptions[0] ?? {
    tw: '好的，謝謝！',
    pinyin: 'hǎo de, xiè xiè!',
    vi: 'Được rồi, cảm ơn!',
    en: 'Alright, thank you!',
  };

  // Trộn các lựa chọn tại máy (0 token) và ghi lại correct_index
  const shuffledOptions = shuffle(rawOptions);
  const correct_index = shuffledOptions.findIndex((opt) => opt.tw === bestOption.tw);

  return {
    character_tw: res.character_tw,
    character_pinyin: res.character_pinyin,
    character_vi: res.character_vi,
    character_en: res.character_en,
    options: shuffledOptions,
    correct_index: correct_index !== -1 ? correct_index : 0,
    is_final: res.is_final ?? false,
  };
}

// ─── Tạo bài tập cho Thuật ngữ (Chuyên ngành) ──────────────────────────────

const DEFAULT_FILLER_META: Record<string, { pinyin: string; vi: string }> = {
  '系統': { pinyin: 'xì tǒng', vi: 'hệ thống' },
  '資料': { pinyin: 'zī liào', vi: 'dữ liệu' },
  '網路': { pinyin: 'wǎng lù', vi: 'mạng' },
  '程式': { pinyin: 'chéng shì', vi: 'chương trình' },
  '伺服器': { pinyin: 'sì fú qì', vi: 'máy chủ (server)' },
  '介面': { pinyin: 'jiè miàn', vi: 'giao diện' },
  '模組': { pinyin: 'mó zǔ', vi: 'mô-đun' },
  '版本': { pinyin: 'bǎn běn', vi: 'phiên bản' },
  '快取': { pinyin: 'kuài qǔ', vi: 'bộ nhớ đệm (cache)' },
  '專案': { pinyin: 'zhuān àn', vi: 'dự án (project)' },
  '資料庫': { pinyin: 'zī liào kù', vi: 'cơ sở dữ liệu (database)' },
  '演算法': { pinyin: 'yǎn suàn fǎ', vi: 'thuật toán' },
  '記憶體': { pinyin: 'jì yì tǐ', vi: 'bộ nhớ RAM' },
  '叢集': { pinyin: 'cóng jí', vi: 'cụm máy chủ (cluster)' },
  '部署': { pinyin: 'bù shǔ', vi: 'triển khai (deploy)' },
  '除錯': { pinyin: 'chú cuò', vi: 'sửa lỗi (debug)' },
  '最佳化': { pinyin: 'zuì jiā huà', vi: 'tối ưu hóa' },
  '架構': { pinyin: 'jià gòu', vi: 'kiến trúc hệ thống' },
  '非同步': { pinyin: 'fēi tóng bù', vi: 'bất đồng bộ (async)' },
  '安全性': { pinyin: 'ān quán xìng', vi: 'tính bảo mật' },
};

const DEFAULT_COMMUNICATION_CHUNKS: OptionWithMeta[] = [
  { text: '開會', pinyin: 'kāi huì', vi: 'họp' },
  { text: '討論', pinyin: 'tǎo lùn', vi: 'thảo luận' },
  { text: '確認', pinyin: 'què rèn', vi: 'xác nhận' },
  { text: '處理', pinyin: 'chǔ lǐ', vi: 'xử lý' },
  { text: '準備', pinyin: 'zhǔn bèi', vi: 'chuẩn bị' },
  { text: '聯絡', pinyin: 'lián luò', vi: 'liên lạc' },
  { text: '明天', pinyin: 'míng tiān', vi: 'ngày mai' },
  { text: '今天', pinyin: 'jīn tiān', vi: 'hôm nay' },
  { text: '好的', pinyin: 'hǎo de', vi: 'được rồi' },
  { text: '沒問題', pinyin: 'méi wèn tí', vi: 'không có vấn đề gì' },
  { text: '請等一下', pinyin: 'qǐng děng yí xià', vi: 'xin đợi một chút' },
  { text: '謝謝您', pinyin: 'xiè xiè nín', vi: 'cảm ơn bạn' },
  { text: '很抱歉', pinyin: 'hěn bào qiàn', vi: 'rất xin lỗi' },
  { text: '再見', pinyin: 'zài jiàn', vi: 'tạm biệt' },
  { text: '辛苦了', pinyin: 'xīn kǔ le', vi: 'vất vả rồi' },
];

/** Tách Pinyin tương ứng với 1 cụm chữ Hán trong câu */
export function extractChunkPinyin(
  sentenceTw: string,
  sentencePinyin: string,
  chunk: string
): string {
  if (!sentenceTw || !sentencePinyin || !chunk) return '';
  const isChineseChar = (ch: string) => /[\u4e00-\u9fa5\u3400-\u4dbf]/.test(ch);
  const pinyinParts = splitPinyinIntoSyllables(sentencePinyin);

  let pIdx = 0;
  const charPinyinMap: { char: string; pinyin: string; rawIdx: number }[] = [];
  for (let i = 0; i < sentenceTw.length; i++) {
    const ch = sentenceTw[i];
    if (isChineseChar(ch)) {
      charPinyinMap.push({
        char: ch,
        pinyin: pinyinParts[pIdx] || '',
        rawIdx: i,
      });
      pIdx++;
    }
  }

  const chunkStart = sentenceTw.indexOf(chunk);
  if (chunkStart !== -1) {
    const matched = charPinyinMap.filter(
      (item) => item.rawIdx >= chunkStart && item.rawIdx < chunkStart + chunk.length
    );
    if (matched.length > 0) {
      return matched.map((m) => m.pinyin).filter(Boolean).join(' ');
    }
  }

  return '';
}

const FILLER = Object.keys(DEFAULT_FILLER_META);

export function localDistractors(answer: string, pool: string[]): string[] {
  const others = Array.from(new Set(pool.filter((p) => p && p !== answer)));
  const filler = FILLER.filter((f) => f !== answer && !others.includes(f));
  return [...others, ...filler].slice(0, 6);
}

export async function generateQuests(
  items: { original_term: string; tw_traditional: string; pinyin?: string; vi?: string }[],
  fieldKey: string,
  appLanguage?: AppLanguage,
  options?: {
    signal?: AbortSignal;
    deadlineAtMs?: number;
    totalBudgetMs?: number;
    turnId?: string;
    nowFn?: () => number;
  }
): Promise<AIQuest[]> {
  const reqLang = snapshotLang(appLanguage);
  const field = getField(fieldKey, undefined, reqLang);
  const pool = items.map((i) => i.tw_traditional);
  const pinyinMap = new Map<string, string>();
  const viMap = new Map<string, string>();

  // Nạp từ điển filler mặc định (DEFAULT_FILLER_META.vi stays strictly Vietnamese)
  Object.entries(DEFAULT_FILLER_META).forEach(([k, v]) => {
    pinyinMap.set(k, v.pinyin);
    viMap.set(k, v.vi);
  });

  // Nạp thêm từ cơ sở dữ liệu để làm phong phú pinyin & nghĩa việt của đáp án nhiễu
  try {
    const allDomain = await getAllVocabulary('domain');
    for (const v of allDomain) {
      if (v.tw_traditional && v.pinyin && !pinyinMap.has(v.tw_traditional)) {
        pinyinMap.set(v.tw_traditional, v.pinyin);
      }
      if (v.tw_traditional && v.vi && !viMap.has(v.tw_traditional)) {
        viMap.set(v.tw_traditional, v.vi);
      }
    }
  } catch {
    // bỏ qua lỗi đọc db
  }

  items.forEach((it) => {
    if (it.tw_traditional && it.pinyin) {
      pinyinMap.set(it.tw_traditional, it.pinyin);
    }
    if (it.tw_traditional && it.vi) {
      viMap.set(it.tw_traditional, it.vi);
    }
  });

  let wrongByIndex: Record<number, string[]> = {};
  try {
    const list = items.map((it, i) => `${i}. ${it.original_term} = ${it.tw_traditional}`).join('\n');
    const r = await callGemini<{ items: { i: number; wrong: string[] }[] }>(
      [{ text: buildDistractorsPrompt(reqLang, field.prompt, list) }],
      DISTRACTOR_SCHEMA,
      120 + items.length * 60,
      undefined,
      {
        lang: reqLang,
        taskProfile: GEMINI_TASK_PROFILES.LIGHTWEIGHT_LOOKUP,
        task: 'quest_generation',
        signal: options?.signal,
        deadlineAtMs: options?.deadlineAtMs,
        totalBudgetMs: options?.totalBudgetMs,
        turnId: options?.turnId,
        nowFn: options?.nowFn,
      }
    );
    if (r && typeof r === 'object' && Array.isArray(r.items)) {
      for (const x of r.items) {
        if (
          !x ||
          typeof x !== 'object' ||
          typeof x.i !== 'number' ||
          !Number.isInteger(x.i) ||
          x.i < 0 ||
          x.i >= items.length ||
          !Array.isArray(x.wrong)
        ) {
          continue;
        }
        const answerTw =
          normalizeSafeTraditionalCjk(cleanChineseSentence(items[x.i].tw_traditional)) ||
          items[x.i].tw_traditional.trim();
        const seen = new Set<string>([answerTw]);
        const normalizedWrong: string[] = [];
        for (const rawW of x.wrong) {
          if (typeof rawW !== 'string') continue;
          const normW = normalizeSafeTraditionalCjk(cleanChineseSentence(rawW));
          if (!normW || seen.has(normW)) continue;
          seen.add(normW);
          normalizedWrong.push(normW);
        }
        wrongByIndex[x.i] = normalizedWrong;
      }
    }
  } catch {
    wrongByIndex = {};
  }

  const quests: AIQuest[] = [];

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const answerTw =
      normalizeSafeTraditionalCjk(cleanChineseSentence(it.tw_traditional)) ||
      it.tw_traditional.trim();
    const seenWrong = new Set<string>([answerTw]);
    const wrongTw: string[] = [];
    for (const w of wrongByIndex[i] ?? []) {
      if (!w || seenWrong.has(w)) continue;
      seenWrong.add(w);
      wrongTw.push(w);
    }
    if (wrongTw.length < 3) {
      for (const fb of localDistractors(answerTw, pool)) {
        const normFb = normalizeSafeTraditionalCjk(cleanChineseSentence(fb)) || fb.trim();
        if (!normFb || seenWrong.has(normFb)) continue;
        seenWrong.add(normFb);
        wrongTw.push(normFb);
        if (wrongTw.length >= 3) break;
      }
    }

    const wrongPairs: OptionWithMeta[] = wrongTw.slice(0, 3).map((tw) => ({
      text: tw,
      pinyin: pinyinMap.get(tw) || DEFAULT_FILLER_META[tw]?.pinyin || '',
      vi: viMap.get(tw) || DEFAULT_FILLER_META[tw]?.vi || '',
    }));

    const usableEn = isUsableEnglishPrompt({
      original_term: it.original_term,
      tw_traditional: it.tw_traditional,
      tw_term: it.tw_traditional,
      vi: it.vi,
      pinyin: it.pinyin,
    });

    let kind: 'en_to_tw' | 'tw_to_vi' | 'listen_to_tw' = 'en_to_tw';

    if (reqLang === 'en') {
      // Never offer tw_to_vi (Vietnamese options) in English mode; gate en_to_tw on usable English
      kind = !usableEn || i % 2 === 1 ? 'listen_to_tw' : 'en_to_tw';
    } else if (it.vi && it.vi.trim().length > 0) {
      const otherVis = await getOtherVietnameseMeanings(it.vi, 6, 'domain');
      if (otherVis.length >= 3) {
        const mod = i % 3;
        kind = mod === 1 ? 'tw_to_vi' : mod === 2 ? 'listen_to_tw' : 'en_to_tw';
      } else {
        kind = i % 2 === 1 ? 'listen_to_tw' : 'en_to_tw';
      }
    } else {
      kind = i % 2 === 1 ? 'listen_to_tw' : 'en_to_tw';
    }

    if (kind === 'tw_to_vi' && it.vi) {
      const otherVis = await getOtherVietnameseMeanings(it.vi, 6, 'domain');
      const { options, correct_index } = buildOptions(it.vi, otherVis.slice(0, 3));
      quests.push({
        kind,
        prompt_text: it.tw_traditional,
        prompt_pinyin: it.pinyin,
        question: translate(reqLang, 'quiz.twToViQuestion', { tw: it.tw_traditional }),
        options,
        correct_index,
      });
    } else if (kind === 'listen_to_tw') {
      const { options, options_pinyin, options_vi, correct_index } = buildOptionsWithMeta(
        { text: it.tw_traditional, pinyin: it.pinyin, vi: it.vi },
        wrongPairs
      );
      quests.push({
        kind,
        prompt_text: reqLang === 'en' ? (usableEn ? it.original_term : it.tw_traditional) : it.original_term,
        prompt_pinyin: it.pinyin,
        audio_text: it.tw_traditional,
        question: translate(reqLang, 'quiz.listenToTwQuestion'),
        options,
        options_pinyin,
        options_vi,
        correct_index,
      });
    } else {
      const { options, options_pinyin, options_vi, correct_index } = buildOptionsWithMeta(
        { text: it.tw_traditional, pinyin: it.pinyin, vi: it.vi },
        wrongPairs
      );
      quests.push({
        kind: 'en_to_tw',
        prompt_text: it.original_term,
        question: translate(reqLang, 'quiz.enToTwQuestion', { term: it.original_term }),
        options,
        options_pinyin,
        options_vi,
        correct_index,
      });
    }
  }

  return quests.map((q, idx) =>
    validateAiQuest(q).valid
      ? q
      : buildSelfCheckQuest(
          {
            id: `fallback_${idx}`,
            original_term: items[idx].original_term,
            tw_term: items[idx].tw_traditional,
            tw_traditional: items[idx].tw_traditional,
            pinyin: items[idx].pinyin || '',
            vi: items[idx].vi,
            context_sentence: items[idx].original_term,
            captured_at: 0,
          },
          reqLang
        )
  );
}

// ─── Tạo bài tập cho Câu giao tiếp (Communication) ─────────────────────────

export async function generateSentenceQuests(
  sentences: VocabularyItem[],
  appLanguage?: AppLanguage
): Promise<AIQuest[]> {
  const reqLang = snapshotLang(appLanguage);
  const quests: AIQuest[] = [];

  for (let i = 0; i < sentences.length; i++) {
    const s = sentences[i];
    const chunks = s.chunks && s.chunks.length >= 2 ? s.chunks : [];
    const usableEn = isUsableEnglishPrompt(s);

    // Lấy đáp án nhiễu tại máy
    const otherSentences = await getOtherSentences(s.id, 6);
    const chunkPool = await getSentenceChunksPool(s.id, 12);

    // Xác định các kiểu bài tập hợp lệ cho câu này
    const eligibleKinds: ('listen_to_vi' | 'reorder' | 'fill_blank' | 'self_check')[] = [];
    if (reqLang === 'vi' && s.vi && otherSentences.length >= 3) {
      eligibleKinds.push('listen_to_vi');
    }
    if (chunks.length >= 2) {
      eligibleKinds.push('reorder');
      eligibleKinds.push('fill_blank');
    }

    if (eligibleKinds.length === 0) {
      if (chunks.length >= 2) {
        eligibleKinds.push('reorder');
      } else if (reqLang === 'en') {
        // Without chunks >= 2 or an English sentence-gloss pool, fall back safely to self_check
        eligibleKinds.push('self_check');
      } else {
        eligibleKinds.push('listen_to_vi');
      }
    }

    // Chọn ngẫu nhiên trong danh sách hợp lệ
    const kind = eligibleKinds[Math.floor(Math.random() * eligibleKinds.length)];

    if (kind === 'self_check') {
      quests.push(buildSelfCheckQuest(s, reqLang));
    } else if (kind === 'reorder' && chunks.length >= 2) {
      const reordered = shuffleReorderChunks(chunks);
      if (reordered.valid) {
        quests.push({
          kind: 'reorder',
          prompt_text:
            reqLang === 'en'
              ? (usableEn ? s.original_term.trim() : translate('en', 'quiz.reorderHintNoEn'))
              : s.vi || s.original_term,
          prompt_pinyin: s.pinyin,
          question: translate(reqLang, 'quiz.reorderQuestion'),
          options: [s.tw_traditional],
          correct_index: 0,
          chunks_shuffled: reordered.shuffled,
          answer_chunks: chunks,
          target_sentence: s.tw_traditional,
          audio_text: s.tw_traditional,
        });
      } else {
        quests.push(buildSelfCheckQuest(s, reqLang));
      }
    } else if (kind === 'fill_blank' && chunks.length >= 2) {
      const blankIndex = Math.floor(Math.random() * chunks.length);
      const targetChunk = chunks[blankIndex];
      const targetPinyin = extractChunkPinyin(s.tw_traditional, s.pinyin, targetChunk);

      // Meta map cho các cụm từ (DEFAULT_COMMUNICATION_CHUNKS.vi stays strictly Vietnamese)
      const chunkMetaMap = new Map<string, { pinyin: string; vi: string }>();
      DEFAULT_COMMUNICATION_CHUNKS.forEach((c) => {
        chunkMetaMap.set(c.text, { pinyin: c.pinyin || '', vi: c.vi || '' });
      });
      Object.entries(DEFAULT_FILLER_META).forEach(([k, v]) => {
        if (!chunkMetaMap.has(k)) chunkMetaMap.set(k, v);
      });

      // Bổ sung pinyin từ các câu khác trong cơ sở dữ liệu
      for (const os of otherSentences) {
        if (os.chunks && os.pinyin && os.tw_traditional) {
          for (const c of os.chunks) {
            if (!chunkMetaMap.has(c)) {
              const py = extractChunkPinyin(os.tw_traditional, os.pinyin, c);
              chunkMetaMap.set(c, { pinyin: py, vi: '' });
            }
          }
        }
      }

      // Tập hợp các cụm từ nhiễu
      const fullChunkPool = [
        ...chunkPool,
        ...DEFAULT_COMMUNICATION_CHUNKS.map((c) => c.text),
      ];
      const wrongChunks = Array.from(new Set(fullChunkPool.filter((c) => c && c !== targetChunk))).slice(0, 3);
      const wrongChunksWithMeta: OptionWithMeta[] = wrongChunks.map((wc) => ({
        text: wc,
        pinyin: chunkMetaMap.get(wc)?.pinyin || '',
        vi: chunkMetaMap.get(wc)?.vi || '',
      }));

      const targetVi = chunkMetaMap.get(targetChunk)?.vi || '';

      const { options, options_pinyin, options_vi, correct_index } = buildOptionsWithMeta(
        { text: targetChunk, pinyin: targetPinyin, vi: targetVi },
        wrongChunksWithMeta
      );

      // Tạo câu có ô trống
      const blankedSentence = chunks
        .map((c, idx) => (idx === blankIndex ? ' [ _____ ] ' : c))
        .join('');

      quests.push({
        kind: 'fill_blank',
        prompt_text:
          reqLang === 'en'
            ? (usableEn ? s.original_term.trim() : translate('en', 'quiz.fillBlankHintNoEn'))
            : s.vi || s.original_term,
        prompt_pinyin: s.pinyin,
        question: translate(reqLang, 'quiz.fillBlankQuestion'),
        options,
        options_pinyin,
        options_vi,
        correct_index,
        target_sentence: blankedSentence,
        audio_text: s.tw_traditional,
        blank_index: blankIndex,
      });
    } else {
      // listen_to_vi (only selected under reqLang === 'vi')
      const otherVis = otherSentences.map((os) => os.vi!).filter(Boolean);
      const fallbackVis = ['Tôi có thể giúp gì cho bạn?', 'Hôm nay thời tiết rất đẹp', 'Bạn đã ăn cơm chưa?'];
      const poolVis = otherVis.length >= 3 ? otherVis : [...otherVis, ...fallbackVis];
      const { options, correct_index } = buildOptions(s.vi || s.original_term, poolVis.slice(0, 3));

      quests.push({
        kind: 'listen_to_vi',
        prompt_text: s.tw_traditional,
        prompt_pinyin: s.pinyin,
        audio_text: s.tw_traditional,
        question: translate(reqLang, 'quiz.listenToViQuestion'),
        options,
        correct_index,
      });
    }
  }

  return quests.map((q, idx) =>
    validateAiQuest(q).valid ? q : buildSelfCheckQuest(sentences[idx], reqLang)
  );
}

type TermValidationReasonKey =
  | 'term_must_be_object'
  | 'missing_original_term'
  | 'missing_tw_traditional'
  | 'invalid_pinyin_type'
  | 'invalid_vi_type';

function sanitizeAndValidateSuggestedTerms(rawTerms: unknown): {
  validTerms: AITerm[];
  droppedCount: number;
  reasonCounts: Partial<Record<TermValidationReasonKey, number>>;
} {
  if (!Array.isArray(rawTerms)) {
    return { validTerms: [], droppedCount: 0, reasonCounts: {} };
  }
  const validTerms: AITerm[] = [];
  let droppedCount = 0;
  const reasonCounts: Partial<Record<TermValidationReasonKey, number>> = {};

  for (const rawTerm of rawTerms) {
    let candidate = rawTerm;
    if (candidate && typeof candidate === 'object') {
      const tObj = candidate as Record<string, unknown>;
      const cleanedPy = sanitizeParentheticalHanziFromPinyin(tObj.pinyin);
      if (cleanedPy.normalized) {
        candidate = { ...tObj, pinyin: cleanedPy.pinyin };
      }
    }

    const check = validateVocabTerm(candidate);
    if (!check.valid) {
      droppedCount++;
      for (const err of check.errors) {
        const key = err as TermValidationReasonKey;
        reasonCounts[key] = (reasonCounts[key] ?? 0) + 1;
      }
      continue;
    }

    const validObj = candidate as Record<string, any>;
    validTerms.push({
      original_term: String(validObj.original_term).trim(),
      tw_traditional: normalizeSafeTraditionalCjk(cleanChineseSentence(String(validObj.tw_traditional))),
      pinyin: String(validObj.pinyin).trim(),
      vi: typeof validObj.vi === 'string' ? validObj.vi.trim() : undefined,
      category: typeof validObj.category === 'string' ? validObj.category.trim() : undefined,
    });
  }

  return { validTerms, droppedCount, reasonCounts };
}

/** Đề xuất thuật ngữ theo ngành */
export async function suggestTerms(
  fieldKey: string,
  exclude: string[],
  count = 8,
  customPrompt?: string,
  appLanguage?: AppLanguage,
  options?: {
    signal?: AbortSignal;
    deadlineAtMs?: number;
    totalBudgetMs?: number;
    turnId?: string;
    nowFn?: () => number;
  }
): Promise<AITerm[]> {
  const reqLang = snapshotLang(appLanguage);
  const nowFn = options?.nowFn ?? Date.now;
  const profile = GEMINI_TASK_PROFILES.FIELD_TERM_SUGGESTIONS;
  const totalBudgetMs = options?.totalBudgetMs ?? profile.totalBudgetMs;
  const deadlineAtMs = options?.deadlineAtMs ?? (nowFn() + totalBudgetMs);
  const turnId = options?.turnId ?? generateOpaqueTurnId();
  assertTurnNotExpiredOrAborted(reqLang, deadlineAtMs, nowFn, options?.signal);

  const field = getField(fieldKey, undefined, reqLang);
  const promptToUse = customPrompt || field.prompt || field.label;
  const skip = exclude.slice(0, 60).filter(Boolean).join(', ');
  const termsSchema = {
    type: 'OBJECT',
    properties: { terms: { type: 'ARRAY', items: TERM_ITEM_SCHEMA } },
    required: ['terms'],
  };
  const primaryMaxTokens = count >= 10 ? 2048 : 1024;

  const primaryRes = await callGeminiWithMeta<{ terms?: unknown }>(
    [{ text: buildSuggestTermsPrompt(reqLang, promptToUse, count, skip) }],
    termsSchema,
    primaryMaxTokens,
    undefined,
    {
      lang: reqLang,
      taskProfile: profile,
      task: 'field_term_suggestions',
      signal: options?.signal,
      deadlineAtMs,
      totalBudgetMs,
      turnId,
      nowFn,
      skipSuccessDiagnostic: true,
    }
  );

  let activeMeta = primaryRes.meta;
  let activePayload = primaryRes.data;
  const valStart = nowFn();

  const isRootArray = Boolean(activePayload && typeof activePayload === 'object' && Array.isArray(activePayload.terms));
  let evalRes = sanitizeAndValidateSuggestedTerms(isRootArray ? activePayload.terms : []);
  let recoveryTag: 'attempted' | 'succeeded' | 'failed' | 'partial_kept' | undefined;

  const needsRecovery =
    !isRootArray ||
    (Array.isArray(activePayload?.terms) && activePayload.terms.length === 0) ||
    evalRes.validTerms.length === 0;

  // Bounded 1-time format recovery within remaining shared deadline (no endless loop)
  if (needsRecovery && !options?.signal?.aborted) {
    const remainingBudget = deadlineAtMs - nowFn();
    if (remainingBudget >= 2500) {
      recoveryTag = 'attempted';
      const recoveryCount = Math.min(count, 10);
      const recoveryHint =
        reqLang === 'en'
          ? `\nCRITICAL FORMAT CHECK: Return complete JSON with up to ${recoveryCount} terms. Every term MUST have non-empty "original_term", non-empty Taiwan Traditional Chinese "tw_traditional", and strictly Latin tone-marked "pinyin" (NO Hanzi in pinyin).`
          : `\nKIỂM TRA ĐỊNH DẠNG BẮT BUỘC: Trả về JSON hoàn chỉnh tối đa ${recoveryCount} thuật ngữ. Mỗi mục BẮT BUỘC có "original_term" khác rỗng, "tw_traditional" Phồn thể khác rỗng, và "pinyin" thuần chữ La-tinh có dấu thanh (TUYỆT ĐỐI KHÔNG chứa chữ Hán trong pinyin).`;
      try {
        const recRes = await callGeminiWithMeta<{ terms?: unknown }>(
          [{ text: buildSuggestTermsPrompt(reqLang, promptToUse, recoveryCount, skip) + recoveryHint }],
          termsSchema,
          2048,
          undefined,
          {
            lang: reqLang,
            taskProfile: profile,
            task: 'field_term_suggestions',
            signal: options?.signal,
            deadlineAtMs,
            totalBudgetMs: remainingBudget,
            maxAttempts: 2,
            turnId,
            nowFn,
            skipSuccessDiagnostic: true,
          }
        );
        activeMeta = recRes.meta;
        activePayload = recRes.data;
        const recRootValid = Boolean(activePayload && typeof activePayload === 'object' && Array.isArray(activePayload.terms));
        if (recRootValid) {
          evalRes = sanitizeAndValidateSuggestedTerms(activePayload.terms);
          if (evalRes.validTerms.length > 0) {
            recoveryTag = evalRes.droppedCount > 0 ? 'partial_kept' : 'succeeded';
          } else {
            recoveryTag = 'failed';
          }
        } else {
          evalRes = { validTerms: [], droppedCount: 0, reasonCounts: {} };
          recoveryTag = 'failed';
        }
      } catch (recErr: any) {
        if (recErr?.code === 'REQUEST_ABORTED' || options?.signal?.aborted) {
          throw recErr;
        }
        recoveryTag = 'failed';
      }
    }
  }

  const parseValidationMs = Math.max(0, nowFn() - valStart);
  const finalRootValid = Boolean(activePayload && typeof activePayload === 'object' && Array.isArray(activePayload.terms));
  const rawTermsLen = finalRootValid ? (activePayload.terms as unknown[]).length : 0;

  const warnings: string[] = [...(activeMeta.guardrailWarnings ?? [])];
  warnings.push(`finish_reason:${String(activeMeta.finishReason || 'UNKNOWN').toUpperCase().replace(/[^A-Z0-9_]/g, '_')}`);
  warnings.push(`valid_terms:${evalRes.validTerms.length}`);
  if (evalRes.droppedCount > 0) {
    warnings.push(`dropped_invalid_terms:${evalRes.droppedCount}`);
  }
  if (!finalRootValid) {
    warnings.push('validation_err_invalid_root:1');
  }
  if (activeMeta.truncated && evalRes.validTerms.length === 0) {
    warnings.push('validation_err_truncation_incomplete:1');
  }
  for (const [reason, reasonCount] of Object.entries(evalRes.reasonCounts)) {
    if (reasonCount && reasonCount > 0) {
      warnings.push(`validation_err_${reason}:${reasonCount}`);
    }
  }
  if (recoveryTag) {
    warnings.push(`recovery:${recoveryTag}`);
  }

  let errorCategory: string | undefined;
  if (!finalRootValid || (rawTermsLen > 0 && evalRes.validTerms.length === 0)) {
    errorCategory = activeMeta.truncated ? 'max_tokens_truncation' : 'vocab_term_validation';
  } else if (recoveryTag === 'succeeded' || recoveryTag === 'partial_kept') {
    errorCategory = activeMeta.truncated ? 'truncation_recovery' : 'vocab_term_validation';
  } else if (evalRes.droppedCount > 0) {
    errorCategory = 'vocab_term_validation';
  }

  appendDiagnostic({
    timestamp: nowFn(),
    turnId: activeMeta.turnId,
    logicalCallCount: recoveryTag ? 2 : 1,
    httpAttemptCount: activeMeta.httpAttemptCount,
    generateContentAttempts: activeMeta.httpAttemptCount,
    discoveryRequests: activeMeta.discoveryRequests,
    retryCount: activeMeta.retryCount,
    fallbackCount: activeMeta.fallbackCount,
    model: activeMeta.model,
    status: activeMeta.status,
    latencyMs: activeMeta.latencyMs,
    cacheHit: false,
    cacheSource: 'none',
    deadlineBudgetMs: totalBudgetMs,
    deadlineRemainingMs: Math.max(0, deadlineAtMs - nowFn()),
    task: 'field_term_suggestions',
    stages: {
      model_capability_discovery_ms: activeMeta.discoveryMs,
      gemini_request_ms: activeMeta.requestMs,
      gemini_fallback_or_retry_ms: activeMeta.fallbackMs,
      parse_validation_ms: parseValidationMs,
    },
    usageMetadata: activeMeta.usageMetadata,
    errorCategory,
    guardrailWarnings: warnings,
  });

  if (!finalRootValid) {
    throw taggedError(translate(reqLang, 'services.suggestTermsInvalid'), 'SUGGEST_TERMS_INVALID');
  }

  if (activeMeta.truncated && evalRes.validTerms.length === 0) {
    throw taggedError(translate(reqLang, 'services.suggestTermsAllInvalid'), 'MAX_TOKENS_TRUNCATION');
  }

  if (rawTermsLen > 0 && evalRes.validTerms.length === 0) {
    throw taggedError(
      translate(reqLang, 'services.suggestTermsAllInvalid'),
      'SUGGEST_TERMS_ALL_INVALID'
    );
  }

  return evalRes.validTerms;
}
