import type { APIGatewayProxyEvent } from 'aws-lambda';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  handler as localAuthHandler,
  resetLocalAuthForTesting,
} from '../src/api/localAuth';
import { MemoryDataRepository, setRepositoryForTesting } from '../src/shared/repository';

function makeAuthEvent(
  path: string,
  body: Record<string, unknown>,
  method = 'POST'
): APIGatewayProxyEvent {
  return {
    body: JSON.stringify(body),
    headers: { origin: 'http://127.0.0.1:5173' },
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

describe('Local email & password authentication handler', () => {
  beforeEach(() => {
    process.env.LOCAL_DEMO_MODE = 'true';
    process.env.ALLOWED_ORIGINS = 'http://127.0.0.1:5173,http://localhost:5173';
    setRepositoryForTesting(new MemoryDataRepository(true));
    resetLocalAuthForTesting();
  });

  afterEach(() => {
    delete process.env.LOCAL_DEMO_MODE;
    resetLocalAuthForTesting();
    setRepositoryForTesting(null);
  });

  it('registers a new user, blocks duplicate email, and logs in with hashed password', async () => {
    const regRes = await localAuthHandler(
      makeAuthEvent('/auth/register', {
        email: 'falgunijamadar64@gmail.com',
        password: 'MySecretPassword1!',
        fullName: 'Falguni Jamadar',
        role: 'patient',
        preferredLanguage: 'mr',
      })
    );
    expect(regRes.statusCode).toBe(201);
    const regJson = JSON.parse(regRes.body);
    expect(regJson.profile.email).toBe('falgunijamadar64@gmail.com');
    expect(regJson.profile.fullName).toBe('Falguni Jamadar');
    expect(regJson.persona.role).toBe('patient');

    const dupRes = await localAuthHandler(
      makeAuthEvent('/auth/register', {
        email: 'falgunijamadar64@gmail.com',
        password: 'MySecretPassword1!',
        fullName: 'Falguni Jamadar',
      })
    );
    expect(dupRes.statusCode).toBe(409);

    const wrongPwd = await localAuthHandler(
      makeAuthEvent('/auth/login', {
        email: 'falgunijamadar64@gmail.com',
        password: 'WrongPassword123',
      })
    );
    expect(wrongPwd.statusCode).toBe(401);

    const loginRes = await localAuthHandler(
      makeAuthEvent('/auth/login', {
        email: 'falgunijamadar64@gmail.com',
        password: 'MySecretPassword1!',
      })
    );
    expect(loginRes.statusCode).toBe(200);
    expect(JSON.parse(loginRes.body).persona.userId).toBe(regJson.profile.userId);
  });

  it('returns ACCOUNT_NOT_FOUND for unregistered email and completes forgot/reset password flow', async () => {
    const missingRes = await localAuthHandler(
      makeAuthEvent('/auth/login', {
        email: 'unregistered@example.com',
        password: 'SomePassword1',
      })
    );
    expect(missingRes.statusCode).toBe(404);
    expect(JSON.parse(missingRes.body).code).toBe('ACCOUNT_NOT_FOUND');

    await localAuthHandler(
      makeAuthEvent('/auth/register', {
        email: 'reset.user@example.com',
        password: 'OldPassword123',
        fullName: 'Reset User',
      })
    );

    const forgotRes = await localAuthHandler(
      makeAuthEvent('/auth/forgot-password', { email: 'reset.user@example.com' })
    );
    expect(forgotRes.statusCode).toBe(200);
    const { demoResetCode } = JSON.parse(forgotRes.body) as {
      demoResetCode: string;
    };
    expect(demoResetCode).toMatch(/^\d{6}$/);

    const resetRes = await localAuthHandler(
      makeAuthEvent('/auth/reset-password', {
        email: 'reset.user@example.com',
        code: demoResetCode,
        newPassword: 'NewPassword456',
      })
    );
    expect(resetRes.statusCode).toBe(200);

    const oldLogin = await localAuthHandler(
      makeAuthEvent('/auth/login', {
        email: 'reset.user@example.com',
        password: 'OldPassword123',
      })
    );
    expect(oldLogin.statusCode).toBe(401);

    const newLogin = await localAuthHandler(
      makeAuthEvent('/auth/login', {
        email: 'reset.user@example.com',
        password: 'NewPassword456',
      })
    );
    expect(newLogin.statusCode).toBe(200);
  });

  it('blocks local auth when LOCAL_DEMO_MODE is not enabled', async () => {
    delete process.env.LOCAL_DEMO_MODE;
    const res = await localAuthHandler(
      makeAuthEvent('/auth/login', {
        email: 'ramesh.kulkarni@demo.local',
        password: 'Demo@1234',
      })
    );
    expect(res.statusCode).toBe(403);
  });
});

