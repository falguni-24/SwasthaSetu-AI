import { safeLog } from '../shared/logger';
import { getRepository } from '../shared/repository';
import type { LanguageCode, LocalizedRecoveryPlan, OcrLowConfidenceFlag } from '../shared/types';
import { buildDoseSchedulePayload } from './scheduleReminders';

export interface SaveRecoveryPlanInput {
  summaryId: string;
  patientId: string;
  ocrText: string;
  ocrConfidenceAvg: number;
  lowConfidenceFlags: OcrLowConfidenceFlag[];
  needsHumanReview: boolean;
  doseIntegrityPassed?: boolean;
  plans: Partial<Record<LanguageCode, LocalizedRecoveryPlan>>;
  audioKeys: Partial<Record<LanguageCode, string>>;
}

export async function handler(event: SaveRecoveryPlanInput) {
  const repo = getRepository();
  const needsHumanReview =
    event.needsHumanReview || event.doseIntegrityPassed === false;

  await repo.updateSummary(event.patientId, event.summaryId, {
    ocrText: event.ocrText,
    ocrConfidenceAvg: event.ocrConfidenceAvg,
    lowConfidenceFlags: event.lowConfidenceFlags,
    needsHumanReview,
    plans: event.plans,
    audioKeys: event.audioKeys,
    status: needsHumanReview ? 'NEEDS_REVIEW' : 'READY',
  });

  if (event.plans.en) {
    const doseLogs = buildDoseSchedulePayload(
      event.patientId,
      event.summaryId,
      event.plans.en
    );
    await repo.saveDoseLogs(doseLogs);
  }

  safeLog('INFO', 'recovery_plan_saved', {
    summaryId: event.summaryId,
    needsHumanReview,
    languages: Object.keys(event.plans ?? {}),
  });

  return {
    summaryId: event.summaryId,
    patientId: event.patientId,
    needsHumanReview,
    plans: event.plans,
    doseLogsSaved: true,
  };
}

