import http from 'node:http';
import type { APIGatewayProxyEvent } from 'aws-lambda';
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

process.env.LOCAL_DEMO_MODE = 'true';
process.env.ALLOWED_ORIGINS =
  process.env.ALLOWED_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173';

if (process.env.SKIP_DEMO_SEED !== 'true') {
  void seedHospitalDemoContext(getRepository());
}

const PORT = Number(process.env.PORT ?? 3001);

function toApiGatewayEvent(
  req: http.IncomingMessage,
  body: string
): APIGatewayProxyEvent {
  const parsedUrl = new URL(req.url ?? '/', `http://127.0.0.1:${PORT}`);
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(req.headers)) {
    if (typeof v === 'string') headers[k] = v;
    else if (Array.isArray(v)) headers[k] = v.join(',');
  }

  const queryParams: Record<string, string> = {};
  parsedUrl.searchParams.forEach((val, key) => {
    queryParams[key] = val;
  });

  return {
    body: body.length > 0 ? body : null,
    headers,
    multiValueHeaders: {},
    httpMethod: req.method ?? 'GET',
    isBase64Encoded: false,
    path: parsedUrl.pathname,
    pathParameters: null,
    queryStringParameters:
      Object.keys(queryParams).length > 0 ? queryParams : null,
    multiValueQueryStringParameters: null,
    stageVariables: null,
    resource: parsedUrl.pathname,
    requestContext: {
      accountId: 'local-demo',
      apiId: 'local-api',
      authorizer: undefined,
      protocol: 'HTTP/1.1',
      httpMethod: req.method ?? 'GET',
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
        sourceIp: '127.0.0.1',
        user: null,
        userAgent: req.headers['user-agent'] ?? 'local',
        userArn: null,
      },
      path: parsedUrl.pathname,
      stage: 'local',
      requestId: `req-${Date.now()}`,
      requestTimeEpoch: Date.now(),
      resourceId: 'local',
      resourcePath: parsedUrl.pathname,
    },
  };
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': resolveCorsOrigin(origin),
      'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Demo-User',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
      Vary: 'Origin',
    });
    res.end();
    return;
  }

  const requestStartedAt = Date.now();
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const rawBuffer = Buffer.concat(chunks);
  const body = rawBuffer.toString('utf8');
  const event = toApiGatewayEvent(req, body);
  const path = event.path;

  let result;
  if (path.startsWith('/local-upload/') && event.httpMethod === 'PUT') {
    const summaryId = path.slice('/local-upload/'.length);
    storeLocalUploadBuffer(summaryId, rawBuffer);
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
  res.writeHead(result.statusCode, responseHeaders);
  res.end(result.body);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[SwasthaSetu AI local API] Listening on http://127.0.0.1:${PORT}`);
});

