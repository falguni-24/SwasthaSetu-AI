import crypto from 'node:crypto';
import { SFNClient, StartExecutionCommand } from '@aws-sdk/client-sfn';
import type { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import {
  canAccessPatient,
  extractAuthContext,
  HttpError,
  requireRole,
} from '../shared/auth';
import { getRequestOrigin, handleApiError, jsonResponse } from '../shared/http';
import { safeLog } from '../shared/logger';
import { getRepository } from '../shared/repository';
import type {
  DischargeWorkflowCase,
  WorkflowStageState,
} from '../shared/types';
import { runAutomatedCompletionStages } from '../workflow/dischargeApprovalSteps';

function buildInitialStages(
  doctorName: string,
  now: string,
  note: string
): WorkflowStageState[] {
  return [
    {
      stageId: 'DOCTOR_REQUEST',
      label: '1. Doctor Submits Discharge Request',
      requiredRole: 'clinic',
      status: 'COMPLETED',
      actorName: doctorName,
      notes: note,
      updatedAt: now,
    },
    {
      stageId: 'ADMIN_VERIFY',
      label: '2. Admin Verifies Discharge Details',
      requiredRole: 'admin',
      status: 'PENDING',
    },
    {
      stageId: 'BILLING_CLEARANCE',
      label: '3. Billing Clearance',
      requiredRole: 'admin',
      status: 'PENDING',
    },
    {
      stageId: 'PHARMACY_VERIFY',
      label: '4. Pharmacy Verification',
      requiredRole: 'clinic',
      status: 'PENDING',
    },
    {
      stageId: 'DOCTOR_FINAL_APPROVAL',
      label: '5. Doctor Final Approval',
      requiredRole: 'clinic',
      status: 'PENDING',
    },
    {
      stageId: 'DIGITAL_SUMMARY_GENERATED',
      label: '6. Digital Summary Generated',
      requiredRole: 'system',
      status: 'PENDING',
    },
    {
      stageId: 'PATIENT_NOTIFIED',
      label: '7. Patient Receives Notification',
      requiredRole: 'system',
      status: 'PENDING',
    },
    {
      stageId: 'RECOVERY_TRACKING_ACTIVE',
      label: '8. Recovery Tracking Active',
      requiredRole: 'system',
      status: 'PENDING',
    },
  ];
}

export async function handler(
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> {
  const origin = getRequestOrigin(event);
  try {
    const auth = extractAuthContext(event);
    const repo = getRepository();
    const path = event.path;

    // GET /workflow
    if (event.httpMethod === 'GET' && path === '/workflow') {
      let workflows: DischargeWorkflowCase[] = [];
      if (auth.role === 'patient') {
        workflows = await repo.listWorkflowCasesForPatient(auth.userId);
      } else if (auth.role === 'caregiver') {
        const profile = await repo.getUserProfile(auth.userId);
        const linked = profile?.linkedPatientIds ?? [];
        const lists = await Promise.all(
          linked.map((pid) => repo.listWorkflowCasesForPatient(pid))
        );
        workflows = lists.flat();
      } else {
        workflows = await repo.listWorkflowCasesForClinic(
          auth.clinicId ?? 'clinic-city-care'
        );
      }
      return jsonResponse(200, { workflows }, origin);
    }

    // POST /workflow (Doctor or Admin creates a discharge approval workflow)
    if (event.httpMethod === 'POST' && path === '/workflow') {
      requireRole(auth, ['clinic', 'admin']);
      const payload = JSON.parse(event.body ?? '{}') as {
        patientId?: string;
        patientName?: string;
        department?: string;
        summaryId?: string;
        note?: string;
      };
      const patientId = payload.patientId ?? 'patient-ramesh';
      const patientProfile = await repo.getUserProfile(patientId);
      const actorProfile = await repo.getUserProfile(auth.userId);
      const now = new Date().toISOString();
      const workflowId = `wf-${crypto.randomUUID().slice(0, 8)}`;
      const doctorName = actorProfile?.fullName ?? auth.email ?? 'Attending Doctor';
      const note =
        payload.note?.trim() || 'Discharge initiated with recovery summary.';

      const wf: DischargeWorkflowCase = {
        workflowId,
        patientId,
        patientName:
          payload.patientName ?? patientProfile?.fullName ?? patientId,
        clinicId: auth.clinicId ?? 'clinic-city-care',
        department: payload.department ?? 'Cardiology',
        summaryId: payload.summaryId,
        currentStageIndex: 1, // Waiting on ADMIN_VERIFY
        overallStatus: 'PENDING',
        stages: buildInitialStages(doctorName, now, note),
        history: [
          {
            timestamp: now,
            stageId: 'DOCTOR_REQUEST',
            status: 'COMPLETED',
            actorRole: auth.role,
            actorName: doctorName,
            note,
          },
        ],
        createdAt: now,
        updatedAt: now,
      };

      await repo.saveWorkflowCase(wf);
      await repo.addAuditLog({
        auditId: `aud-${crypto.randomUUID().slice(0, 8)}`,
        actorId: auth.userId,
        actorRole: auth.role,
        patientId,
        action: 'CREATE_WORKFLOW',
        resourceType: 'DischargeWorkflow',
        resourceId: workflowId,
        summary: `Initiated 8-stage discharge workflow for ${wf.department}.`,
        createdAt: now,
      });

      safeLog('INFO', 'discharge_workflow_created', { workflowId });
      return jsonResponse(201, { workflow: wf }, origin);
    }

    // POST /workflow/{workflowId}/advance
    const advMatch = path.match(/^\/workflow\/([^/]+)\/advance$/);
    if (event.httpMethod === 'POST' && advMatch) {
      requireRole(auth, ['clinic', 'admin']);
      const workflowId = advMatch[1];
      const wf = await repo.getWorkflowCase(workflowId);
      if (!wf) {
        throw new HttpError(404, 'Workflow not found', 'NOT_FOUND');
      }
      if (!canAccessPatient(auth, wf.patientId)) {
        throw new HttpError(403, 'Access denied', 'FORBIDDEN');
      }

      const payload = JSON.parse(event.body ?? '{}') as {
        action?: 'APPROVE' | 'REJECT' | 'RESUBMIT';
        note?: string;
      };
      const action = payload.action ?? 'APPROVE';
      const stage = wf.stages[wf.currentStageIndex];
      if (!stage) {
        throw new HttpError(400, 'Workflow already finished', 'WORKFLOW_DONE');
      }

      if (stage.requiredRole !== 'system') {
        const isPharmacyAllowed =
          stage.stageId === 'PHARMACY_VERIFY' &&
          (auth.role === 'clinic' || auth.role === 'admin');
        if (!isPharmacyAllowed && stage.requiredRole !== auth.role) {
          throw new HttpError(
            403,
            `Stage "${stage.label}" requires role "${stage.requiredRole}"`,
            'STAGE_ROLE_MISMATCH'
          );
        }
      }

      const actorProfile = await repo.getUserProfile(auth.userId);
      const actorName = actorProfile?.fullName ?? auth.email ?? auth.role;
      const now = new Date().toISOString();
      const note = payload.note?.trim() || `${action} by ${actorName}`;

      if (action === 'REJECT') {
        wf.stages[wf.currentStageIndex] = {
          ...stage,
          status: 'REJECTED',
          actorName,
          notes: note,
          updatedAt: now,
        };
        wf.overallStatus = 'REJECTED';
        wf.history.push({
          timestamp: now,
          stageId: stage.stageId,
          status: 'REJECTED',
          actorRole: auth.role,
          actorName,
          note,
        });
        wf.updatedAt = now;
        await repo.saveWorkflowCase(wf);
      } else if (action === 'RESUBMIT') {
        wf.stages[wf.currentStageIndex] = {
          ...stage,
          status: 'PENDING',
          actorName,
          notes: note,
          updatedAt: now,
        };
        wf.overallStatus = 'PENDING';
        wf.history.push({
          timestamp: now,
          stageId: stage.stageId,
          status: 'PENDING',
          actorRole: auth.role,
          actorName,
          note,
        });
        wf.updatedAt = now;
        await repo.saveWorkflowCase(wf);
      } else {
        wf.stages[wf.currentStageIndex] = {
          ...stage,
          status: 'APPROVED',
          actorName,
          notes: note,
          updatedAt: now,
        };
        wf.history.push({
          timestamp: now,
          stageId: stage.stageId,
          status: 'APPROVED',
          actorRole: auth.role,
          actorName,
          note,
        });
        wf.overallStatus = 'APPROVED';
        wf.currentStageIndex = Math.min(
          wf.currentStageIndex + 1,
          wf.stages.length - 1
        );
        wf.updatedAt = now;
        await repo.saveWorkflowCase(wf);

        // Once stage 5 (DOCTOR_FINAL_APPROVAL) is approved, run stages 6-8 via Step Functions
        if (stage.stageId === 'DOCTOR_FINAL_APPROVAL') {
          const sfnArn = process.env.DISCHARGE_APPROVAL_SM_ARN;
          if (process.env.LOCAL_DEMO_MODE !== 'true' && sfnArn) {
            const sfn = new SFNClient({});
            const exec = await sfn.send(
              new StartExecutionCommand({
                stateMachineArn: sfnArn,
                input: JSON.stringify({ workflowId }),
              })
            );
            wf.stepFunctionsExecutionArn = exec.executionArn;
            await repo.saveWorkflowCase(wf);
          } else {
            const completed = await runAutomatedCompletionStages(workflowId);
            return jsonResponse(200, { workflow: completed }, origin);
          }
        }
      }

      await repo.addAuditLog({
        auditId: `aud-${crypto.randomUUID().slice(0, 8)}`,
        actorId: auth.userId,
        actorRole: auth.role,
        patientId: wf.patientId,
        action: `WORKFLOW_${action}`,
        resourceType: 'DischargeWorkflow',
        resourceId: workflowId,
        summary: `${stage.label}: ${action}`,
        createdAt: now,
      });

      safeLog('INFO', 'discharge_workflow_advanced', {
        workflowId,
        stageId: stage.stageId,
        action,
      });
      return jsonResponse(200, { workflow: wf }, origin);
    }

    throw new HttpError(404, 'Route not found', 'NOT_FOUND');
  } catch (err) {
    return handleApiError(err, origin, 'workflow');
  }
}

