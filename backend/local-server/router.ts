import type { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { handler as analyticsHandler } from '../src/api/analytics';
import { handler as chatHandler } from '../src/api/chat';
import { handler as clinicHandler } from '../src/api/clinic';
import { handler as dosesHandler } from '../src/api/doses';
import { handler as fhirHandler } from '../src/api/fhir';
import { handler as healthHandler } from '../src/api/health';
import { handler as localAuthHandler } from '../src/api/localAuth';
import { handler as monitoringHandler } from '../src/api/monitoring';
import { handler as patientCareHandler } from '../src/api/patientCare';
import { handler as profileHandler } from '../src/api/profile';
import {
  handler as summariesHandler,
  storeLocalUploadBuffer,
} from '../src/api/summaries';
import { handler as workflowHandler } from '../src/api/workflow';
import { resolveCorsOrigin } from '../src/shared/http';
import { getRepository } from '../src/shared/repository';
import { recordApiTelemetry } from '../src/shared/runtimeMetrics';
import { seedHospitalDemoContext } from './seedDemo';

export interface LocalHttpRequestInput {
  method: string;
  path: string;
  queryParams: Record<string, string>;
  headers: Record<string, string>;
  rawBuffer: Buffer;
  sourceIp?: string;
}

export interface LocalHttpResponseOutput {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

let seedPromise: Promise<void> | null = null;

/**
 * Ensures demo mode env defaults and initial hospital context are seeded once per runtime instance.
 */
export async function ensureLocalDemoReady(): Promise<void> {
  process.env.LOCAL_DEMO_MODE = process.env.LOCAL_DEMO_MODE ?? 'true';
  process.env.ALLOWED_ORIGINS =
    process.env.ALLOWED_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173';

  if (process.env.SKIP_DEMO_SEED === 'true') {
    return;
  }
  if (!seedPromise) {
    seedPromise = seedHospitalDemoContext(getRepository());
  }
  await seedPromise;
}

function buildApiGatewayEvent(
  req: LocalHttpRequestInput
): APIGatewayProxyEvent {
  const body = req.rawBuffer.toString('utf8');
  return {
    body: body.length > 0 ? body : null,
    headers: req.headers,
    multiValueHeaders: {},
    httpMethod: req.method,
    isBase64Encoded: false,
    path: req.path,
    pathParameters: null,
    queryStringParameters:
      Object.keys(req.queryParams).length > 0 ? req.queryParams : null,
    multiValueQueryStringParameters: null,
    stageVariables: null,
    resource: req.path,
    requestContext: {
      accountId: 'local-demo',
      apiId: 'local-api',
      authorizer: undefined,
      protocol: 'HTTP/1.1',
      httpMethod: req.method,
      identity: {
        accessKey: null,
        accountId: null,
        apiKey: null,
        apiKeyId: null,
        caller: null,
        clientCert: null,
        cognitoAuthenticationProvider: null,
        cognitoAuthenticationType: null,
        cognitoIdentityId: null,
        cognitoIdentityPoolId: null,
        principalOrgId: null,
        sourceIp: req.sourceIp ?? '127.0.0.1',
        user: null,
        userAgent: req.headers['user-agent'] ?? 'local',
        userArn: null,
      },
      path: req.path,
      stage: process.env.VERCEL === '1' ? 'vercel' : 'local',
      requestId: `req-${Date.now()}`,
      requestTimeEpoch: Date.now(),
      resourceId: 'local',
      resourcePath: req.path,
    },
  };
}

/**
 * Shared local / Vercel HTTP dispatcher invoking the exact AWS Lambda handlers.
 */
export async function handleLocalHttpRequest(
  input: LocalHttpRequestInput
): Promise<LocalHttpResponseOutput> {
  await ensureLocalDemoReady();
  const origin = input.headers.origin ?? input.headers.Origin;

  if (input.method === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: {
        'Access-Control-Allow-Origin': resolveCorsOrigin(origin),
        'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Demo-User',
        'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
        Vary: 'Origin',
      },
      body: '',
    };
  }

  const requestStartedAt = Date.now();
  const event = buildApiGatewayEvent(input);
  const path = event.path;

  let result: APIGatewayProxyResult;
  if (path.startsWith('/local-upload/') && event.httpMethod === 'PUT') {
    const summaryId = path.slice('/local-upload/'.length);
    storeLocalUploadBuffer(summaryId, input.rawBuffer);
    result = {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': resolveCorsOrigin(origin),
      },
      body: JSON.stringify({ uploaded: true, summaryId }),
    };
  } else if (path === '/health' && event.httpMethod === 'GET') {
    result = await healthHandler(event);
  } else if (path.startsWith('/auth/')) {
    result = await localAuthHandler(event);
  } else if (path === '/me' || path === '/me/data') {
    result = await profileHandler(event);
  } else if (/^\/summaries\/[^/]+\/chat$/.test(path)) {
    result = await chatHandler(event);
  } else if (path.startsWith('/summaries')) {
    result = await summariesHandler(event);
  } else if (
    path.startsWith('/doses') ||
    path.startsWith('/notifications') ||
    path.startsWith('/appointments')
  ) {
    result = await dosesHandler(event);
  } else if (path.startsWith('/clinic/')) {
    result = await clinicHandler(event);
  } else if (path.startsWith('/workflow')) {
    result = await workflowHandler(event);
  } else if (
    path === '/consent' ||
    path === '/audit-logs' ||
    path === '/recovery-updates' ||
    path.startsWith('/consultations') ||
    path === '/feedback' ||
    path === '/events'
  ) {
    result = await patientCareHandler(event);
  } else if (path === '/analytics') {
    result = await analyticsHandler(event);
  } else if (path === '/system/health') {
    result = await monitoringHandler(event);
  } else if (path.startsWith('/fhir/')) {
    result = await fhirHandler(event);
  } else {
    result = {
      statusCode: 404,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': resolveCorsOrigin(origin),
      },
      body: JSON.stringify({ error: 'Not found', path }),
    };
  }

  const responseHeaders: Record<string, string> = {};
  if (result.headers) {
    for (const [k, v] of Object.entries(result.headers)) {
      if (v !== undefined) responseHeaders[k] = String(v);
    }
  }
  recordApiTelemetry(Date.now() - requestStartedAt, result.statusCode);
  return {
    statusCode: result.statusCode,
    headers: responseHeaders,
    body: result.body,
  };
}

