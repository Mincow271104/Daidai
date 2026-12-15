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

export interface PersistentModelCapabilityStore {
  load(fingerprint: string): Promise<{ models: string[]; expiresAt: number } | null>;
  save(fingerprint: string, entry: { models: string[]; expiresAt: number }): Promise<void>;
  clear?(fingerprint?: string): Promise<void>;
}

interface DiscoveryOutcome {
  supportedNames: string[];
  fromNetworkFallback: boolean;
  discoveryRequests: number;
}

const DEFAULT_TTL_MS = 10 * 60 * 1000;
const capabilityCache = new Map<string, CapabilityCacheEntry>();
const inFlightDiscovery = new Map<string, Promise<DiscoveryOutcome>>();
let defaultPersistentStore: PersistentModelCapabilityStore | undefined;
let pendingPersistentClear: Promise<void> | null = null;

export function setDefaultPersistentCapabilityStore(store?: PersistentModelCapabilityStore): void {
  defaultPersistentStore = store;
}

export function invalidateModelCapabilitiesCache(apiKey?: string): void {
  if (!apiKey) {
    capabilityCache.clear();
    inFlightDiscovery.clear();
    if (defaultPersistentStore?.clear) {
      const p = defaultPersistentStore.clear().catch(() => {});
      pendingPersistentClear = p;
      p.finally(() => {
        if (pendingPersistentClear === p) pendingPersistentClear = null;
      });
    }
    return;
  }
  const fp = getKeyFingerprint(apiKey);
  capabilityCache.delete(fp);
  inFlightDiscovery.delete(fp);
  if (defaultPersistentStore?.clear) {
    const p = defaultPersistentStore.clear(fp).catch(() => {});
    pendingPersistentClear = p;
    p.finally(() => {
      if (pendingPersistentClear === p) pendingPersistentClear = null;
    });
  }
}

function makeAbortError(): Error {
  const err = new Error('The operation was aborted');
  err.name = 'AbortError';
  return err;
}

function raceWithSignalAndTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  signal?: AbortSignal
): Promise<T> {
  if (signal?.aborted) {
    return Promise.reject(makeAbortError());
  }
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      clearTimeout(timer);
      if (signal) {
        signal.removeEventListener('abort', onAbort);
      }
    };
    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(makeAbortError());
    };
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(makeAbortError());
    }, Math.max(1, timeoutMs));

    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }
    promise.then(
      (val) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(val);
      },
      (err) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(err);
      }
    );
  });
}

/**
 * Filter configured models to those reported as supporting generateContent for the key.
 * - Coalesces concurrent cold /models requests per key fingerprint so sibling calls reuse 1 fetch.
 * - Optional persistent store keys strictly by SHA-256 fingerprint (never raw key or raw HTTP body).
 * - Successful /models response with >=1 intersection -> compatible: true, models: intersection.
 * - Successful /models response with 0 intersection -> compatible: false, models: [] (no unsafe fallback).
 * - Network / timeout / server failure -> compatible: true, fromNetworkFallback: true, models: configuredPool.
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
    persistentStore?: PersistentModelCapabilityStore;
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
    throw makeAbortError();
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

  const pStore = options?.persistentStore ?? defaultPersistentStore;
  if (pStore) {
    try {
      if (pendingPersistentClear) {
        await pendingPersistentClear;
      }
      const persisted = await pStore.load(fp);
      if (
        persisted &&
        Array.isArray(persisted.models) &&
        typeof persisted.expiresAt === 'number' &&
        persisted.expiresAt > now
      ) {
        capabilityCache.set(fp, { models: persisted.models, expiresAt: persisted.expiresAt });
        const allowed = new Set(persisted.models);
        const filtered = configuredPool.filter((m) => allowed.has(m));
        return {
          models: filtered,
          compatible: filtered.length > 0,
          fromNetworkFallback: false,
          cacheHit: true,
          discoveryRequests: 0,
        };
      }
    } catch {
      // ignore corrupt persistent cache and fetch cleanly
    }
  }

  const fetchFn = options?.fetchImpl ?? fetch;
  const timeoutMs = Math.max(1, options?.timeoutMs ?? 2500);
  const canCoalesce = !options?.fetchImpl;
  const existingInFlight = canCoalesce ? inFlightDiscovery.get(fp) : undefined;

  if (existingInFlight) {
    try {
      const shared = await raceWithSignalAndTimeout(existingInFlight, timeoutMs, options?.signal);
      if (shared.fromNetworkFallback) {
        return {
          models: [...configuredPool],
          compatible: true,
          fromNetworkFallback: true,
          cacheHit: false,
          discoveryRequests: 0,
        };
      }
      const allowed = new Set(shared.supportedNames);
      const filtered = configuredPool.filter((m) => allowed.has(m));
      return {
        models: filtered,
        compatible: filtered.length > 0,
        fromNetworkFallback: false,
        cacheHit: true,
        discoveryRequests: 0,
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
        discoveryRequests: 0,
      };
    }
  }

  const runDiscovery = async (): Promise<DiscoveryOutcome> => {
    let discoveryRequests = 0;
    try {
      const supportedNamesSet = new Set<string>();
      let pageToken = '';
      let pageCount = 0;

      do {
        pageCount += 1;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), Math.max(timeoutMs, 2500));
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
        }

        if (!res.ok) {
          if (pageCount === 1) {
            return {
              supportedNames: [],
              fromNetworkFallback: true,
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
      const expiresAt = now + (options?.ttlMs ?? DEFAULT_TTL_MS);
      capabilityCache.set(fp, {
        models: supportedNames,
        expiresAt,
      });
      if (pStore) {
        pStore.save(fp, { models: supportedNames, expiresAt }).catch(() => {});
      }

      return {
        supportedNames,
        fromNetworkFallback: false,
        discoveryRequests,
      };
    } catch {
      return {
        supportedNames: [],
        fromNetworkFallback: true,
        discoveryRequests,
      };
    }
  };

  const discoveryPromise = runDiscovery();
  if (canCoalesce) {
    inFlightDiscovery.set(fp, discoveryPromise);
    discoveryPromise.finally(() => {
      if (inFlightDiscovery.get(fp) === discoveryPromise) {
        inFlightDiscovery.delete(fp);
      }
    });
  }

  try {
    const outcome = await raceWithSignalAndTimeout(discoveryPromise, timeoutMs, options?.signal);
    if (outcome.fromNetworkFallback) {
      return {
        models: [...configuredPool],
        compatible: true,
        fromNetworkFallback: true,
        cacheHit: false,
        discoveryRequests: outcome.discoveryRequests,
      };
    }
    const allowed = new Set(outcome.supportedNames);
    const filtered = configuredPool.filter((m) => allowed.has(m));
    return {
      models: filtered,
      compatible: filtered.length > 0,
      fromNetworkFallback: false,
      cacheHit: false,
      discoveryRequests: outcome.discoveryRequests,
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
      discoveryRequests: 1,
    };
  }
}
