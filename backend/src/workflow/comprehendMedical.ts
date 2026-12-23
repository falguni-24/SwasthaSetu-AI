import {
  ComprehendMedicalClient,
  DetectEntitiesV2Command,
  type Entity,
} from '@aws-sdk/client-comprehendmedical';
import { safeLog } from '../shared/logger';

export interface ExtractedMedication {
  name: string;
  dosage: string;
  frequency: string;
  route?: string;
  duration?: string;
  confidence: number;
}

export interface ExtractedMedicalEntities {
  medications: ExtractedMedication[];
  conditions: string[];
}

export function parseComprehendEntities(
  entities: Entity[]
): ExtractedMedicalEntities {
  const medications: ExtractedMedication[] = [];
  const conditions = new Set<string>();

  for (const entity of entities) {
    if (entity.Category === 'MEDICAL_CONDITION' && entity.Text) {
      conditions.add(entity.Text.trim());
    }

    if (entity.Category === 'MEDICATION' && entity.Text) {
      const attrs = entity.Attributes ?? [];
      const findAttr = (type: string) =>
        attrs
          .filter((a) => a.Type === type && a.Text)
          .map((a) => a.Text!.trim())
          .join(' ');

      const dosage = [findAttr('STRENGTH'), findAttr('DOSAGE')]
        .filter(Boolean)
        .join(' ')
        .trim();

      medications.push({
        name: entity.Text.trim(),
        dosage: dosage || 'As written in summary',
        frequency: findAttr('FREQUENCY') || 'Once daily',
        route: findAttr('ROUTE_OR_MODE') || undefined,
        duration: findAttr('DURATION') || undefined,
        confidence: Number(((entity.Score ?? 0.9) * 100).toFixed(1)),
      });
    }
  }

  return {
    medications,
    conditions: Array.from(conditions),
  };
}

export function extractLocalEntitiesFromText(
  ocrText: string
): ExtractedMedicalEntities {
  const lines = ocrText.split(/\r?\n/).map((l) => l.trim());
  const medications: ExtractedMedication[] = [];
  const conditions: string[] = [];

  for (const line of lines) {
    const diagMatch = line.match(/(?:Diagnosis|Condition):\s*(.+)/i);
    if (diagMatch?.[1]) {
      diagMatch[1].split(/[,;]/).forEach((c) => {
        const clean = c.trim();
        if (clean) conditions.push(clean);
      });
    }

    const medMatch = line.match(
      /^\d+\.\s*(?:Tab|Cap|Syp|Inj)?\s*([A-Za-z0-9-]+(?:\s+[A-Za-z0-9-]+)?)\s+(\d+(?:\.\d+)?\s*(?:mg|ml|mcg|g|gm|iu|units|drops|puffs?|tablets?|tabs?|caps?|spoons?|tsp|%))\s*[-–]\s*(.+)$/i
    );
    if (medMatch) {
      medications.push({
        name: medMatch[1].trim(),
        dosage: medMatch[2].trim(),
        frequency: medMatch[3].trim(),
        confidence: 95.0,
      });
    }
  }

  return { medications, conditions };
}

export async function extractMedicalEntitiesWithAws(
  ocrText: string,
  client = new ComprehendMedicalClient({
    region:
      process.env.COMPREHEND_MEDICAL_REGION ??
      process.env.AWS_REGION ??
      'us-east-1',
  })
): Promise<ExtractedMedicalEntities> {
  // Comprehend Medical DetectEntitiesV2 accepts up to 20,000 UTF-8 characters per call
  const truncated = ocrText.slice(0, 19500);
  if (!truncated.trim()) {
    return { medications: [], conditions: [] };
  }
  const res = await client.send(
    new DetectEntitiesV2Command({
      Text: truncated,
    })
  );
  return parseComprehendEntities(res.Entities ?? []);
}

export async function handler(event: {
  summaryId: string;
  patientId: string;
  ocrText: string;
  ocrConfidenceAvg: number;
  lowConfidenceFlags: unknown[];
  needsHumanReview: boolean;
}) {
  const entities = await extractMedicalEntitiesWithAws(event.ocrText);
  safeLog('INFO', 'comprehend_medical_completed', {
    summaryId: event.summaryId,
    medicationCount: entities.medications.length,
    conditionCount: entities.conditions.length,
  });
  return {
    ...event,
    entities,
  };
}

