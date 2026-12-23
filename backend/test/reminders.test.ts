import type { APIGatewayProxyEvent } from 'aws-lambda';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handler as dosesHandler } from '../src/api/doses';
import { handler as summariesHandler, storeLocalUploadBuffer } from '../src/api/summaries';
import { dispatchSmsAndEmail, handler as reminderHandler } from '../src/scheduler/reminderDispatcher';
import { MemoryDataRepository, setRepositoryForTesting } from '../src/shared/repository';

function makeEvent(
  method: string,
  path: string,
  role: 'patient' | 'caregiver' | 'clinic',
  userId: string
): APIGatewayProxyEvent {
  return {
    body: null,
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

describe('Medication Reminders & Caregiver Alerts (Milestone 4)', () => {
  beforeEach(() => {
    process.env.LOCAL_DEMO_MODE = 'true';
    process.env.SES_FROM_EMAIL = 'noreply@dischargesathi.demo';
    setRepositoryForTesting(new MemoryDataRepository(true));
  });

  afterEach(() => {
    delete process.env.LOCAL_DEMO_MODE;
    setRepositoryForTesting(null);
  });

  it('creates dose logs on summary processing, marks taken, and alerts caregiver on missed dose', async () => {
    const up = await summariesHandler({
      ...makeEvent('POST', '/summaries/upload-url', 'patient', 'patient-ramesh'),
      body: JSON.stringify({ fileName: 'cardiac_discharge.pdf', contentType: 'application/pdf' }),
    });
    const { summaryId } = JSON.parse(up.body) as { summaryId: string };
    storeLocalUploadBuffer(summaryId, Buffer.from('demo'));

    await summariesHandler(
      makeEvent('POST', `/summaries/${summaryId}/process`, 'patient', 'patient-ramesh')
    );

    const listRes = await dosesHandler(
      makeEvent('GET', '/doses', 'patient', 'patient-ramesh')
    );
    const { doses } = JSON.parse(listRes.body) as { doses: Array<{ doseId: string; status: string }> };
    expect(doses.length).toBeGreaterThanOrEqual(3);

    const takeRes = await dosesHandler(
      makeEvent('POST', `/doses/${doses[0].doseId}/take`, 'patient', 'patient-ramesh')
    );
    expect(takeRes.statusCode).toBe(200);
    expect(JSON.parse(takeRes.body).dose.status).toBe('TAKEN');

    const missedRes = await dosesHandler(
      makeEvent('POST', `/doses/${doses[1].doseId}/simulate-missed`, 'patient', 'patient-ramesh')
    );
    expect(missedRes.statusCode).toBe(200);
    expect(JSON.parse(missedRes.body).dose.status).toBe('MISSED');
    expect(JSON.parse(missedRes.body).dose.caregiverAlerted).toBe(true);

    // Caregiver sees the missed-dose alert in notifications feed
    const notifRes = await dosesHandler(
      makeEvent('GET', '/notifications', 'caregiver', 'caregiver-priya')
    );
    const notifs = JSON.parse(notifRes.body).notifications as Array<{ type: string }>;
    expect(notifs.some((n) => n.type === 'MISSED_DOSE_ALERT')).toBe(true);
  });

  it('dispatches SNS SMS and SES Email on reminder and missed-dose events', async () => {
    const snsSend = vi.fn(async () => ({}));
    const sesSend = vi.fn(async () => ({}));

    const out = await dispatchSmsAndEmail(
      {
        phoneNumber: '+919800000002',
        email: 'priya@demo.local',
        subject: 'Missed Dose Alert',
        message: 'Patient missed morning Aspirin 75 mg',
      },
      { send: snsSend } as never,
      { send: sesSend } as never
    );

    expect(out.smsSent).toBe(true);
    expect(out.emailSent).toBe(true);
    expect(snsSend).toHaveBeenCalledTimes(1);
    expect(sesSend).toHaveBeenCalledTimes(1);

    // Ensure handler gracefully skips unknown patients without crashing
    const skip = await reminderHandler({
      type: 'DOSE_REMINDER',
      patientId: 'missing-id',
      summaryId: 'sum-1',
    });
    expect(skip).toEqual({ skipped: true });
  });
});

