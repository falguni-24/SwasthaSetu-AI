import {
  CreateScheduleCommand,
  FlexibleTimeWindowMode,
  SchedulerClient,
} from '@aws-sdk/client-scheduler';
import { safeLog } from '../shared/logger';
import type { DoseSlot, LocalizedRecoveryPlan } from '../shared/types';

export const SLOT_TIMES: Record<DoseSlot, string> = {
  morning: '08:30',
  afternoon: '13:30',
  night: '21:00',
};

export function buildDoseSchedulePayload(
  patientId: string,
  summaryId: string,
  plan: LocalizedRecoveryPlan
) {
  const today = new Date().toISOString().slice(0, 10);
  return plan.medications.map((med, idx) => ({
    doseId: `dose-${summaryId}-${today}-${med.slot}-${idx}`,
    summaryId,
    patientId,
    date: today,
    slot: med.slot,
    medicationName: med.name,
    dosage: med.dosage,
    scheduledTime: SLOT_TIMES[med.slot],
    status: 'PENDING' as const,
    caregiverAlerted: false,
  }));
}

export async function createAwsSchedulesForPlan(
  patientId: string,
  summaryId: string,
  plan: LocalizedRecoveryPlan,
  schedulerClient = new SchedulerClient({})
): Promise<number> {
  const groupName =
    process.env.SCHEDULER_GROUP_NAME ?? 'dischargesathi-reminders';
  const targetArn = process.env.REMINDER_LAMBDA_ARN;
  const roleArn = process.env.SCHEDULER_ROLE_ARN;

  if (!targetArn || !roleArn) {
    return 0;
  }

  let created = 0;
  const slots = Array.from(new Set(plan.medications.map((m) => m.slot)));
  for (const slot of slots) {
    const [hour, minute] = SLOT_TIMES[slot].split(':');
    const firstMed = plan.medications.find((m) => m.slot === slot);
    const scheduleName = `ds-${summaryId}-${slot}`.slice(0, 64);

    await schedulerClient.send(
      new CreateScheduleCommand({
        Name: scheduleName,
        GroupName: groupName,
        FlexibleTimeWindow: { Mode: FlexibleTimeWindowMode.OFF },
        ScheduleExpression: `cron(${Number(minute)} ${Number(hour)} * * ? *)`,
        ScheduleExpressionTimezone: 'Asia/Kolkata',
        Target: {
          Arn: targetArn,
          RoleArn: roleArn,
          Input: JSON.stringify({
            type: 'DOSE_REMINDER',
            patientId,
            summaryId,
            slot,
            medicationName: firstMed?.name,
            dosage: firstMed?.dosage,
          }),
        },
      })
    );
    created++;
  }

  return created;
}

export async function handler(event: {
  summaryId: string;
  patientId: string;
  plans: { en: LocalizedRecoveryPlan };
}) {
  const createdCount = await createAwsSchedulesForPlan(
    event.patientId,
    event.summaryId,
    event.plans.en
  );

  safeLog('INFO', 'eventbridge_schedules_created', {
    summaryId: event.summaryId,
    createdCount,
  });

  return {
    ...event,
    schedulesCreated: createdCount,
  };
}

