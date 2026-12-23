import type { APIGatewayProxyEvent } from 'aws-lambda';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { handler as healthHandler } from '../src/api/health';
import { handler as profileHandler } from '../src/api/profile';
import { MemoryDataRepository, setRepositoryForTesting } from '../src/shared/repository';

function makeEvent(
  method: string,
  headers: Record<string, string> = {},
  body: string | null = null
): APIGatewayProxyEvent {
  return {
    body,
    headers,
    multiValueHeaders: {},
    httpMethod: method,
    isBase64Encoded: false,
    path: '/me',
    pathParameters: null,
    queryStringParameters: null,
    multiValueQueryStringParameters: null,
    stageVariables: null,
    resource: '/me',
    requestContext: {
      accountId: 'local',
      apiId: 'local',
      authorizer: undefined,
      protocol: 'HTTP/1.1',
      httpMethod: method,
      identity: {} as APIGatewayProxyEvent['requestContext']['identity'],
      path: '/me',
      stage: 'local',
      requestId: '1',
      requestTimeEpoch: 0,
      resourceId: '1',
      resourcePath: '/me',
    },
  };
}

describe('Health & Profile API handlers', () => {
  beforeEach(() => {
    process.env.LOCAL_DEMO_MODE = 'true';
    process.env.ALLOWED_ORIGINS = 'https://main.demo.amplifyapp.com,http://localhost:5173';
    setRepositoryForTesting(new MemoryDataRepository(true));
  });

  afterEach(() => {
    delete process.env.LOCAL_DEMO_MODE;
    setRepositoryForTesting(null);
  });

  it('returns healthy status with permanent safety disclaimer and locked CORS', async () => {
    const res = await healthHandler(
      makeEvent('GET', { origin: 'https://main.demo.amplifyapp.com' })
    );
    expect(res.statusCode).toBe(200);
    expect(res.headers?.['Access-Control-Allow-Origin']).toBe(
      'https://main.demo.amplifyapp.com'
    );
    const parsed = JSON.parse(res.body);
    expect(parsed.status).toBe('ok');
    expect(parsed.disclaimer).toContain('Not medical advice');
  });

  it('blocks unauthorized origin from receiving wildcard CORS', async () => {
    const res = await healthHandler(makeEvent('GET', { origin: 'https://evil.example' }));
    expect(res.headers?.['Access-Control-Allow-Origin']).not.toBe('*');
    expect(res.headers?.['Access-Control-Allow-Origin']).not.toBe('https://evil.example');
  });

  it('fetches and updates patient profile language without allowing role escalation', async () => {
    const demoAuth = JSON.stringify({ userId: 'patient-ramesh', role: 'patient' });
    const getRes = await profileHandler(
      makeEvent('GET', { 'x-demo-user': demoAuth })
    );
    expect(getRes.statusCode).toBe(200);
    expect(JSON.parse(getRes.body).profile.preferredLanguage).toBe('mr');

    const putRes = await profileHandler(
      makeEvent(
        'PUT',
        { 'x-demo-user': demoAuth },
        JSON.stringify({ preferredLanguage: 'hi', role: 'clinic', fullName: 'Ramesh K.' })
      )
    );
    expect(putRes.statusCode).toBe(200);
    const updated = JSON.parse(putRes.body).profile;
    expect(updated.preferredLanguage).toBe('hi');
    expect(updated.role).toBe('patient'); // Escalation blocked
    expect(updated.fullName).toBe('Ramesh K.');
  });
});

