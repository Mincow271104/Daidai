import { AITerm, VocabularyItem } from '../types';
import { AppLanguage } from '../i18n/types';
import { resolveAppLanguage } from '../i18n/locale';
import { translate } from '../i18n';
import { getCache, setCache } from '../database/repository';

export const FIELD_SUGGESTIONS_CACHE_TTL_MS = 15 * 60 * 1000;
export const MAX_IN_MEMORY_FIELD_CACHE_ENTRIES = 24;
export const DEFAULT_FIELD_EXCLUSION_MAX_ITEMS = 50;
export const DEFAULT_FIELD_EXCLUSION_MAX_CHARS = 1200;

export function normalizeFieldTermKey(term?: string): string {
  return (term || '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, '');
}

function hashPromptSignature(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

export function buildFieldSuggestionsCacheKey(
  fieldKey: string,
  lang: AppLanguage
): string {
  const safeLang = resolveAppLanguage(lang);
  return `field_sug:v1:${safeLang}:${fieldKey.trim()}`;
}

export interface CachedFieldSuggestionsEntry {
  version: 1;
  fieldKey: string;
  lang: AppLanguage;
  promptHash: string;
  createdAt: number;
  terms: AITerm[];
}

const memoryFieldCache = new Map<string, CachedFieldSuggestionsEntry>();

export function clearMemoryFieldSuggestionsCacheForTest(): void {
  memoryFieldCache.clear();
}

function pruneMemoryCache(): void {
  while (memoryFieldCache.size > MAX_IN_MEMORY_FIELD_CACHE_ENTRIES) {
    const oldestKey = memoryFieldCache.keys().next().value;
    if (oldestKey === undefined) break;
    memoryFieldCache.delete(oldestKey);
  }
}

export function buildSavedTermNormalizedSet(
  items: Pick<VocabularyItem, 'original_term' | 'tw_traditional' | 'tw_term'>[],
  extraSavedKeys?: Iterable<string>
): Set<string> {
  const set = new Set<string>();
  for (const v of items) {
    const normEn = normalizeFieldTermKey(v.original_term);
    if (normEn) set.add(normEn);
    if (v.tw_traditional) set.add(v.tw_traditional.trim());
    if (v.tw_term) set.add(v.tw_term.trim());
  }
  if (extraSavedKeys) {
    for (const k of extraSavedKeys) {
      if (k) set.add(k);
    }
  }
  return set;
}

export function filterFieldSuggestions(
  terms: AITerm[],
  savedNormalizedSet: Set<string>,
  recentBatchTerms: string[]
): AITerm[] {
  const prevBatchSet = new Set(recentBatchTerms.map((w) => normalizeFieldTermKey(w)).filter(Boolean));
  const prevBatchTwSet = new Set(recentBatchTerms.map((w) => w.trim()).filter(Boolean));

  return terms.filter((t) => {
    const normEn = normalizeFieldTermKey(t.original_term);
    const tw = (t.tw_traditional || '').trim();
    if (normEn && savedNormalizedSet.has(normEn)) return false;
    if (tw && savedNormalizedSet.has(tw)) return false;
    if (normEn && prevBatchSet.has(normEn)) return false;
    if (tw && prevBatchTwSet.has(tw)) return false;
    return true;
  });
}

export async function getCachedFieldSuggestions(
  fieldKey: string,
  lang: AppLanguage,
  promptText: string,
  savedNormalizedSet: Set<string>,
  nowMs: number = Date.now(),
  ttlMs: number = FIELD_SUGGESTIONS_CACHE_TTL_MS
): Promise<{ hit: boolean; expired: boolean; terms: AITerm[] }> {
  const key = buildFieldSuggestionsCacheKey(fieldKey, lang);
  const expectedPromptHash = hashPromptSignature(promptText || fieldKey);

  let entry: CachedFieldSuggestionsEntry | null = memoryFieldCache.get(key) ?? null;
  if (!entry) {
    try {
      const raw = await getCache(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          parsed &&
          typeof parsed === 'object' &&
          parsed.version === 1 &&
          Array.isArray(parsed.terms) &&
          typeof parsed.createdAt === 'number'
        ) {
          entry = parsed as CachedFieldSuggestionsEntry;
          memoryFieldCache.set(key, entry);
          pruneMemoryCache();
        }
      }
    } catch {
      entry = null;
    }
  }

  if (!entry || entry.promptHash !== expectedPromptHash) {
    return { hit: false, expired: false, terms: [] };
  }

  if (nowMs - entry.createdAt > ttlMs) {
    memoryFieldCache.delete(key);
    return { hit: false, expired: true, terms: [] };
  }

  const remaining = entry.terms.filter((t) => {
    const normEn = normalizeFieldTermKey(t.original_term);
    const tw = (t.tw_traditional || '').trim();
    if (normEn && savedNormalizedSet.has(normEn)) return false;
    if (tw && savedNormalizedSet.has(tw)) return false;
    return true;
  });

  if (remaining.length === 0) {
    return { hit: false, expired: false, terms: [] };
  }

  return { hit: true, expired: false, terms: remaining };
}

export async function saveCachedFieldSuggestions(
  fieldKey: string,
  lang: AppLanguage,
  promptText: string,
  terms: AITerm[],
  nowMs: number = Date.now()
): Promise<void> {
  const key = buildFieldSuggestionsCacheKey(fieldKey, lang);
  const entry: CachedFieldSuggestionsEntry = {
    version: 1,
    fieldKey: fieldKey.trim(),
    lang: resolveAppLanguage(lang),
    promptHash: hashPromptSignature(promptText || fieldKey),
    createdAt: nowMs,
    terms,
  };
  memoryFieldCache.set(key, entry);
  pruneMemoryCache();
  try {
    await setCache(key, JSON.stringify(entry));
  } catch {
    // ignore storage errors
  }
}

export async function invalidateFieldSuggestionsCache(
  fieldKey: string,
  lang: AppLanguage
): Promise<void> {
  const key = buildFieldSuggestionsCacheKey(fieldKey, lang);
  memoryFieldCache.delete(key);
  try {
    await setCache(
      key,
      JSON.stringify({
        version: 1,
        fieldKey: fieldKey.trim(),
        lang: resolveAppLanguage(lang),
        promptHash: '__invalidated__',
        createdAt: 0,
        terms: [],
      })
    );
  } catch {
    // ignore
  }
}

export async function removeSavedTermFromFieldCache(
  fieldKey: string,
  lang: AppLanguage,
  savedTerm: Pick<AITerm, 'original_term' | 'tw_traditional'>
): Promise<void> {
  const key = buildFieldSuggestionsCacheKey(fieldKey, lang);
  const normSavedEn = normalizeFieldTermKey(savedTerm.original_term);
  const savedTw = (savedTerm.tw_traditional || '').trim();

  let entry = memoryFieldCache.get(key) ?? null;
  if (!entry) {
    try {
      const raw = await getCache(key);
      if (raw) entry = JSON.parse(raw) as CachedFieldSuggestionsEntry;
    } catch {
      entry = null;
    }
  }
  if (!entry || !Array.isArray(entry.terms)) return;

  const filtered = entry.terms.filter((t) => {
    const tEn = normalizeFieldTermKey(t.original_term);
    const tTw = (t.tw_traditional || '').trim();
    if (normSavedEn && tEn === normSavedEn) return false;
    if (savedTw && tTw === savedTw) return false;
    return true;
  });

  const nextEntry: CachedFieldSuggestionsEntry = { ...entry, terms: filtered };
  memoryFieldCache.set(key, nextEntry);
  try {
    await setCache(key, JSON.stringify(nextEntry));
  } catch {
    // ignore
  }
}

/**
 * Build bounded, domain-scoped exclusion list prioritizing:
 * 1) Recent batch terms (`recentBatchTerms`) so Refresh never repeats just-shown cards
 * 2) Saved domain vocabulary belonging to `activeFieldKey`
 * 3) Remaining saved domain vocabulary (never communication sentences)
 */
export function buildFieldExclusionWords(params: {
  savedDomainItems: VocabularyItem[];
  recentBatchTerms: string[];
  activeFieldKey: string;
  maxItems?: number;
  maxTotalChars?: number;
}): {
  excludeWords: string[];
  totalCandidates: number;
  droppedByCap: number;
} {
  const maxItems = Math.max(1, params.maxItems ?? DEFAULT_FIELD_EXCLUSION_MAX_ITEMS);
  const maxTotalChars = Math.max(80, params.maxTotalChars ?? DEFAULT_FIELD_EXCLUSION_MAX_CHARS);

  // Defensive domain-only filter even if caller passed mixed records
  const domainOnly = params.savedDomainItems.filter(
    (v) => (v.scope ?? 'domain') !== 'communication' && v.kind !== 'sentence'
  );
  const activeFieldItems = domainOnly.filter(
    (v) => (v.category || '').trim() === params.activeFieldKey
  );
  const otherDomainItems = domainOnly.filter(
    (v) => (v.category || '').trim() !== params.activeFieldKey
  );

  const orderedRaw: string[] = [
    ...params.recentBatchTerms,
    ...activeFieldItems.flatMap((v) => [v.original_term, v.tw_traditional]),
    ...otherDomainItems.flatMap((v) => [v.original_term, v.tw_traditional]),
  ];

  const seen = new Set<string>();
  const excludeWords: string[] = [];
  let charCount = 0;
  let totalCandidates = 0;

  for (const raw of orderedRaw) {
    const trimmed = (raw || '').trim();
    if (!trimmed) continue;
    const norm = normalizeFieldTermKey(trimmed) || trimmed.toLowerCase();
    if (seen.has(norm)) continue;
    seen.add(norm);
    totalCandidates += 1;

    if (excludeWords.length >= maxItems) continue;
    const addedCost = trimmed.length + (excludeWords.length > 0 ? 2 : 0);
    if (charCount + addedCost > maxTotalChars && excludeWords.length > 0) continue;

    excludeWords.push(trimmed);
    charCount += addedCost;
  }

  return {
    excludeWords,
    totalCandidates,
    droppedByCap: Math.max(0, totalCandidates - excludeWords.length),
  };
}

export type FieldLoadOutcomeKind =
  | 'success'
  | 'cache_hit'
  | 'aborted'
  | 'offline'
  | 'validation_error'
  | 'no_new_after_filter'
  | 'error';

export function mapFieldLoadErrorMessage(
  err: any,
  lang: AppLanguage
): { kind: 'aborted' | 'validation_error' | 'error'; message: string } {
  const safeLang = resolveAppLanguage(lang);
  if (err?.code === 'REQUEST_ABORTED' || err?.name === 'AbortError') {
    return { kind: 'aborted', message: '' };
  }
  if (
    err?.code === 'SUGGEST_TERMS_ALL_INVALID' ||
    err?.code === 'SUGGEST_TERMS_INVALID' ||
    err?.code === 'MAX_TOKENS_TRUNCATION'
  ) {
    return {
      kind: 'validation_error',
      message: translate(safeLang, 'field.validationRetryMsg'),
    };
  }
  return {
    kind: 'error',
    message: typeof err?.message === 'string' && err.message.trim()
      ? err.message
      : translate(safeLang, 'field.loadFail'),
  };
}

export class FieldSuggestionRequestManager {
  private requestId = 0;
  private activeController: AbortController | null = null;
  private disposed = false;
  public activeLoadingFieldKey: string | null = null;
  public completedFieldKey: string | null = null;
  public failedFieldKey: string | null = null;
  public lastLoadedFieldKey: string | null = null;

  public shouldAutoLoad(fieldKey: string): boolean {
    if (!fieldKey || this.disposed) return false;
    if (this.activeLoadingFieldKey === fieldKey) return false;
    if (this.completedFieldKey === fieldKey) return false;
    if (this.failedFieldKey === fieldKey) return false;
    return true;
  }

  public clearFailedState(): void {
    this.failedFieldKey = null;
  }

  public beginRequest(fieldKey: string): { id: number; signal: AbortSignal } {
    this.activeController?.abort();
    this.requestId += 1;
    const controller = new AbortController();
    this.activeController = controller;
    this.activeLoadingFieldKey = fieldKey;
    this.failedFieldKey = null;
    if (this.completedFieldKey !== fieldKey) {
      this.completedFieldKey = null;
    }
    return { id: this.requestId, signal: controller.signal };
  }

  public markSuccess(id: number, fieldKey: string): void {
    if (!this.isLatest(id)) return;
    this.activeLoadingFieldKey = null;
    this.completedFieldKey = fieldKey;
    this.lastLoadedFieldKey = fieldKey;
    this.failedFieldKey = null;
  }

  public markFailed(id: number, fieldKey: string): void {
    if (!this.isLatest(id)) return;
    this.activeLoadingFieldKey = null;
    if (this.completedFieldKey === fieldKey) {
      this.completedFieldKey = null;
    }
    this.failedFieldKey = fieldKey;
  }

  public finishIfLatest(id: number): boolean {
    if (!this.isLatest(id)) return false;
    this.activeLoadingFieldKey = null;
    this.activeController = null;
    return true;
  }

  public isLatest(id: number): boolean {
    return !this.disposed && id === this.requestId;
  }

  public abortActive(): void {
    this.requestId += 1;
    this.activeController?.abort();
    this.activeController = null;
    this.activeLoadingFieldKey = null;
    this.failedFieldKey = null;
  }

  public dispose(): void {
    this.disposed = true;
    this.abortActive();
  }
}

export interface ExecuteFieldLoadParams {
  manager: FieldSuggestionRequestManager;
  fieldKey: string;
  promptText: string;
  lang: AppLanguage;
  isFocused: boolean;
  forceRefresh?: boolean;
  recentBatchTerms: string[];
  extraSavedKeys?: Iterable<string>;
  getDomainVocabulary: () => Promise<VocabularyItem[]>;
  ensureOnlineFn: (featureName: string) => Promise<boolean>;
  suggestTermsFn: (
    fieldKey: string,
    exclude: string[],
    count: number,
    customPrompt: string,
    lang: AppLanguage,
    signal: AbortSignal
  ) => Promise<AITerm[]>;
  featureLabel: string;
  onStartLoading: (preserveExisting: boolean) => void;
  onSuccess: (result: {
    terms: AITerm[];
    fromCache: boolean;
    noNewAfterFilter: boolean;
    nextRecentBatchTerms: string[];
  }) => void;
  onError: (outcome: { kind: 'offline' | 'validation_error' | 'error'; message: string }) => void;
  onFinishLoading: () => void;
  nowMs?: number;
}

export async function executeFieldSuggestionLoad(
  params: ExecuteFieldLoadParams
): Promise<FieldLoadOutcomeKind> {
  const { manager, fieldKey, promptText, lang, isFocused, forceRefresh = false } = params;
  if (!isFocused && !forceRefresh) {
    return 'aborted';
  }

  const now = params.nowMs ?? Date.now();
  const { id, signal } = manager.beginRequest(fieldKey);
  const sameFieldRefresh = forceRefresh && manager.completedFieldKey === fieldKey;
  params.onStartLoading(sameFieldRefresh);

  try {
    const savedItems = await params.getDomainVocabulary();
    if (!manager.isLatest(id) || signal.aborted) {
      return 'aborted';
    }
    const savedNormalizedSet = buildSavedTermNormalizedSet(savedItems, params.extraSavedKeys);

    if (!forceRefresh) {
      const cached = await getCachedFieldSuggestions(
        fieldKey,
        lang,
        promptText,
        savedNormalizedSet,
        now
      );
      if (!manager.isLatest(id) || signal.aborted) {
        return 'aborted';
      }
      if (cached.hit) {
        const sliced = cached.terms.slice(0, 8);
        manager.markSuccess(id, fieldKey);
        params.onSuccess({
          terms: sliced,
          fromCache: true,
          noNewAfterFilter: false,
          nextRecentBatchTerms: sliced.flatMap((t) => [t.original_term, t.tw_traditional]),
        });
        return 'cache_hit';
      }
    } else {
      await invalidateFieldSuggestionsCache(fieldKey, lang);
      if (!manager.isLatest(id) || signal.aborted) {
        return 'aborted';
      }
    }

    const online = await params.ensureOnlineFn(params.featureLabel);
    if (!manager.isLatest(id) || signal.aborted) {
      return 'aborted';
    }
    if (!online) {
      manager.markFailed(id, fieldKey);
      params.onError({ kind: 'offline', message: '' });
      return 'offline';
    }

    const { excludeWords } = buildFieldExclusionWords({
      savedDomainItems: savedItems,
      recentBatchTerms: params.recentBatchTerms,
      activeFieldKey: fieldKey,
    });

    const res = await params.suggestTermsFn(
      fieldKey,
      excludeWords,
      14,
      promptText,
      lang,
      signal
    );
    if (!manager.isLatest(id) || signal.aborted) {
      return 'aborted';
    }

    const filtered = filterFieldSuggestions(res, savedNormalizedSet, params.recentBatchTerms);
    const finalTerms = filtered.slice(0, 8);
    const noNewAfterFilter = res.length > 0 && finalTerms.length === 0;

    if (finalTerms.length > 0) {
      await saveCachedFieldSuggestions(fieldKey, lang, promptText, finalTerms, now);
    }

    manager.markSuccess(id, fieldKey);
    params.onSuccess({
      terms: finalTerms,
      fromCache: false,
      noNewAfterFilter,
      nextRecentBatchTerms:
        finalTerms.length > 0
          ? finalTerms.flatMap((t) => [t.original_term, t.tw_traditional])
          : params.recentBatchTerms,
    });
    return noNewAfterFilter ? 'no_new_after_filter' : 'success';
  } catch (err: any) {
    if (!manager.isLatest(id) || signal.aborted) {
      return 'aborted';
    }
    const mapped = mapFieldLoadErrorMessage(err, lang);
    if (mapped.kind === 'aborted') {
      return 'aborted';
    }
    manager.markFailed(id, fieldKey);
    params.onError({ kind: mapped.kind, message: mapped.message });
    return mapped.kind;
  } finally {
    if (manager.finishIfLatest(id)) {
      params.onFinishLoading();
    }
  }
}
