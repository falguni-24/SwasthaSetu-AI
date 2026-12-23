import {
  BedrockRuntimeClient,
  ConverseCommand,
} from '@aws-sdk/client-bedrock-runtime';
import { safeLog } from '../shared/logger';
import type {
  DoseSlot,
  LocalizedRecoveryPlan,
  MedicationItem,
} from '../shared/types';
import type { ExtractedMedicalEntities } from './comprehendMedical';

export interface DoseIntegrityResult {
  passed: boolean;
  warnings: string[];
  medications: MedicationItem[];
}

function normalizeDoseTokens(text: string): string[] {
  const matches = text
    .toLowerCase()
    .match(/\b\d+(?:\.\d+)?\s*(?:mg|ml|mcg|g|iu|units?)\b/g);
  return (matches ?? []).map((m) => m.replace(/\s+/g, ''));
}

/**
 * Deterministic safety guard verifying that AI-generated medications and dosages
 * strictly originate from the OCR text and Comprehend Medical extraction.
 */
export function verifyPlanDoseIntegrity(
  plan: LocalizedRecoveryPlan,
  ocrText: string,
  entities: ExtractedMedicalEntities
): DoseIntegrityResult {
  const sourceCorpus = `${ocrText}\n${entities.medications
    .map((m) => `${m.name} ${m.dosage} ${m.frequency}`)
    .join('\n')}`.toLowerCase();
  const allowedDoseTokens = new Set(normalizeDoseTokens(sourceCorpus));

  const warnings: string[] = [];
  const verifiedMeds = plan.medications.map((med) => {
    const firstWord = med.name.toLowerCase().split(/[\s-]+/)[0] ?? '';
    const nameInSource = firstWord.length >= 3 && sourceCorpus.includes(firstWord);
    const medDoseTokens = normalizeDoseTokens(med.dosage);
    const allDosesVerified = medDoseTokens.every((tok) =>
      allowedDoseTokens.has(tok)
    );

    const verified = nameInSource && allDosesVerified;
    if (!verified) {
      warnings.push(
        `Dose integrity review flagged for "${med.name} (${med.dosage})": verify against original discharge paper.`
      );
    }
    return {
      ...med,
      confidenceVerified: verified && med.confidenceVerified !== false,
    };
  });

  return {
    passed: warnings.length === 0,
    warnings,
    medications: verifiedMeds,
  };
}

function inferSlot(text: string): DoseSlot {
  const lower = text.toLowerCase();
  if (lower.includes('night') || lower.includes('bedtime') || lower.includes('hs')) {
    return 'night';
  }
  if (lower.includes('afternoon') || lower.includes('lunch') || lower.includes('midday')) {
    return 'afternoon';
  }
  return 'morning';
}

export function buildDeterministicLocalPlan(
  ocrText: string,
  entities: ExtractedMedicalEntities
): LocalizedRecoveryPlan {
  const lines = ocrText.split(/\r?\n/).map((l) => l.trim());
  const medications: MedicationItem[] = entities.medications.flatMap((m) => {
    const freqLower = m.frequency.toLowerCase();
    // Handle BD / 1-0-1 schedules cleanly across morning + night
    if (freqLower.includes('1-0-1') || freqLower.includes('twice') || freqLower.includes('bd')) {
      return [
        {
          name: m.name,
          dosage: m.dosage,
          frequency: m.frequency,
          slot: 'morning' as const,
          timingNote: 'Morning dose as prescribed',
          confidenceVerified: true,
        },
        {
          name: m.name,
          dosage: m.dosage,
          frequency: m.frequency,
          slot: 'night' as const,
          timingNote: 'Night dose as prescribed',
          confidenceVerified: true,
        },
      ];
    }
    return [
      {
        name: m.name,
        dosage: m.dosage,
        frequency: m.frequency,
        slot: inferSlot(m.frequency),
        timingNote: m.frequency,
        confidenceVerified: true,
      },
    ];
  });

  const dietLine = lines.find((l) => /^diet:/i.test(l));
  const activityLine = lines.find((l) => /^activity:/i.test(l));
  const warningLine = lines.find((l) => /^warning/i.test(l));
  const followUpLine = lines.find((l) => /^follow-up:/i.test(l));
  const dateMatch = followUpLine?.match(/\b(\d{4}-\d{2}-\d{2})\b/);

  const diagText =
    entities.conditions.length > 0
      ? `You were treated for ${entities.conditions.join(' and ')}. Follow your recovery schedule carefully and complete all medicines exactly as written on your discharge paper.`
      : 'Review your simplified discharge instructions below and follow your doctor’s exact medicine schedule.';

  return {
    language: 'en',
    diagnosisSummary: diagText,
    medications,
    dietInstructions: dietLine
      ? [dietLine.replace(/^diet:\s*/i, '')]
      : ['Eat light, home-cooked meals and stay hydrated as advised by your doctor.'],
    activityInstructions: activityLine
      ? [activityLine.replace(/^activity:\s*/i, '')]
      : ['Rest adequately and resume gentle walking only as cleared by your doctor.'],
    warningSigns: warningLine
      ? warningLine
          .replace(/^warning signs:\s*/i, '')
          .split(/[,;-]/)
          .map((s) => s.trim())
          .filter((s) => s.length > 3 && !/call doctor/i.test(s))
      : ['Chest pain', 'Difficulty breathing', 'High fever or dizziness'],
    followUpDate: dateMatch?.[1],
    followUpInstructions: followUpLine?.replace(/^follow-up:\s*/i, ''),
  };
}

