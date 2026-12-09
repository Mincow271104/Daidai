export const MAX_DIAGNOSTIC_ENTRIES = 50;

export interface DiagnosticEntry {
  timestamp: number;
  logicalCallCount: number;
  httpAttemptCount: number;
  retryCount: number;
  model: string;
  status: number | null;
  latencyMs: number;
  cacheHit: boolean;
  sttSource?: string;
  guardrailWarnings?: string[];
  errorCategory?: string;
}

const ringBuffer: DiagnosticEntry[] = [];

function boundSafeCode(value: unknown, maxLen: number = 64): string {
  return String(value ?? '').replace(/[\r\n]/g, ' ').trim().slice(0, maxLen);
}

/**
 * Append a strictly non-sensitive, allowlisted diagnostic entry to the 50-entry in-memory ring buffer.
 */
export function appendDiagnostic(entry: DiagnosticEntry): void {
  const sanitized: DiagnosticEntry = {
    timestamp: Number(entry.timestamp) || Date.now(),
    logicalCallCount: Number(entry.logicalCallCount) || 0,
    httpAttemptCount: Number(entry.httpAttemptCount) || 0,
    retryCount: Number(entry.retryCount) || 0,
    model: boundSafeCode(entry.model || 'unknown', 64),
    status: entry.status ?? null,
    latencyMs: Math.max(0, Math.round(Number(entry.latencyMs) || 0)),
    cacheHit: Boolean(entry.cacheHit),
    sttSource: entry.sttSource ? boundSafeCode(entry.sttSource, 32) : undefined,
    guardrailWarnings: Array.isArray(entry.guardrailWarnings)
      ? entry.guardrailWarnings.slice(0, 10).map((w) => boundSafeCode(w, 64)).filter(Boolean)
      : undefined,
    errorCategory: entry.errorCategory ? boundSafeCode(entry.errorCategory, 64) : undefined,
  };

  ringBuffer.push(sanitized);
  if (ringBuffer.length > MAX_DIAGNOSTIC_ENTRIES) {
    ringBuffer.splice(0, ringBuffer.length - MAX_DIAGNOSTIC_ENTRIES);
  }
}

export function getDiagnostics(): DiagnosticEntry[] {
  return ringBuffer.map((e) => ({
    ...e,
    guardrailWarnings: e.guardrailWarnings ? [...e.guardrailWarnings] : undefined,
  }));
}

export function clearDiagnostics(): void {
  ringBuffer.length = 0;
}
