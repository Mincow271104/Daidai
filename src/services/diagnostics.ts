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

/**
 * Append a strictly non-sensitive diagnostic entry to the 50-entry in-memory ring buffer.
 */
export function appendDiagnostic(entry: DiagnosticEntry): void {
  const sanitized: DiagnosticEntry = {
    timestamp: entry.timestamp,
    logicalCallCount: entry.logicalCallCount,
    httpAttemptCount: entry.httpAttemptCount,
    retryCount: entry.retryCount,
    model: String(entry.model || 'unknown'),
    status: entry.status ?? null,
    latencyMs: Math.max(0, Math.round(entry.latencyMs)),
    cacheHit: Boolean(entry.cacheHit),
    sttSource: entry.sttSource ? String(entry.sttSource) : undefined,
    guardrailWarnings: Array.isArray(entry.guardrailWarnings)
      ? entry.guardrailWarnings.map(String)
      : undefined,
    errorCategory: entry.errorCategory ? String(entry.errorCategory) : undefined,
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
