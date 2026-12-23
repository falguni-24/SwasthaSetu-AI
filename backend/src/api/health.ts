import type { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { getRequestOrigin, jsonResponse } from '../shared/http';

export async function handler(
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> {
  return jsonResponse(
    200,
    {
      status: 'ok',
      service: 'swasthasetu-ai',
      region: process.env.AWS_REGION ?? 'us-east-1',
      timestamp: new Date().toISOString(),
    },
    getRequestOrigin(event)
  );
}

