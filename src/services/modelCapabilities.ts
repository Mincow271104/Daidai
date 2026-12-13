import { getKeyFingerprint } from '../utils/keyFingerprint';

interface CapabilityCacheEntry {
  models: string[];
  expiresAt: number;
}

export interface ModelCapabilityResult {
  models: string[];
  compatible: boolean;
  fromNetworkFallback: boolean;
  cacheHit: boolean;
  discoveryRequests: number;
}

const DEFAULT_TTL_MS = 10 * 60 * 1000;
const capabilityCache = new Map<string, CapabilityCacheEntry>();

export function invalidateModelCapabilitiesCache(apiKey?: string): void {
  if (!apiKey) {
    capabilityCache.clear();
    return;
  }
  capabilityCache.delete(getKeyFingerprint(apiKey));
}

/**
 * Filter configured models to those reported as supporting generateContent for the key.
 * - Successful /models response with >=1 intersection -> compatible: true, models: intersection.
 * - Successful /models response with 0 intersection -> compatible: false, models: [] (no unsafe fallback).
 * - Network / timeout / server failure -> compatible: true, fromNetworkFallback: true, models: configuredPool.
 * Cache is keyed strictly by SHA-256 fingerprint (never raw API key).
 */
export async function getAvailableModelsForKey(
  apiKey: string,
  configuredPool: string[],
  options?: {
    ttlMs?: number;
    fetchImpl?: typeof fetch;
    nowMs?: number;
    timeoutMs?: number;
    signal?: AbortSignal;
  }
): Promise<ModelCapabilityResult> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey || configuredPool.length === 0) {
    return {
      models: [...configuredPool],
      compatible: configuredPool.length > 0,
      fromNetworkFallback: false,
      cacheHit: false,
      discoveryRequests: 0,
    };
  }

  if (options?.signal?.aborted) {
    const abortErr = new Error('The operation was aborted');
    abortErr.name = 'AbortError';
    throw abortErr;
  }

  const fp = getKeyFingerprint(trimmedKey);
  const now = options?.nowMs ?? Date.now();
  const cached = capabilityCache.get(fp);
  if (cached && cached.expiresAt > now) {
    const allowed = new Set(cached.models);
    const filtered = configuredPool.filter((m) => allowed.has(m));
    return {
      models: filtered,
      compatible: filtered.length > 0,
      fromNetworkFallback: false,
      cacheHit: true,
      discoveryRequests: 0,
    };
  }

  const fetchFn = options?.fetchImpl ?? fetch;
  let discoveryRequests = 0;
  try {
    const supportedNamesSet = new Set<string>();
    let pageToken = '';
    let pageCount = 0;

    do {
      if (options?.signal?.aborted) {
        const abortErr = new Error('The operation was aborted');
        abortErr.name = 'AbortError';
        throw abortErr;
      }
      pageCount += 1;
      const controller = new AbortController();
      const onExternalAbort = () => controller.abort();
      if (options?.signal) {
        options.signal.addEventListener('abort', onExternalAbort, { once: true });
      }
      const timeoutMs = Math.max(1, options?.timeoutMs ?? 2500);
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const url =
        'https://generativelanguage.googleapis.com/v1beta/models?pageSize=100' +
        (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '');
      let res: Response;
      try {
        discoveryRequests += 1;
        res = await fetchFn(url, {
          method: 'GET',
          headers: { 'x-goog-api-key': trimmedKey },
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
        if (options?.signal) {
          options.signal.removeEventListener('abort', onExternalAbort);
        }
      }

      if (!res.ok) {
        if (pageCount === 1) {
          return {
            models: [...configuredPool],
            compatible: true,
            fromNetworkFallback: true,
            cacheHit: false,
            discoveryRequests,
          };
        }
        break;
      }

      const data: any = await res.json();
      const listed: any[] = Array.isArray(data?.models) ? data.models : [];
      for (const m of listed) {
        if (
          typeof m?.name === 'string' &&
          Array.isArray(m?.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes('generateContent')
        ) {
          supportedNamesSet.add(String(m.name).replace(/^models\//, ''));
        }
      }
      pageToken = typeof data?.nextPageToken === 'string' ? data.nextPageToken : '';
    } while (pageToken && pageCount < 10);

    const supportedNames = Array.from(supportedNamesSet);
    capabilityCache.set(fp, {
      models: supportedNames,
      expiresAt: now + (options?.ttlMs ?? DEFAULT_TTL_MS),
    });

    const filtered = configuredPool.filter((m) => supportedNamesSet.has(m));
    return {
      models: filtered,
      compatible: filtered.length > 0,
      fromNetworkFallback: false,
      cacheHit: false,
      discoveryRequests,
    };
  } catch (err) {
    if (options?.signal?.aborted) {
      throw err;
    }
    return {
      models: [...configuredPool],
      compatible: true,
      fromNetworkFallback: true,
      cacheHit: false,
      discoveryRequests,
    };
  }
}
