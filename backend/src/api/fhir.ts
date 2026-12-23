import crypto from 'node:crypto';
import type { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import {
  buildFhirR4Bundle,
  syncBundleToHealthLake,
} from '../integrations/healthlake';
import { canAccessPatient, extractAuthContext, HttpError } from '../shared/auth';
import { getRequestOrigin, handleApiError, jsonResponse } from '../shared/http';
import { getRepository } from '../shared/repository';

export async function handler(
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> {
  const origin = getRequestOrigin(event);
  try {
    const auth = extractAuthContext(event);
    const repo = getRepository();
    const targetPatientId =
      event.queryStringParameters?.patientId ??
      (auth.role === 'caregiver'
        ? (await repo.getUserProfile(auth.userId))?.linkedPatientIds?.[0] ??
          auth.userId
        : auth.userId);

    const profile =
      auth.role === 'caregiver' ? await repo.getUserProfile(auth.userId) : null;
    if (!canAccessPatient(auth, targetPatientId, profile?.linkedPatientIds)) {
      throw new HttpError(403, 'Access denied', 'FORBIDDEN');
    }

    const patient = await repo.getUserProfile(targetPatientId);
    if (!patient) {
      throw new HttpError(404, 'Patient not found', 'NOT_FOUND');
    }
    const summaries = await repo.listSummariesForPatient(targetPatientId);
    const bundle = buildFhirR4Bundle(patient, summaries);

    if (event.httpMethod === 'GET' && event.path === '/fhir/bundle') {
      return jsonResponse(
        200,
        {
          bundle,
          healthLakeConfigured: Boolean(process.env.HEALTHLAKE_DATASTORE_ID),
        },
        origin
      );
    }

    if (event.httpMethod === 'POST' && event.path === '/fhir/sync') {
      const syncResult = await syncBundleToHealthLake(bundle);
      await repo.addAuditLog({
        auditId: `aud-${crypto.randomUUID().slice(0, 8)}`,
        actorId: auth.userId,
        actorRole: auth.role,
        patientId: targetPatientId,
        action: 'FHIR_SYNC',
        resourceType: 'FhirBundle',
        resourceId: bundle.id,
        summary: `Generated/synced FHIR R4 Bundle (${syncResult.syncedResources} resources via ${syncResult.mode}).`,
        createdAt: new Date().toISOString(),
      });
      return jsonResponse(200, { syncResult, bundle }, origin);
    }

    throw new HttpError(404, 'Route not found', 'NOT_FOUND');
  } catch (err) {
    return handleApiError(err, origin, 'fhir');
  }
}

