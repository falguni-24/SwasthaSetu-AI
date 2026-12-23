import type { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { HttpError } from './auth';
import { safeLog } from './logger';
import { SAFETY_DISCLAIMER } from './types';

export function getAllowedOrigins(): string[] {
  const raw = process.env.ALLOWED_ORIGINS ?? 'http://localhost:5173';
  const origins = raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s !== '*');

  if (process.env.VERCEL === '1') {
    for (const host of [
      process.env.VERCEL_URL,
      process.env.VERCEL_BRANCH_URL,
      process.env.VERCEL_PROJECT_PRODUCTION_URL,
    ]) {
      if (host) origins.push(`https://${host}`);
    }
  }
  return origins;
}

export function resolveCorsOrigin(requestOrigin?: string): string {
  const allowed = getAllowedOrigins();
  if (requestOrigin) {
    const match = allowed.find(
      (origin) => origin.toLowerCase() === requestOrigin.toLowerCase()
    );
    if (match) return match;
  }
  return allowed[0] ?? 'http://localhost:5173';
}

export function getRequestOrigin(event: APIGatewayProxyEvent): string | undefined {
  return event.headers?.origin ?? event.headers?.Origin;
}

export function jsonResponse(
  statusCode: number,
  body: Record<string, unknown>,
  requestOrigin?: string
): APIGatewayProxyResult {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': resolveCorsOrigin(requestOrigin),
      'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Demo-User',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
      Vary: 'Origin',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    },
    body: JSON.stringify({
      ...body,
      disclaimer: body.disclaimer ?? SAFETY_DISCLAIMER.en,
    }),
  };
}

export function handleApiError(
  err: unknown,
  requestOrigin?: string,
  contextTag = 'api'
): APIGatewayProxyResult {
  if (err instanceof HttpError) {
    safeLog('WARN', `${contextTag}_client_error`, {
      statusCode: err.statusCode,
      code: err.code,
    });
    return jsonResponse(
      err.statusCode,
      { error: err.message, code: err.code },
      requestOrigin
    );
  }

  safeLog('ERROR', `${contextTag}_unexpected_error`, {
    errorName: err instanceof Error ? err.name : 'UnknownError',
  });
  return jsonResponse(
    500,
    { error: 'Internal server error', code: 'INTERNAL_ERROR' },
    requestOrigin
  );
}

