import { safeLog } from '../shared/logger';
import { getRepository } from '../shared/repository';

export async function handler(event: {
  detail?: { object?: { key?: string } };
  summaryId?: string;
  patientId?: string;
}) {
  let summaryId = event.summaryId;
  let patientId = event.patientId;

  if ((!summaryId || !patientId) && event.detail?.object?.key) {
    const parts = event.detail.object.key.split('/');
    patientId = parts[1];
    summaryId = parts[2];
  }

  if (summaryId && patientId) {
    const repo = getRepository();
    await repo.updateSummary(patientId, summaryId, {
      status: 'FAILED',
      needsHumanReview: true,
    });
  }

  safeLog('ERROR', 'workflow_execution_failed', {
    summaryId: summaryId ?? 'unknown',
  });

  return { failed: true, summaryId };
}

