import { safeLog } from '../shared/logger';
import { getRepository } from '../shared/repository';
import type { OcrLowConfidenceFlag } from '../shared/types';

export interface SaveOcrInput {
  summaryId: string;
  patientId: string;
  ocrText: string;
  ocrConfidenceAvg: number;
  lowConfidenceFlags: OcrLowConfidenceFlag[];
  needsHumanReview: boolean;
}

export async function handler(event: SaveOcrInput): Promise<SaveOcrInput> {
  const repo = getRepository();
  await repo.updateSummary(event.patientId, event.summaryId, {
    ocrText: event.ocrText,
    ocrConfidenceAvg: event.ocrConfidenceAvg,
    lowConfidenceFlags: event.lowConfidenceFlags,
    needsHumanReview: event.needsHumanReview,
    status: event.needsHumanReview ? 'NEEDS_REVIEW' : 'PROCESSING',
  });

  safeLog('INFO', 'ocr_saved_to_dynamodb', {
    summaryId: event.summaryId,
    ocrConfidenceAvg: event.ocrConfidenceAvg,
    needsHumanReview: event.needsHumanReview,
  });

  return event;
}

