import { handleLocalHttpRequest } from '../backend/local-server/router';
import { safeLog } from '../backend/src/shared/logger';

function extractRouteAndQuery(requestUrl: string): {
  path: string;
  queryParams: Record<string, string>;
} {
  const url = new URL(requestUrl);
  const queryParams: Record<string, string> = {};
  url.searchParams.forEach((value, key) => {
    if (key !== '__path') {
      queryParams[key] = value;
    }
  });

  const rewrittenPath = url.searchParams.get('__path');
  if (rewrittenPath) {
    return {
      path: rewrittenPath.startsWith('/') ? rewrittenPath : `/${rewrittenPath}`,
      queryParams,
    };
  }

  const stripped = url.pathname.replace(/^\/api(?=\/|$)/, '') || '/';
  return { path: stripped, queryParams };
}

async function handleWebRequest(request: Request): Promise<Response> {
  try {
    const { path, queryParams } = extractRouteAndQuery(request.url);
    const headers: Record<string, string> = {};
    request.headers.forEach((value, key) => {
      headers[key] = value;
    });

    const rawBuffer =
      request.method === 'GET' || request.method === 'HEAD' || request.method === 'OPTIONS'
        ? Buffer.alloc(0)
        : Buffer.from(await request.arrayBuffer());

    const result = await handleLocalHttpRequest({
      method: request.method,
      path,
      queryParams,
      headers,
      rawBuffer,
      sourceIp: headers['x-forwarded-for']?.split(',')[0]?.trim() ?? '127.0.0.1',
    });

    return new Response(result.body, {
      status: result.statusCode,
      headers: result.headers,
    });
  } catch (err) {
    safeLog('ERROR', 'vercel_api_dispatch_failed', {
      errorName: err instanceof Error ? err.name : 'UnknownError',
    });
    return Response.json(
      { error: 'Internal server error', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}

export async function GET(request: Request): Promise<Response> {
  return handleWebRequest(request);
}

export async function POST(request: Request): Promise<Response> {
  return handleWebRequest(request);
}

export async function PUT(request: Request): Promise<Response> {
  return handleWebRequest(request);
}

export async function PATCH(request: Request): Promise<Response> {
  return handleWebRequest(request);
}

export async function DELETE(request: Request): Promise<Response> {
  return handleWebRequest(request);
}

export async function OPTIONS(request: Request): Promise<Response> {
  return handleWebRequest(request);
}

