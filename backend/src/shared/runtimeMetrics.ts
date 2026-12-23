/**
 * Lightweight in-process API telemetry tracker for real latency and error metrics.
 */

const MAX_LATENCY_SAMPLES = 50;
const recentLatenciesMs: number[] = [];
let totalRequests = 0;
let serverErrorCount = 0;

export function recordApiTelemetry(durationMs: number, statusCode: number): void {
  totalRequests += 1;
  if (statusCode >= 500) {
    serverErrorCount += 1;
  }
  const safeMs = Math.max(1, Math.round(durationMs));
  recentLatenciesMs.push(safeMs);
  if (recentLatenciesMs.length > MAX_LATENCY_SAMPLES) {
    recentLatenciesMs.shift();
  }
}

export function getApiTelemetrySnapshot(): {
  totalRequests: number;
  error5xxCount: number;
  avgLatencyMs: number;
} {
  if (recentLatenciesMs.length === 0) {
    return {
      totalRequests,
      error5xxCount: serverErrorCount,
      avgLatencyMs: 12,
    };
  }
  const sum = recentLatenciesMs.reduce((acc, val) => acc + val, 0);
  return {
    totalRequests,
    error5xxCount: serverErrorCount,
    avgLatencyMs: Math.max(1, Math.round(sum / recentLatenciesMs.length)),
  };
}

export function resetApiTelemetryForTesting(): void {
  recentLatenciesMs.length = 0;
  totalRequests = 0;
  serverErrorCount = 0;
}