export async function generatePlainPlanWithBedrock(
  ocrText: string,
  entities: ExtractedMedicalEntities,
  client = new BedrockRuntimeClient({})
): Promise<{ plan: LocalizedRecoveryPlan; integrity: DoseIntegrityResult }> {
  const modelId =
    process.env.BEDROCK_MODEL_ID ?? 'us.anthropic.claude-3-5-haiku-20241022-v1:0';

  const systemPrompt = [
    'You are SwasthaSetu AI, a clinical communication assistant for patients and elderly users.',
    'Convert the hospital discharge text into clear, simple 6th-grade English JSON.',
    'STRICT SAFETY RULES:',
    '1. ONLY restate and simplify facts explicitly present in the OCR text and extracted entities.',
    '2. NEVER add medicines, NEVER invent doses, NEVER change frequencies or numbers.',
    '3. Group each medicine into "morning", "afternoon", or "night".',
    '4. Output valid JSON matching: { "diagnosisSummary": string, "medications": [{ "name": string, "dosage": string, "frequency": string, "slot": "morning"|"afternoon"|"night", "timingNote": string }], "dietInstructions": string[], "activityInstructions": string[], "warningSigns": string[], "followUpDate": string|null, "followUpInstructions": string }.',
  ].join('\n');

  const res = await client.send(
    new ConverseCommand({
      modelId,
      system: [{ text: systemPrompt }],
      inferenceConfig: { temperature: 0, maxTokens: 1500 },
      messages: [
        {
          role: 'user',
          content: [
            {
              text: `OCR TEXT:\n${ocrText}\n\nEXTRACTED ENTITIES:\n${JSON.stringify(
                entities
              )}`,
            },
          ],
        },
      ],
    })
  );

  const rawText = res.output?.message?.content?.[0]?.text ?? '';
  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('Bedrock did not return structured JSON recovery plan');
  }

  const parsed = JSON.parse(jsonMatch[0]) as Omit<LocalizedRecoveryPlan, 'language'>;
  const candidatePlan: LocalizedRecoveryPlan = {
    language: 'en',
    diagnosisSummary: parsed.diagnosisSummary,
    medications: (parsed.medications ?? []).map((m) => ({
      ...m,
      confidenceVerified: true,
    })),
    dietInstructions: parsed.dietInstructions ?? [],
    activityInstructions: parsed.activityInstructions ?? [],
    warningSigns: parsed.warningSigns ?? [],
    followUpDate: parsed.followUpDate ?? undefined,
    followUpInstructions: parsed.followUpInstructions ?? undefined,
  };

  const integrity = verifyPlanDoseIntegrity(candidatePlan, ocrText, entities);
  candidatePlan.medications = integrity.medications;

  return { plan: candidatePlan, integrity };
}

export async function handler(event: {
  summaryId: string;
  patientId: string;
  ocrText: string;
  ocrConfidenceAvg: number;
  lowConfidenceFlags: unknown[];
  needsHumanReview: boolean;
  entities: ExtractedMedicalEntities;
}) {
  const { plan, integrity } = await generatePlainPlanWithBedrock(
    event.ocrText,
    event.entities
  );

  const needsHumanReview = event.needsHumanReview || !integrity.passed;
  safeLog('INFO', 'bedrock_plan_generated', {
    summaryId: event.summaryId,
    medicationCount: plan.medications.length,
    doseIntegrityPassed: integrity.passed,
    needsHumanReview,
  });

  return {
    ...event,
    englishPlan: plan,
    doseIntegrityPassed: integrity.passed,
    integrityWarnings: integrity.warnings,
    needsHumanReview,
  };
}

