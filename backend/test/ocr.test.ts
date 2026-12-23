import type { APIGatewayProxyEvent } from 'aws-lambda';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { handler as summariesHandler, storeLocalUploadBuffer } from '../src/api/summaries';
import { MemoryDataRepository, setRepositoryForTesting } from '../src/shared/repository';
import { evaluateTextractBlocks } from '../src/workflow/ocrTextract';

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

describe('Upload & Textract OCR Pipeline (Milestone 2)', () => {
  beforeEach(() => {
    process.env.LOCAL_DEMO_MODE = 'true';
    setRepositoryForTesting(new MemoryDataRepository(true));
  });

  afterEach(() => {
    delete process.env.LOCAL_DEMO_MODE;
    setRepositoryForTesting(null);
  });

  it('passes high-confidence Textract blocks without flagging human review', () => {
    const result = evaluateTextractBlocks([
      { BlockType: 'LINE', Text: 'Tab Aspirin 75 mg OD', Confidence: 96.5 },
      { BlockType: 'LINE', Text: 'Follow-up after 7 days', Confidence: 92.1 },
    ]);
    expect(result.needsHumanReview).toBe(false);
    expect(result.lowConfidenceFlags).toHaveLength(0);
    expect(result.ocrConfidenceAvg).toBeGreaterThan(90);
  });

  it('flags low-confidence (<85%) OCR lines for human review', () => {
    const result = evaluateTextractBlocks([
      { BlockType: 'LINE', Text: 'Tab Atorvastatin 40 mg', Confidence: 95.0 },
      { BlockType: 'LINE', Text: 'Tab Metf0rmin 500 mg (smudged)', Confidence: 67.2 },
    ]);
    expect(result.needsHumanReview).toBe(true);
    expect(result.lowConfidenceFlags).toHaveLength(1);
    expect(result.lowConfidenceFlags[0]?.lineNumber).toBe(2);
    expect(result.lowConfidenceFlags[0]?.confidence).toBe(67.2);
  });

  it('executes presigned upload -> OCR processing and enforces patient RBAC', async () => {
    const uploadRes = await summariesHandler(
      makeEvent('POST', '/summaries/upload-url', 'patient', 'patient-ramesh', {
        fileName: 'blurry_discharge_scan.png',
        contentType: 'image/png',
      })
    );
    expect(uploadRes.statusCode).toBe(201);
    const { summaryId } = JSON.parse(uploadRes.body) as { summaryId: string };

    storeLocalUploadBuffer(summaryId, Buffer.from('mock-image-bytes'));

    const processRes = await summariesHandler(
      makeEvent('POST', `/summaries/${summaryId}/process`, 'patient', 'patient-ramesh')
    );
    expect(processRes.statusCode).toBe(200);
    const processed = JSON.parse(processRes.body).summary;
    expect(processed.status).toBe('NEEDS_REVIEW');
    expect(processed.needsHumanReview).toBe(true);
    expect(processed.lowConfidenceFlags.length).toBeGreaterThan(0);

    // Caregiver linked to patient-ramesh can read summary; unrelated patient cannot
    const caregiverGet = await summariesHandler(
      makeEvent('GET', `/summaries/${summaryId}`, 'caregiver', 'caregiver-priya')
    );
    expect(caregiverGet.statusCode).toBe(200);

    const otherPatientGet = await summariesHandler(
      makeEvent('GET', `/summaries/${summaryId}`, 'patient', 'patient-stranger')
    );
    expect(otherPatientGet.statusCode).toBe(403);
  });
});

