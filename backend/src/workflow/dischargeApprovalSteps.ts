import crypto from 'node:crypto';
import { publishDomainEvent } from '../events/eventBus';
import { dispatchSmsAndEmail } from '../scheduler/reminderDispatcher';
import { safeLog } from '../shared/logger';
import { getRepository } from '../shared/repository';
import type { DischargeWorkflowCase } from '../shared/types';

export async function stepGenerateDigitalSummary(workflowId: string) {
  const repo = getRepository();
  const wf = await repo.getWorkflowCase(workflowId);
  if (!wf) throw new Error(`Workflow ${workflowId} not found`);

  const now = new Date().toISOString();
  const stageIdx = wf.stages.findIndex(
    (s) => s.stageId === 'DIGITAL_SUMMARY_GENERATED'
  );
  if (stageIdx >= 0) {
    wf.stages[stageIdx] = {
      ...wf.stages[stageIdx],
      status: 'COMPLETED',
      actorName: 'Step Functions Automation',
      notes: 'Digital discharge summary & QR verification card generated.',
      updatedAt: now,
    };
    wf.currentStageIndex = Math.max(wf.currentStageIndex, stageIdx + 1);
    wf.history.push({
      timestamp: now,
      stageId: 'DIGITAL_SUMMARY_GENERATED',
      status: 'COMPLETED',
      actorRole: 'system',
      actorName: 'Step Functions',
      note: 'Generated digital discharge summary and QR card.',
    });
    wf.updatedAt = now;
    await repo.saveWorkflowCase(wf);
  }

  safeLog('INFO', 'workflow_digital_summary_generated', { workflowId });
  return { workflowId };
}

export async function stepNotifyPatientDischarged(workflowId: string) {
  const repo = getRepository();
  const wf = await repo.getWorkflowCase(workflowId);
  if (!wf) throw new Error(`Workflow ${workflowId} not found`);

  const now = new Date().toISOString();
  const patient = await repo.getUserProfile(wf.patientId);
  const consent = await repo.getConsent(wf.patientId);

  const stageIdx = wf.stages.findIndex((s) => s.stageId === 'PATIENT_NOTIFIED');
  if (stageIdx >= 0) {
    wf.stages[stageIdx] = {
      ...wf.stages[stageIdx],
      status: 'COMPLETED',
      actorName: 'Amazon SNS / SES',
      notes: 'Discharge completion alert dispatched to patient and consented caregiver.',
      updatedAt: now,
    };
    wf.currentStageIndex = Math.max(wf.currentStageIndex, stageIdx + 1);
    wf.history.push({
      timestamp: now,
      stageId: 'PATIENT_NOTIFIED',
      status: 'COMPLETED',
      actorRole: 'system',
      actorName: 'Amazon SNS / SES',
      note: 'Patient notified of approved discharge summary.',
    });
    wf.updatedAt = now;
    await repo.saveWorkflowCase(wf);
  }

  if (patient) {
    await repo.addNotification({
      notificationId: `notif-${crypto.randomUUID().slice(0, 8)}`,
      patientId: patient.userId,
      summaryId: wf.summaryId ?? wf.workflowId,
      recipientRole: 'patient',
      channel: 'sms',
      type: 'DISCHARGE_APPROVED',
      message: `Discharge approved for ${wf.department}. Your digital recovery plan and QR discharge card are now active.`,
      read: false,
      createdAt: now,
    });

    if (process.env.LOCAL_DEMO_MODE !== 'true') {
      await dispatchSmsAndEmail({
        phoneNumber: patient.phoneNumber,
        email: patient.email,
        subject: 'SwasthaSetu AI: Your Discharge is Approved',
        message: `Your hospital discharge (${wf.department}) is approved. View your recovery plan in SwasthaSetu AI.`,
      });
    }

    if (consent.sharePlanWithCaregiver && patient.caregiverPhone) {
      await repo.addNotification({
        notificationId: `notif-${crypto.randomUUID().slice(0, 8)}`,
        patientId: patient.userId,
        summaryId: wf.summaryId ?? wf.workflowId,
        recipientRole: 'caregiver',
        channel: 'sms',
        type: 'DISCHARGE_APPROVED',
        message: `Caregiver Update: Discharge approved for ${wf.patientName} (${wf.department}).`,
        read: false,
        createdAt: now,
      });
    }
  }

  await publishDomainEvent({
    eventType: 'DischargeApproved',
    patientId: wf.patientId,
    summaryId: wf.summaryId,
    detail: `Discharge workflow ${wf.workflowId} approved for ${wf.department}.`,
    source: 'dischargesathi.workflow',
  });

  return { workflowId };
}

export async function stepActivateRecoveryTracking(workflowId: string) {
  const repo = getRepository();
  const wf = await repo.getWorkflowCase(workflowId);
  if (!wf) throw new Error(`Workflow ${workflowId} not found`);

  const now = new Date().toISOString();
  const stageIdx = wf.stages.findIndex(
    (s) => s.stageId === 'RECOVERY_TRACKING_ACTIVE'
  );
  if (stageIdx >= 0) {
    wf.stages[stageIdx] = {
      ...wf.stages[stageIdx],
      status: 'COMPLETED',
      actorName: 'Recovery Tracker',
      notes: 'Medication reminders, recovery check-ins, and caregiver alerts are active.',
      updatedAt: now,
    };
    wf.currentStageIndex = wf.stages.length - 1;
    wf.overallStatus = 'COMPLETED';
    wf.history.push({
      timestamp: now,
      stageId: 'RECOVERY_TRACKING_ACTIVE',
      status: 'COMPLETED',
      actorRole: 'system',
      actorName: 'Recovery Tracker',
      note: 'Post-discharge recovery tracking activated.',
    });
    wf.updatedAt = now;
    await repo.saveWorkflowCase(wf);
  }

  await repo.addAuditLog({
    auditId: `aud-${crypto.randomUUID().slice(0, 8)}`,
    actorId: 'step-functions',
    actorRole: 'system',
    patientId: wf.patientId,
    action: 'WORKFLOW_COMPLETED',
    resourceType: 'DischargeWorkflow',
    resourceId: wf.workflowId,
    summary: `8-stage discharge workflow completed for ${wf.department}.`,
    createdAt: now,
  });

  return wf;
}

export async function runAutomatedCompletionStages(
  workflowId: string
): Promise<DischargeWorkflowCase> {
  await stepGenerateDigitalSummary(workflowId);
  await stepNotifyPatientDischarged(workflowId);
  return stepActivateRecoveryTracking(workflowId);
}

export async function generateSummaryLambdaHandler(event: {
  workflowId: string;
}) {
  return stepGenerateDigitalSummary(event.workflowId);
}

export async function notifyPatientLambdaHandler(event: {
  workflowId: string;
}) {
  return stepNotifyPatientDischarged(event.workflowId);
}

export async function activateRecoveryLambdaHandler(event: {
  workflowId: string;
}) {
  return stepActivateRecoveryTracking(event.workflowId);
}

