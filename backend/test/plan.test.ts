import { describe, expect, it } from 'vitest';
import {
  buildDeterministicLocalPlan,
  verifyPlanDoseIntegrity,
} from '../src/workflow/bedrockPlan';
import {
  extractLocalEntitiesFromText,
  parseComprehendEntities,
} from '../src/workflow/comprehendMedical';
import {
  buildSpokenRecoveryScript,
  localizePlanForDemo,
} from '../src/workflow/translateAndPolly';

describe('Comprehend Medical, Bedrock Plan, Dose Guard & Localization (Milestone 3)', () => {
  const sampleOcr = [
    'Diagnosis: Acute Anterior Wall STEMI, Hypertension',
    '1. Tab Aspirin 75 mg - 1 tablet once daily after breakfast (Morning)',
    '2. Tab Atorvastatin 40 mg - 1 tablet once daily at bedtime (Night)',
    'Diet: Low salt heart-healthy diet.',
    'Warning Signs: Chest pain, shortness of breath - call doctor immediately.',
  ].join('\n');

  it('parses Comprehend Medical medication entities and attributes', () => {
    const parsed = parseComprehendEntities([
      { Category: 'MEDICAL_CONDITION', Text: 'Acute STEMI', Score: 0.96 },
      {
        Category: 'MEDICATION',
        Text: 'Aspirin',
        Score: 0.98,
        Attributes: [
          { Type: 'STRENGTH', Text: '75 mg' },
          { Type: 'FREQUENCY', Text: 'once daily' },
        ],
      },
    ]);

    expect(parsed.conditions).toContain('Acute STEMI');
    expect(parsed.medications[0]?.name).toBe('Aspirin');
    expect(parsed.medications[0]?.dosage).toBe('75 mg');
  });

  it('verifies valid doses and catches hallucinated or altered dosages', () => {
    const entities = extractLocalEntitiesFromText(sampleOcr);
    const plan = buildDeterministicLocalPlan(sampleOcr, entities);

    const validCheck = verifyPlanDoseIntegrity(plan, sampleOcr, entities);
    expect(validCheck.passed).toBe(true);
    expect(validCheck.warnings).toHaveLength(0);

    // Simulate AI accidentally altering dosage 75 mg -> 300 mg or adding Warfarin
    const tamperedPlan = {
      ...plan,
      medications: [
        ...plan.medications,
        {
          name: 'Warfarin',
          dosage: '5 mg',
          frequency: 'Once daily',
          slot: 'night' as const,
          timingNote: 'Added unexpectedly',
          confidenceVerified: true,
        },
      ],
    };
    const tamperedCheck = verifyPlanDoseIntegrity(tamperedPlan, sampleOcr, entities);
    expect(tamperedCheck.passed).toBe(false);
    expect(tamperedCheck.warnings.length).toBeGreaterThan(0);
    expect(
      tamperedCheck.medications.find((m) => m.name === 'Warfarin')?.confidenceVerified
    ).toBe(false);
  });

  it('localizes plans into Hindi and Marathi while keeping dosages unchanged', () => {
    const entities = extractLocalEntitiesFromText(sampleOcr);
    const enPlan = buildDeterministicLocalPlan(sampleOcr, entities);
    const hiPlan = localizePlanForDemo(enPlan, 'hi', entities.conditions);
    const mrPlan = localizePlanForDemo(enPlan, 'mr', entities.conditions);

    expect(hiPlan.medications[0]?.dosage).toBe('75 mg');
    expect(mrPlan.medications[0]?.dosage).toBe('75 mg');
    expect(buildSpokenRecoveryScript(hiPlan)).toContain('सुबह की दवाइयाँ');
    expect(buildSpokenRecoveryScript(mrPlan)).toContain('सकाळची औषधे');
  });
});

