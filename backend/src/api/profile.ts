import { DeleteObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { extractAuthContext, HttpError, requireRole } from '../shared/auth';
import { getRequestOrigin, handleApiError, jsonResponse } from '../shared/http';
import { safeLog } from '../shared/logger';
import { getRepository } from '../shared/repository';
import type { LanguageCode, UserProfile } from '../shared/types';

const VALID_LANGUAGES: readonly LanguageCode[] = ['en', 'hi', 'mr'];

export async function handler(
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> {
  const origin = getRequestOrigin(event);
  try {
    const auth = extractAuthContext(event);
    const repo = getRepository();

    if (event.httpMethod === 'GET') {
      let profile = await repo.getUserProfile(auth.userId);
      if (!profile) {
        profile = await repo.upsertUserProfile({
          userId: auth.userId,
          email: auth.email,
          fullName: auth.email.split('@')[0] || 'SwasthaSetu AI User',
          role: auth.role,
          preferredLanguage: 'en',
          clinicId: auth.clinicId ?? 'clinic-city-care',
          linkedPatientIds: auth.role === 'caregiver' ? [] : undefined,
          updatedAt: new Date().toISOString(),
        });
      }
      safeLog('INFO', 'profile_fetched', { userId: auth.userId, role: auth.role });
      return jsonResponse(200, { profile }, origin);
    }

    if (event.httpMethod === 'PUT') {
      if (!event.body) {
        throw new HttpError(400, 'Request body required', 'MISSING_BODY');
      }
      let payload: Partial<UserProfile>;
      try {
        payload = JSON.parse(event.body) as Partial<UserProfile>;
      } catch {
        throw new HttpError(400, 'Invalid JSON payload', 'INVALID_JSON');
      }

      if (
        payload.preferredLanguage &&
        !(VALID_LANGUAGES as readonly string[]).includes(payload.preferredLanguage)
      ) {
        throw new HttpError(
          400,
          'preferredLanguage must be en, hi, or mr',
          'INVALID_LANGUAGE'
        );
      }

      const existing = await repo.getUserProfile(auth.userId);
      const updated: UserProfile = {
        userId: auth.userId,
        email: existing?.email ?? auth.email,
        fullName:
          typeof payload.fullName === 'string' && payload.fullName.trim().length > 0
            ? payload.fullName.trim().slice(0, 80)
            : existing?.fullName ?? 'SwasthaSetu AI User',
        role: auth.role, // Role comes strictly from verified Cognito group claims
        preferredLanguage:
          payload.preferredLanguage ?? existing?.preferredLanguage ?? 'en',
        phoneNumber:
          typeof payload.phoneNumber === 'string'
            ? payload.phoneNumber.trim().slice(0, 20)
            : existing?.phoneNumber,
        caregiverEmail:
          typeof payload.caregiverEmail === 'string'
            ? payload.caregiverEmail.trim().slice(0, 120)
            : existing?.caregiverEmail,
        caregiverPhone:
          typeof payload.caregiverPhone === 'string'
            ? payload.caregiverPhone.trim().slice(0, 20)
            : existing?.caregiverPhone,
        emergencyContactName:
          typeof payload.emergencyContactName === 'string'
            ? payload.emergencyContactName.trim().slice(0, 80)
            : existing?.emergencyContactName,
        emergencyContactPhone:
          typeof payload.emergencyContactPhone === 'string'
            ? payload.emergencyContactPhone.trim().slice(0, 20)
            : existing?.emergencyContactPhone,
        mfaEnabled:
          typeof payload.mfaEnabled === 'boolean'
            ? payload.mfaEnabled
            : existing?.mfaEnabled,
        notificationPreferences:
          payload.notificationPreferences ?? existing?.notificationPreferences,
        linkedPatientIds: existing?.linkedPatientIds,
        clinicId: existing?.clinicId ?? auth.clinicId ?? 'clinic-city-care',
        department: existing?.department,
        updatedAt: new Date().toISOString(),
      };

      await repo.upsertUserProfile(updated);
      safeLog('INFO', 'profile_updated', {
        userId: auth.userId,
        role: auth.role,
        preferredLanguage: updated.preferredLanguage,
      });
      return jsonResponse(200, { profile: updated }, origin);
    }

    // DELETE /me/data (patient-controlled full erasure)
    if (event.httpMethod === 'DELETE' && event.path === '/me/data') {
      requireRole(auth, ['patient']);
      const summaries = await repo.listSummariesForPatient(auth.userId);
      if (process.env.LOCAL_DEMO_MODE !== 'true') {
        const s3 = new S3Client({});
        for (const s of summaries) {
          if (process.env.UPLOAD_BUCKET_NAME && s.s3Key) {
            await s3.send(
              new DeleteObjectCommand({
                Bucket: process.env.UPLOAD_BUCKET_NAME,
                Key: s.s3Key,
              })
            );
          }
          if (process.env.AUDIO_BUCKET_NAME && s.audioKeys) {
            for (const key of Object.values(s.audioKeys)) {
              if (key) {
                await s3.send(
                  new DeleteObjectCommand({
                    Bucket: process.env.AUDIO_BUCKET_NAME,
                    Key: key,
                  })
                );
              }
            }
          }
        }
      }
      const deleted = await repo.deleteAllPatientData(auth.userId);
      safeLog('INFO', 'patient_data_erased', {
        deletedSummaries: deleted.deletedSummaries,
      });
      return jsonResponse(200, { erased: true, ...deleted }, origin);
    }

    throw new HttpError(405, 'Method not allowed', 'METHOD_NOT_ALLOWED');
  } catch (err) {
    return handleApiError(err, origin, 'profile');
  }
}

