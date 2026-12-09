import { getKeyFingerprint } from '../utils/keyFingerprint';

interface CapabilityCacheEntry {
  models: string[];
  expiresAt: number;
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
 * Caches by key fingerprint (never raw key) with TTL; returns configuredPool safely on network errors.
 */
export async function getAvailableModelsForKey(
  apiKey: string,
  configuredPool: string[],
  options?: {
    ttlMs?: number;
    fetchImpl?: typeof fetch;
    nowMs?: number;
  }
): Promise<string[]> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey || configuredPool.length === 0) {
    return [...configuredPool];
  }

  const fp = getKeyFingerprint(trimmedKey);
  const now = options?.nowMs ?? Date.now();
  const cached = capabilityCache.get(fp);
  if (cached && cached.expiresAt > now) {
    const allowed = new Set(cached.models);
    const filtered = configuredPool.filter((m) => allowed.has(m));
    return filtered.length > 0 ? filtered : [...configuredPool];
  }

  const fetchFn = options?.fetchImpl ?? fetch;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetchFn(
      'https://generativelanguage.googleapis.com/v1beta/models?pageSize=50',
      {
        method: 'GET',
        headers: { 'x-goog-api-key': trimmedKey },
        signal: controller.signal,
      }
    );
    clearTimeout(timer);

    if (!res.ok) {
      return [...configuredPool];
    }

    const data: any = await res.json();
    const listed: any[] = Array.isArray(data?.models) ? data.models : [];
    const supportedNames = listed
      .filter(
        (m) =>
          typeof m?.name === 'string' &&
          Array.isArray(m?.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes('generateContent')
      )
      .map((m) => String(m.name).replace(/^models\//, ''));

    if (supportedNames.length === 0) {
      return [...configuredPool];
    }

    capabilityCache.set(fp, {
      models: supportedNames,
      expiresAt: now + (options?.ttlMs ?? DEFAULT_TTL_MS),
    });

    const allowedSet = new Set(supportedNames);
    const filtered = configuredPool.filter((m) => allowedSet.has(m));
    return filtered.length > 0 ? filtered : [...configuredPool];
  } catch {
    // Handle network failures without permanently disabling valid models
    return [...configuredPool];
  }
}
