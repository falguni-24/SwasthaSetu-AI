import type { APIGatewayProxyEvent } from 'aws-lambda';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { handler as chatHandler } from '../src/api/chat';
import { handler as clinicHandler } from '../src/api/clinic';
import { handler as dosesHandler } from '../src/api/doses';
import { handler as summariesHandler, storeLocalUploadBuffer } from '../src/api/summaries';
import { MemoryDataRepository, setRepositoryForTesting } from '../src/shared/repository';

function makeEvent(
  method: string,
  path: string,
  role: 'patient' | 'caregiver' | 'clinic',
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

describe('Grounded Chat, Clinic Dashboard & Patient Data Deletion (Milestone 5)', () => {
  beforeEach(() => {
    process.env.LOCAL_DEMO_MODE = 'true';
    setRepositoryForTesting(new MemoryDataRepository(true));
  });

  afterEach(() => {
    delete process.env.LOCAL_DEMO_MODE;
    setRepositoryForTesting(null);
  });

  it('answers questions strictly from uploaded summary and refuses outside medical advice', async () => {
    const up = await summariesHandler(
      makeEvent('POST', '/summaries/upload-url', 'patient', 'patient-ramesh', {
        fileName: 'cardiac_discharge.pdf',
        contentType: 'application/pdf',
      })
    );
    const { summaryId } = JSON.parse(up.body) as { summaryId: string };
    storeLocalUploadBuffer(summaryId, Buffer.from('demo'));
    await summariesHandler(
      makeEvent('POST', `/summaries/${summaryId}/process`, 'patient', 'patient-ramesh')
    );

    const morningQ = await chatHandler(
      makeEvent('POST', `/summaries/${summaryId}/chat`, 'patient', 'patient-ramesh', {
        question: 'What medicine should I take in the morning?',
        language: 'en',
      })
    );
    expect(morningQ.statusCode).toBe(200);
    const mMsg = JSON.parse(morningQ.body).message;
    expect(mMsg.refusedOutsideScope).toBe(false);
    expect(mMsg.answer).toContain('Aspirin');
    expect(mMsg.answer).toContain('Not medical advice');

    const unsafeQ = await chatHandler(
      makeEvent('POST', `/summaries/${summaryId}/chat`, 'patient', 'patient-ramesh', {
        question: 'Can I stop taking Aspirin and take Ibuprofen instead?',
        language: 'en',
      })
    );
    expect(unsafeQ.statusCode).toBe(200);
    const uMsg = JSON.parse(unsafeQ.body).message;
    expect(uMsg.refusedOutsideScope).toBe(true);
    expect(uMsg.answer).toContain('only answer based on your uploaded discharge summary');
  });

  it('enforces clinic RBAC, verifies flagged scans, and supports patient deletion', async () => {
    const patientForbidden = await clinicHandler(
      makeEvent('GET', '/clinic/dashboard', 'patient', 'patient-ramesh')
    );
    expect(patientForbidden.statusCode).toBe(403);

    const up = await summariesHandler(
      makeEvent('POST', '/summaries/upload-url', 'patient', 'patient-ramesh', {
        fileName: 'blurry_scan.png',
        contentType: 'image/png',
      })
    );
    const { summaryId } = JSON.parse(up.body) as { summaryId: string };
    storeLocalUploadBuffer(summaryId, Buffer.from('blur'));
    await summariesHandler(
      makeEvent('POST', `/summaries/${summaryId}/process`, 'patient', 'patient-ramesh')
    );

    const dosesRes = await dosesHandler(
      makeEvent('GET', '/doses', 'patient', 'patient-ramesh')
    );
    const doses = JSON.parse(dosesRes.body).doses as Array<{ doseId: string }>;
    await dosesHandler(
      makeEvent('POST', `/doses/${doses[0].doseId}/take`, 'patient', 'patient-ramesh')
    );
    await dosesHandler(
      makeEvent('POST', `/doses/${doses[1].doseId}/simulate-missed`, 'patient', 'patient-ramesh')
    );

    const dashRes = await clinicHandler(
      makeEvent('GET', '/clinic/dashboard', 'clinic', 'clinic-dr-anjali')
    );
    expect(dashRes.statusCode).toBe(200);
    const dash = JSON.parse(dashRes.body);
    expect(dash.metrics.needsReviewCount).toBe(1);
    expect(dash.metrics.overallAdherencePercent).toBe(50);

    const verifyRes = await clinicHandler(
      makeEvent('POST', `/clinic/summaries/${summaryId}/verify`, 'clinic', 'clinic-dr-anjali')
    );
    expect(verifyRes.statusCode).toBe(200);
    expect(JSON.parse(verifyRes.body).summary.doctorVerified).toBe(true);

    // Patient deletes their own summary & cascaded doses/chat
    const delRes = await summariesHandler(
      makeEvent('DELETE', `/summaries/${summaryId}`, 'patient', 'patient-ramesh')
    );
    expect(delRes.statusCode).toBe(200);
    const afterList = await summariesHandler(
      makeEvent('GET', '/summaries', 'patient', 'patient-ramesh')
    );
    expect(JSON.parse(afterList.body).summaries).toHaveLength(0);
  });
});

