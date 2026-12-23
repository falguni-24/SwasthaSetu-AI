import type { APIGatewayProxyEvent } from 'aws-lambda';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { handler as analyticsHandler } from '../src/api/analytics';
import { handler as dosesHandler } from '../src/api/doses';
import { handler as fhirHandler } from '../src/api/fhir';
import { handler as monitoringHandler } from '../src/api/monitoring';
import { handler as patientCareHandler } from '../src/api/patientCare';
import { handler as summariesHandler, storeLocalUploadBuffer } from '../src/api/summaries';
import { handler as workflowHandler } from '../src/api/workflow';
import { MemoryDataRepository, setRepositoryForTesting } from '../src/shared/repository';

function ev(
  method: string,
  path: string,
  role: 'patient' | 'caregiver' | 'clinic' | 'admin',
  userId: string,
  body: unknown = null
): APIGatewayProxyEvent {
  return {
    body: body ? JSON.stringify(body) : null,
    headers: {
      'x-demo-user': JSON.stringify({ userId, role, clinicId: 'clinic-city-care' }),
    },
    multiValueHeaders: {},
    httpMethod: method,
    isBase64Encoded: false,
    path,
    pathParameters: null,
    queryStringParameters: null,
    multiValueQueryStringParameters: null,
    stageVariables: null,
    resource: path,
    requestContext: {
      accountId: 'local',
      apiId: 'local',
      authorizer: undefined,
      protocol: 'HTTP/1.1',
      httpMethod: method,
      identity: {} as APIGatewayProxyEvent['requestContext']['identity'],
      path,
      stage: 'local',
      requestId: '1',
      requestTimeEpoch: 0,
      resourceId: '1',
      resourcePath: path,
    },
  };
}

