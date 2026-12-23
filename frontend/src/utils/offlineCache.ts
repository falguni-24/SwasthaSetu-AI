import type { DischargeSummaryRecord, DoseLogRecord } from '../types';

const SNAPSHOT_KEY_PREFIX = 'swasthasetu_offline_plan_v1_';

export interface OfflineRecoverySnapshot {
  savedAt: string;
  summaries: DischargeSummaryRecord[];
  doses: DoseLogRecord[];
}

export function saveOfflineRecoverySnapshot(
  userId: string,
  summaries: DischargeSummaryRecord[],
  doses: DoseLogRecord[]
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const payload: OfflineRecoverySnapshot = {
      savedAt: new Date().toISOString(),
      summaries: summaries.slice(0, 5),
      doses: doses.slice(0, 24),
    };
    localStorage.setItem(`${SNAPSHOT_KEY_PREFIX}${userId}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

export function loadOfflineRecoverySnapshot(
  userId: string
): OfflineRecoverySnapshot | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(`${SNAPSHOT_KEY_PREFIX}${userId}`);
    if (!raw) return null;
    return JSON.parse(raw) as OfflineRecoverySnapshot;
  } catch {
    return null;
  }
}

