import { getKeyFingerprint } from '../utils/keyFingerprint';

export const GPU_DISCOVERY_BUDGET_MS = 600;
export const GPU_NEGATIVE_CACHE_TTL_MS = 30_000;

export type GpuConnectionState =
  | 'unconfigured'
  | 'reachable'
  | 'unauthorized'
  | 'unavailable';

interface NegativeCacheEntry {
  expiresAt: number;
}

const negativeCache = new Map<string, NegativeCacheEntry>();

export function invalidateGpuDiscoveryCache(): void {
  negativeCache.clear();
}

function buildDiscoveryCacheKey(candidates: string[], bearerToken: string): string {
  const tokenMarker = bearerToken ? getKeyFingerprint(bearerToken) : 'no_token';
  return `${candidates.join('|')}::${tokenMarker}`;
}

export function buildLocalGpuCandidates(params: {
  configuredUrl?: string | null;
  lastWorkingUrl?: string | null;
  devHostIp?: string | null;
  envUrl?: string | null;
}): string[] {
  const rawList = [
    params.configuredUrl,
    params.lastWorkingUrl,
    params.devHostIp ? `http://${params.devHostIp}:8000` : null,
    params.envUrl,
  ];
  const cleaned = rawList
    .map((u) => (u || '').trim().replace(/\/$/, ''))
    .filter((u) => u.length > 0 && /^https?:\/\//i.test(u));
  return Array.from(new Set(cleaned));
}

export interface GpuProbeResult {
  reachableUrl: string | null;
  unauthorized: boolean;
  fromNegativeCache: boolean;
}

async function probeSingleCandidate(
  baseUrl: string,
  bearerToken: string,
  budgetMs: number,
  fetchImpl: typeof fetch
): Promise<{ url: string; status: number | null; ok: boolean }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), budgetMs);
  try {
    const headers: Record<string, string> = {};
    if (bearerToken) {
      headers.Authorization = `Bearer ${bearerToken}`;
    }
    const res = await fetchImpl(`${baseUrl}/health`, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });
    return { url: baseUrl, status: res.status, ok: res.ok };
  } catch {
    return { url: baseUrl, status: null, ok: false };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Probe candidate local GPU servers concurrently within an ~600ms discovery budget,
 * using a 30-second negative cache keyed by a non-secret fingerprint.
 * Selects the highest-priority reachable candidate deterministically.
 */
export async function probeLocalGpuCandidates(
  candidates: string[],
  bearerToken: string,
  options?: {
    budgetMs?: number;
    negativeTtlMs?: number;
    nowMs?: number;
    fetchImpl?: typeof fetch;
  }
): Promise<GpuProbeResult> {
  if (candidates.length === 0) {
    return { reachableUrl: null, unauthorized: false, fromNegativeCache: false };
  }

  const nowMs = options?.nowMs ?? Date.now();
  const budgetMs = options?.budgetMs ?? GPU_DISCOVERY_BUDGET_MS;
  const negativeTtlMs = options?.negativeTtlMs ?? GPU_NEGATIVE_CACHE_TTL_MS;
  const fetchImpl = options?.fetchImpl ?? fetch;

  const cacheKey = buildDiscoveryCacheKey(candidates, bearerToken);
  const cachedNeg = negativeCache.get(cacheKey);
  if (cachedNeg && cachedNeg.expiresAt > nowMs) {
    return { reachableUrl: null, unauthorized: false, fromNegativeCache: true };
  }
  if (cachedNeg) {
    negativeCache.delete(cacheKey);
  }

  const results = await Promise.all(
    candidates.map((url) => probeSingleCandidate(url, bearerToken, budgetMs, fetchImpl))
  );

  // Deterministic priority: pick the first candidate in priority order that succeeded
  for (const candidate of candidates) {
    const match = results.find((r) => r.url === candidate && r.ok);
    if (match) {
      return { reachableUrl: match.url, unauthorized: false, fromNegativeCache: false };
    }
  }

  const unauthorized = results.some((r) => r.status === 401 || r.status === 403);
  negativeCache.set(cacheKey, { expiresAt: nowMs + negativeTtlMs });
  return { reachableUrl: null, unauthorized, fromNegativeCache: false };
}

export async function checkLocalGpuConnection(
  url: string,
  bearerToken: string,
  fetchImpl: typeof fetch = fetch
): Promise<GpuConnectionState> {
  const trimmed = (url || '').trim().replace(/\/$/, '');
  if (!trimmed) return 'unconfigured';
  const res = await probeSingleCandidate(trimmed, bearerToken, GPU_DISCOVERY_BUDGET_MS, fetchImpl);
  if (res.ok) return 'reachable';
  if (res.status === 401 || res.status === 403) return 'unauthorized';
  return 'unavailable';
}