describe('Upgraded AWS Healthcare Features (Modules A–C)', () => {
  beforeEach(() => {
    process.env.LOCAL_DEMO_MODE = 'true';
    setRepositoryForTesting(new MemoryDataRepository(true));
  });

  afterEach(() => {
    delete process.env.LOCAL_DEMO_MODE;
    setRepositoryForTesting(null);
  });

  it('executes the 8-stage discharge workflow with role enforcement and rejection/resubmit', async () => {
    const createRes = await workflowHandler(
      ev('POST', '/workflow', 'clinic', 'clinic-dr-anjali', {
        patientId: 'patient-ramesh',
        department: 'Cardiology',
      })
    );
    expect(createRes.statusCode).toBe(201);
    const wfId = JSON.parse(createRes.body).workflow.workflowId as string;

    // Doctor cannot approve stage 2 (requires admin)
    const wrongRole = await workflowHandler(
      ev('POST', `/workflow/${wfId}/advance`, 'clinic', 'clinic-dr-anjali', {
        action: 'APPROVE',
      })
    );
    expect(wrongRole.statusCode).toBe(403);

    // Stage 2: Admin verifies
    expect(
      (
        await workflowHandler(
          ev('POST', `/workflow/${wfId}/advance`, 'admin', 'admin-vikram', {
            action: 'APPROVE',
          })
        )
      ).statusCode
    ).toBe(200);

    // Stage 3: Admin rejects billing then resubmits & approves
    const rej = await workflowHandler(
      ev('POST', `/workflow/${wfId}/advance`, 'admin', 'admin-vikram', {
        action: 'REJECT',
        note: 'Pending insurance pre-auth',
      })
    );
    expect(JSON.parse(rej.body).workflow.overallStatus).toBe('REJECTED');

    await workflowHandler(
      ev('POST', `/workflow/${wfId}/advance`, 'admin', 'admin-vikram', {
        action: 'RESUBMIT',
      })
    );
    await workflowHandler(
      ev('POST', `/workflow/${wfId}/advance`, 'admin', 'admin-vikram', {
        action: 'APPROVE',
      })
    );

    // Stage 4: Pharmacy verify (clinic)
    await workflowHandler(
      ev('POST', `/workflow/${wfId}/advance`, 'clinic', 'clinic-dr-anjali', {
        action: 'APPROVE',
      })
    );

    // Stage 5: Doctor final approval automatically completes stages 6, 7, 8
    const finalRes = await workflowHandler(
      ev('POST', `/workflow/${wfId}/advance`, 'clinic', 'clinic-dr-anjali', {
        action: 'APPROVE',
      })
    );
    const finalWf = JSON.parse(finalRes.body).workflow;
    expect(finalWf.overallStatus).toBe('COMPLETED');
    expect(finalWf.stages[7].status).toBe('COMPLETED');

    const notifs = JSON.parse(
      (await dosesHandler(ev('GET', '/notifications', 'patient', 'patient-ramesh'))).body
    ).notifications as Array<{ type: string }>;
    expect(notifs.some((n) => n.type === 'DISCHARGE_APPROVED')).toBe(true);
  });

  it('supports editing extracted summary details, consent gating, FHIR R4 bundle, analytics, and monitoring', async () => {
    const up = await summariesHandler(
      ev('POST', '/summaries/upload-url', 'patient', 'patient-ramesh', {
        fileName: 'cardiac.pdf',
        contentType: 'application/pdf',
      })
    );
    const { summaryId } = JSON.parse(up.body) as { summaryId: string };
    storeLocalUploadBuffer(summaryId, Buffer.from('demo'));
    await summariesHandler(
      ev('POST', `/summaries/${summaryId}/process`, 'patient', 'patient-ramesh')
    );

    const editRes = await summariesHandler(
      ev('PUT', `/summaries/${summaryId}/extracted`, 'clinic', 'clinic-dr-anjali', {
        extractedPatientDetails: { attendingDoctor: 'Dr. Anjali Deshmukh, MD' },
      })
    );
    expect(editRes.statusCode).toBe(200);
    expect(JSON.parse(editRes.body).summary.extractedPatientDetails.attendingDoctor).toBe(
      'Dr. Anjali Deshmukh, MD'
    );

    // Revoking caregiver consent blocks caregiver from listing patient summaries
    await patientCareHandler(
      ev('PUT', '/consent', 'patient', 'patient-ramesh', {
        sharePlanWithCaregiver: false,
      })
    );
    const cgSummaries = JSON.parse(
      (await summariesHandler(ev('GET', '/summaries', 'caregiver', 'caregiver-priya'))).body
    ).summaries;
    expect(cgSummaries).toHaveLength(0);

    // FHIR R4 bundle & compatibility sync
    const fhirRes = await fhirHandler(ev('POST', '/fhir/sync', 'patient', 'patient-ramesh'));
    expect(fhirRes.statusCode).toBe(200);
    const fhirBody = JSON.parse(fhirRes.body);
    expect(fhirBody.bundle.resourceType).toBe('Bundle');
    expect(fhirBody.syncResult.mode).toBe('fhir-r4-compatibility-layer');

    // Analytics rejects patient role (403) and serves anonymized metrics to admin
    expect(
      (await analyticsHandler(ev('GET', '/analytics', 'patient', 'patient-ramesh'))).statusCode
    ).toBe(403);
    const analyticsRes = await analyticsHandler(
      ev('GET', '/analytics', 'admin', 'admin-vikram')
    );
    expect(analyticsRes.statusCode).toBe(200);
    expect(JSON.parse(analyticsRes.body).anonymized).toBe(true);

    // Monitoring health endpoint with live telemetry & per-service metrics
    const healthRes = await monitoringHandler(
      ev('GET', '/system/health', 'admin', 'admin-vikram')
    );
    expect(healthRes.statusCode).toBe(200);
    const healthBody = JSON.parse(healthRes.body);
    expect(healthBody.systemStatus).toBe('HEALTHY');
    expect(healthBody.serviceDetails).toHaveLength(3);
    expect(healthBody.serviceDetails[0].metrics.processedCount).toBeGreaterThanOrEqual(1);
  });

  it('processes custom user-entered plain text discharge summaries for admin and patient roles', async () => {
    const up = await summariesHandler(
      ev('POST', '/summaries/upload-url', 'admin', 'admin-vikram', {
        fileName: 'suresh_patil_custom.txt',
        contentType: 'text/plain',
      })
    );
    expect(up.statusCode).toBe(201);
    const { summaryId } = JSON.parse(up.body) as { summaryId: string };
    storeLocalUploadBuffer(
      summaryId,
      Buffer.from(
        [
          'Patient Name: Suresh Patil',
          'Department: Pulmonology',
          'Doctor: Dr. Sneha Mehta',
          'Diagnosis: Seasonal Bronchitis',
          '1. Tab Montelukast 10 mg - Night before sleep',
          '2. Syp Levosalbutamol 5 ml - 1 tablet after breakfast (Morning)',
          'Diet: Warm water and ginger tea',
          'Follow-up: Pulmonology OPD on 2026-12-30 at 10:30 AM with Dr. Sneha Mehta.',
        ].join('\n'),
        'utf8'
      )
    );

    const proc = await summariesHandler(
      ev('POST', `/summaries/${summaryId}/process`, 'admin', 'admin-vikram')
    );
    expect(proc.statusCode).toBe(200);
    const summary = JSON.parse(proc.body).summary;
    expect(summary.extractedPatientDetails.patientDisplayName).toBe('Suresh Patil');
    expect(summary.extractedPatientDetails.attendingDoctor).toBe('Dr. Sneha Mehta');
    expect(summary.plans.en.medications).toHaveLength(2);
    expect(summary.plans.mr.followUpInstructions).toContain('डॉ. Sneha Mehta');
  });
});

