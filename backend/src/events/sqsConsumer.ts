import crypto from 'node:crypto';
import type { SQSEvent } from 'aws-lambda';
import { dispatchSmsAndEmail } from '../scheduler/reminderDispatcher';
import { safeLog } from '../shared/logger';
import { getRepository } from '../shared/repository';
import type { DomainEventType } from '../shared/types';

interface EventBridgeEnvelope {
  'detail-type'?: DomainEventType;
  detail?: {
    eventId?: string;
    patientId?: string;
    summaryId?: string;
    detail?: string;
  };
}

export async function handler(event: SQSEvent) {
  const repo = getRepository();
  let processed = 0;

  for (const record of event.Records) {
    const parsed = JSON.parse(record.body) as EventBridgeEnvelope;
    const eventType = parsed['detail-type'];
    const detail = parsed.detail;
    if (!eventType || !detail?.patientId) continue;

    if (detail.eventId) {
      await repo.markSystemEventProcessed(detail.patientId, detail.eventId);
    }

    if (
      eventType === 'DischargeApproved' ||
      eventType === 'AppointmentMissed' ||
      eventType === 'FollowUpScheduled'
    ) {
      const patient = await repo.getUserProfile(detail.patientId);
      const consent = await repo.getConsent(detail.patientId);

      if (patient) {
        const typeMap = {
          DischargeApproved: 'DISCHARGE_APPROVED',
          AppointmentMissed: 'MISSED_APPOINTMENT',
          FollowUpScheduled: 'FOLLOWUP_REMINDER',
        } as const;

        await repo.addNotification({
          notificationId: `notif-${crypto.randomUUID().slice(0, 8)}`,
          patientId: patient.userId,
          summaryId: detail.summaryId ?? 'workflow',
          recipientRole: 'patient',
          channel: 'sms',
          type: typeMap[eventType],
          message: detail.detail ?? `Update: ${eventType}`,
          read: false,
          createdAt: new Date().toISOString(),
        });

        await dispatchSmsAndEmail({
          phoneNumber: patient.phoneNumber,
          email: patient.email,
          subject: `SwasthaSetu AI Update: ${eventType}`,
          message: detail.detail ?? `SwasthaSetu AI notification: ${eventType}`,
        });

        if (
          eventType === 'AppointmentMissed' &&
          consent.shareAppointmentsWithCaregiver &&
          patient.caregiverPhone
        ) {
          await repo.addNotification({
            notificationId: `notif-${crypto.randomUUID().slice(0, 8)}`,
            patientId: patient.userId,
            summaryId: detail.summaryId ?? 'appointment',
            recipientRole: 'caregiver',
            channel: 'sms',
            type: 'MISSED_APPOINTMENT',
            message: `Caregiver Notice: ${detail.detail ?? 'Follow-up appointment missed.'}`,
            read: false,
            createdAt: new Date().toISOString(),
          });
        }
      }
    }

    safeLog('INFO', 'sqs_event_processed', {
      eventType,
      eventId: detail.eventId,
      summaryId: detail.summaryId,
    });
    processed++;
  }

  return { processed };
}

