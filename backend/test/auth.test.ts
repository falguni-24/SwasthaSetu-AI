import type { APIGatewayProxyEvent } from 'aws-lambda';
import { afterEach, describe, expect, it } from 'vitest';
import { extractAuthContext, HttpError, requireRole } from '../src/shared/auth';

function mockEvent(overrides: Partial<APIGatewayProxyEvent> = {}): APIGatewayProxyEvent {
  return {
    body: null,
    headers: {},
    multiValueHeaders: {},
    httpMethod: 'GET',
    isBase64Encoded: false,
    path: '/me',
    pathParameters: null,
    queryStringParameters: null,
    multiValueQueryStringParameters: null,
    stageVariables: null,
    resource: '/me',
    requestContext: {
      accountId: '123',
      apiId: 'api',
      authorizer: undefined,
      protocol: 'HTTP/1.1',
      httpMethod: 'GET',
      identity: {} as APIGatewayProxyEvent['requestContext']['identity'],
      path: '/me',
      stage: 'prod',
      requestId: 'req-1',
      requestTimeEpoch: 0,
      resourceId: 'res',
      resourcePath: '/me',
    },
    ...overrides,
  };
}

describe('Auth & Cognito RBAC', () => {
  afterEach(() => {
    delete process.env.LOCAL_DEMO_MODE;
  });

  it('extracts Cognito claims and prioritizes clinic/caregiver/patient roles', () => {
    const ev = mockEvent({
      requestContext: {
        ...mockEvent().requestContext,
        authorizer: {
          claims: {
            sub: 'user-101',
            email: 'dr.anjali@clinic.org',
            'cognito:groups': 'clinic,patient',
            'custom:clinic_id': 'clinic-pune-1',
          },
        },
      },
    });
    const ctx = extractAuthContext(ev);
    expect(ctx.userId).toBe('user-101');
    expect(ctx.role).toBe('clinic');
    expect(ctx.clinicId).toBe('clinic-pune-1');
    expect(() => requireRole(ctx, ['clinic'])).not.toThrow();
  });

  it('rejects x-demo-user when LOCAL_DEMO_MODE is not enabled', () => {
    const ev = mockEvent({
      headers: {
        'x-demo-user': JSON.stringify({ userId: 'u1', role: 'clinic' }),
      },
    });
    expect(() => extractAuthContext(ev)).toThrow(HttpError);
  });

  it('forbids patient role from clinic-only routes', () => {
    process.env.LOCAL_DEMO_MODE = 'true';
    const ev = mockEvent({
      headers: {
        'x-demo-user': JSON.stringify({ userId: 'patient-1', role: 'patient' }),
      },
    });
    const ctx = extractAuthContext(ev);
    expect(() => requireRole(ctx, ['clinic'])).toThrow(/Insufficient role/);
  });
});

