import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import { safeLog } from '../shared/logger';
import { getRepository } from '../shared/repository';
import { SAFETY_DISCLAIMER } from '../shared/types';

export interface ReminderPayload {
  type: 'DOSE_REMINDER' | 'MISSED_DOSE_CHECK' | 'FOLLOWUP_REMINDER';
  patientId: string;
  summaryId: string;
  doseId?: string;
  slot?: string;
  medicationName?: string;
  dosage?: string;
  followUpDate?: string;
}

export async function dispatchSmsAndEmail(
  args: {
    phoneNumber?: string;
    email?: string;
    subject: string;
    message: string;
  },
  snsClient = new SNSClient({}),
  sesClient = new SESClient({})
): Promise<{ smsSent: boolean; emailSent: boolean }> {
  let smsSent = false;
  let emailSent = false;

  if (args.phoneNumber && args.phoneNumber.startsWith('+')) {
    await snsClient.send(
      new PublishCommand({
        PhoneNumber: args.phoneNumber,
        Message: `${args.message} (${SAFETY_DISCLAIMER.en})`,
        MessageAttributes: {
          'AWS.SNS.SMS.SMSType': {
            DataType: 'String',
            StringValue: 'Transactional',
          },
        },
      })
    );
    smsSent = true;
  }

  const fromEmail = process.env.SES_FROM_EMAIL;
  if (args.email && fromEmail && args.email.includes('@')) {
    await sesClient.send(
      new SendEmailCommand({
        Source: fromEmail,
        Destination: { ToAddresses: [args.email] },
        Message: {
          Subject: { Data: args.subject },
          Body: {
            Text: {
              Data: `${args.message}\n\n${SAFETY_DISCLAIMER.en}`,
            },
          },
        },
      })
    );
    emailSent = true;
  }

  return { smsSent, emailSent };
}

export async function handler(event: ReminderPayload) {
  const repo = getRepository();
  const patient = await repo.getUserProfile(event.patientId);
  if (!patient) {
    safeLog('WARN', 'reminder_patient_missing', { summaryId: event.summaryId });
    return { skipped: true };
  }

  if (event.type === 'FOLLOWUP_REMINDER') {
    const msg = `SwasthaSetu AI Follow-Up Reminder: Your doctor appointment is scheduled for ${event.followUpDate ?? 'upcoming date'}.`;
    const res = await dispatchSmsAndEmail({
      phoneNumber: patient.phoneNumber,
      email: patient.email,
      subject: 'SwasthaSetu AI: Upcoming Follow-Up Appointment',
      message: msg,
    });
    safeLog('INFO', 'followup_reminder_dispatched', {
      summaryId: event.summaryId,
      ...res,
    });
    return res;
  }

  const msg =
    event.type === 'MISSED_DOSE_CHECK'
      ? `SwasthaSetu AI Family Alert: Scheduled ${event.slot ?? ''} medicine (${event.medicationName ?? 'dose'} ${event.dosage ?? ''}) has not been marked taken.`
      : `SwasthaSetu AI Medicine Reminder: Time for your ${event.slot ?? ''} medicine (${event.medicationName ?? 'dose'} ${event.dosage ?? ''}).`;

  const targetPhone =
    event.type === 'MISSED_DOSE_CHECK'
      ? patient.caregiverPhone
      : patient.phoneNumber;
  const targetEmail =
    event.type === 'MISSED_DOSE_CHECK'
      ? patient.caregiverEmail
      : patient.email;

  const res = await dispatchSmsAndEmail({
    phoneNumber: targetPhone,
    email: targetEmail,
    subject:
      event.type === 'MISSED_DOSE_CHECK'
        ? 'SwasthaSetu AI: Caregiver Missed-Dose Alert'
        : 'SwasthaSetu AI: Medicine Reminder',
    message: msg,
  });

  safeLog('INFO', 'dose_notification_dispatched', {
    summaryId: event.summaryId,
    type: event.type,
    ...res,
  });

  return res;
}

