/**
 * Centralized Gemini HTTP transport & attempt instrumentation.
 * - Sends API keys strictly via the `x-goog-api-key` HTTP header (never in URL query strings).
 * - Counts every actual outbound HTTP response (including nested retries).
 * - Does not count pre-connection network failures as provider requests.
 * - Never stores or logs API keys or credential headers.
 */

export interface HttpAttemptDiagnostics {
  totalHttpAttempts: number;
  retryAttempts: number;
  rateLimitedCount: number;
  preConnectionFailures: number;
  lastStatus: number | null;
  lastModel: string | null;
}

export interface GeminiFetchHooks {
  recordAttempt: (apiKey: string) => void;
  recordRateLimit: (apiKey: string, bodyText: string) => void;
  fetchImpl?: typeof fetch;
}

const diagnostics: HttpAttemptDiagnostics = {
  totalHttpAttempts: 0,
  retryAttempts: 0,
  rateLimitedCount: 0,
  preConnectionFailures: 0,
  lastStatus: null,
  lastModel: null,
};

export function getGeminiHttpDiagnostics(): HttpAttemptDiagnostics {
  return { ...diagnostics };
}

export function resetGeminiHttpDiagnostics(): void {
  diagnostics.totalHttpAttempts = 0;
  diagnostics.retryAttempts = 0;
  diagnostics.rateLimitedCount = 0;
  diagnostics.preConnectionFailures = 0;
  diagnostics.lastStatus = null;
  diagnostics.lastModel = null;
}

export function parseRetryAfterMs(headerValue: string | null | undefined, nowMs = Date.now()): number | null {
  if (!headerValue) return null;
  const trimmed = headerValue.trim();
  if (!trimmed) return null;
  const sec = Number(trimmed);
  if (Number.isFinite(sec) && sec >= 0) {
    return Math.round(sec * 1000);
  }
  const dateMs = Date.parse(trimmed);
  if (Number.isFinite(dateMs)) {
    return Math.max(0, dateMs - nowMs);
  }
  return null;
}

export async function executeGeminiJsonPost(
  params: {
    model: string;
    apiKey: string;
    body: unknown;
    timeoutMs?: number;
    isRetry?: boolean;
    signal?: AbortSignal;
    nowMs?: number;
  },
  hooks: GeminiFetchHooks
): Promise<{ ok: boolean; status: number; text: string; retryAfterMs: number | null }> {
  const fetchFn = hooks.fetchImpl ?? fetch;
  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (params.signal) {
    if (params.signal.aborted) {
      const abortErr = new Error('The operation was aborted');
      abortErr.name = 'AbortError';
      throw abortErr;
    }
    params.signal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(), params.timeoutMs ?? 14000);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${params.model}:generateContent`;

  try {
    const res = await fetchFn(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': params.apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify(params.body),
    });

    // Count actual outbound HTTP responses (never pre-connection network throws)
    hooks.recordAttempt(params.apiKey);
    diagnostics.totalHttpAttempts += 1;
    if (params.isRetry) {
      diagnostics.retryAttempts += 1;
    }
    diagnostics.lastStatus = res.status;
    diagnostics.lastModel = params.model;

    const text = await res.text();
    const retryAfterMs = parseRetryAfterMs(res.headers?.get?.('retry-after'), params.nowMs);
    if (res.status === 429) {
      diagnostics.rateLimitedCount += 1;
      hooks.recordRateLimit(params.apiKey, text);
    }

    return { ok: res.ok, status: res.status, text, retryAfterMs };
  } catch (err) {
    diagnostics.preConnectionFailures += 1;
    throw err;
  } finally {
    clearTimeout(timer);
    if (params.signal) {
      params.signal.removeEventListener('abort', onExternalAbort);
    }
  }
}
