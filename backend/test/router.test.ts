import { afterEach, describe, expect, it } from 'vitest';
import { handleLocalHttpRequest } from '../local-server/router';
import { setRepositoryForTesting } from '../src/shared/repository';

describe('Vercel & local HTTP router adapter', () => {
  const originalVercel = process.env.VERCEL;
  const originalVercelUrl = process.env.VERCEL_URL;
  const originalAllowed = process.env.ALLOWED_ORIGINS;

  afterEach(() => {
    setRepositoryForTesting(null);
    if (originalVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = originalVercel;
    if (originalVercelUrl === undefined) delete process.env.VERCEL_URL;
    else process.env.VERCEL_URL = originalVercelUrl;
    if (originalAllowed === undefined) delete process.env.ALLOWED_ORIGINS;
    else process.env.ALLOWED_ORIGINS = originalAllowed;
  });

  it('routes /health and /summaries/upload-url with relative Vercel upload path and CORS', async () => {
    process.env.VERCEL = '1';
    process.env.VERCEL_URL = 'swasthasetu-ai.vercel.app';
    process.env.ALLOWED_ORIGINS = 'http://localhost:5173';

    const healthRes = await handleLocalHttpRequest({
      method: 'GET',
      path: '/health',
      queryParams: {},
      headers: { origin: 'https://swasthasetu-ai.vercel.app' },
      rawBuffer: Buffer.alloc(0),
    });
    expect(healthRes.statusCode).toBe(200);
    expect(healthRes.headers['Access-Control-Allow-Origin']).toBe(
      'https://swasthasetu-ai.vercel.app'
    );

    const demoHeader = JSON.stringify({
      userId: 'patient-ramesh',
      email: 'ramesh.kulkarni@demo.local',
      role: 'patient',
      clinicId: 'clinic-city-care',
    });

    const uploadUrlRes = await handleLocalHttpRequest({
      method: 'POST',
      path: '/summaries/upload-url',
      queryParams: {},
      headers: {
        'content-type': 'application/json',
        'x-demo-user': demoHeader,
      },
      rawBuffer: Buffer.from(
        JSON.stringify({
          fileName: 'custom-note.txt',
          contentType: 'text/plain',
          department: 'Cardiology',
        })
      ),
    });
    expect(uploadUrlRes.statusCode).toBe(201);
    const uploadData = JSON.parse(uploadUrlRes.body) as {
      summaryId: string;
      uploadUrl: string;
    };
    expect(uploadData.uploadUrl).toBe(`/api/local-upload/${uploadData.summaryId}`);

    const putRes = await handleLocalHttpRequest({
      method: 'PUT',
      path: `/local-upload/${uploadData.summaryId}`,
      queryParams: {},
      headers: { 'content-type': 'text/plain' },
      rawBuffer: Buffer.from(
        'Patient Name: Test User\nDiagnosis: Stable\n1. Tab Aspirin 75 mg - Morning'
      ),
    });
    expect(putRes.statusCode).toBe(200);

    const processRes = await handleLocalHttpRequest({
      method: 'POST',
      path: `/summaries/${uploadData.summaryId}/process`,
      queryParams: {},
      headers: { 'x-demo-user': demoHeader },
      rawBuffer: Buffer.alloc(0),
    });
    expect(processRes.statusCode).toBe(200);
    const processed = JSON.parse(processRes.body) as {
      summary: { status: string; plans?: { en?: { diagnosisSummary?: string } } };
    };
    expect(processed.summary.status).toBe('READY');
    expect(processed.summary.plans?.en?.diagnosisSummary).toContain('Stable');
  });
});
