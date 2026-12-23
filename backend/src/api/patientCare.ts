import crypto from 'node:crypto';
import type { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { publishDomainEvent } from '../events/eventBus';
import {
  canAccessPatient,
  extractAuthContext,
  HttpError,
  requireRole,
} from '../shared/auth';
import { getRequestOrigin, handleApiError, jsonResponse } from '../shared/http';
import { safeLog } from '../shared/logger';
import { getRepository } from '../shared/repository';
import type {
  ConsultationRequestRecord,
  PatientConsentRecord,
  PatientFeedbackRecord,
  RecoveryUpdateRecord,
} from '../shared/types';

export async function handler(
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> {
  const origin = getRequestOrigin(event);
  try {
    const auth = extractAuthContext(event);
    const repo = getRepository();
    const path = event.path;

    // GET /consent
    if (event.httpMethod === 'GET' && path === '/consent') {
      const targetPatient =
        auth.role === 'caregiver'
          ? (await repo.getUserProfile(auth.userId))?.linkedPatientIds?.[0] ??
            auth.userId
          : event.queryStringParameters?.patientId ?? auth.userId;
      const profile =
        auth.role === 'caregiver' ? await repo.getUserProfile(auth.userId) : null;
      if (!canAccessPatient(auth, targetPatient, profile?.linkedPatientIds)) {
        throw new HttpError(403, 'Access denied', 'FORBIDDEN');
      }
      const consent = await repo.getConsent(targetPatient);
      return jsonResponse(200, { consent }, origin);
    }

    // PUT /consent
    if (event.httpMethod === 'PUT' && path === '/consent') {
      requireRole(auth, ['patient']);
      const payload = JSON.parse(event.body ?? '{}') as Partial<PatientConsentRecord>;
      const existing = await repo.getConsent(auth.userId);
      const updated: PatientConsentRecord = {
        patientId: auth.userId,
        sharePlanWithCaregiver:
          payload.sharePlanWithCaregiver ?? existing.sharePlanWithCaregiver,
        shareMissedDoseAlerts:
          payload.shareMissedDoseAlerts ?? existing.shareMissedDoseAlerts,
        shareAppointmentsWithCaregiver:
          payload.shareAppointmentsWithCaregiver ??
          existing.shareAppointmentsWithCaregiver,
        allowAnonymizedAnalytics:
          payload.allowAnonymizedAnalytics ?? existing.allowAnonymizedAnalytics,
        updatedAt: new Date().toISOString(),
      };
      await repo.upsertConsent(updated);
      await repo.addAuditLog({
        auditId: `aud-${crypto.randomUUID().slice(0, 8)}`,
        actorId: auth.userId,
        actorRole: auth.role,
        patientId: auth.userId,
        action: 'UPDATE_CONSENT',
        resourceType: 'PatientConsent',
        resourceId: auth.userId,
        summary: `Updated sharing consent (plan=${updated.sharePlanWithCaregiver}, missedAlerts=${updated.shareMissedDoseAlerts}).`,
        createdAt: updated.updatedAt,
      });
      safeLog('INFO', 'patient_consent_updated', { userId: auth.userId });
      return jsonResponse(200, { consent: updated }, origin);
    }

    // GET /audit-logs
    if (event.httpMethod === 'GET' && path === '/audit-logs') {
      if (auth.role === 'admin' || auth.role === 'clinic') {
        const logs = await repo.listAuditLogsForClinic(
          auth.clinicId ?? 'clinic-city-care'
        );
        return jsonResponse(200, { auditLogs: logs }, origin);
      }
      if (auth.role === 'patient') {
        const logs = await repo.listAuditLogsForPatient(auth.userId);
        return jsonResponse(200, { auditLogs: logs }, origin);
      }
      throw new HttpError(403, 'Access denied', 'FORBIDDEN');
    }

    // GET /recovery-updates
    if (event.httpMethod === 'GET' && path === '/recovery-updates') {
      if (auth.role === 'patient') {
        return jsonResponse(
          200,
          { updates: await repo.listRecoveryUpdatesForPatient(auth.userId) },
          origin
        );
      }
      if (auth.role === 'caregiver') {
        const profile = await repo.getUserProfile(auth.userId);
        const linked = profile?.linkedPatientIds ?? [];
        const lists = await Promise.all(
          linked.map((pid) => repo.listRecoveryUpdatesForPatient(pid))
        );
        return jsonResponse(200, { updates: lists.flat() }, origin);
      }
      return jsonResponse(
        200,
        {
          updates: await repo.listRecoveryUpdatesForClinic(
            auth.clinicId ?? 'clinic-city-care'
          ),
        },
        origin
      );
    }

    // POST /recovery-updates
    if (event.httpMethod === 'POST' && path === '/recovery-updates') {
      requireRole(auth, ['patient', 'caregiver']);
      const payload = JSON.parse(event.body ?? '{}') as {
        patientId?: string;
        painLevel?: number;
        symptomStatus?: RecoveryUpdateRecord['symptomStatus'];
        temperatureF?: string;
        bpReading?: string;
        notes?: string;
      };
      const patientId =
        auth.role === 'caregiver'
          ? (await repo.getUserProfile(auth.userId))?.linkedPatientIds?.[0] ??
            auth.userId
          : auth.userId;

      const update: RecoveryUpdateRecord = {
        updateId: `rec-${crypto.randomUUID().slice(0, 8)}`,
        patientId,
        painLevel: Math.min(10, Math.max(1, Number(payload.painLevel ?? 2))),
        symptomStatus: payload.symptomStatus ?? 'improving',
        temperatureF: payload.temperatureF,
        bpReading: payload.bpReading,
        notes: (payload.notes ?? 'Feeling comfortable today.').slice(0, 300),
        createdAt: new Date().toISOString(),
      };
      await repo.addRecoveryUpdate(update);
      await publishDomainEvent({
        eventType: 'RecoveryUpdateSubmitted',
        patientId,
        detail: `Recovery check-in: ${update.symptomStatus}, pain ${update.painLevel}/10.`,
      });
      return jsonResponse(201, { update }, origin);
    }

    // GET /consultations
    if (event.httpMethod === 'GET' && path === '/consultations') {
      if (auth.role === 'patient') {
        return jsonResponse(
          200,
          { consultations: await repo.listConsultationsForPatient(auth.userId) },
          origin
        );
      }
      if (auth.role === 'caregiver') {
        const profile = await repo.getUserProfile(auth.userId);
        const linked = profile?.linkedPatientIds ?? [];
        const lists = await Promise.all(
          linked.map((pid) => repo.listConsultationsForPatient(pid))
        );
        return jsonResponse(200, { consultations: lists.flat() }, origin);
      }
      return jsonResponse(
        200,
        {
          consultations: await repo.listConsultationsForClinic(
            auth.clinicId ?? 'clinic-city-care'
          ),
        },
        origin
      );
    }

    // POST /consultations
    if (event.httpMethod === 'POST' && path === '/consultations') {
      requireRole(auth, ['patient', 'caregiver']);
      const payload = JSON.parse(event.body ?? '{}') as {
        department?: string;
        reason?: string;
        urgency?: 'routine' | 'priority';
        preferredSlot?: string;
      };
      const patientId =
        auth.role === 'caregiver'
          ? (await repo.getUserProfile(auth.userId))?.linkedPatientIds?.[0] ??
            auth.userId
          : auth.userId;
      const patientProfile = await repo.getUserProfile(patientId);
      const req: ConsultationRequestRecord = {
        consultationId: `cons-${crypto.randomUUID().slice(0, 8)}`,
        patientId,
        patientName: patientProfile?.fullName ?? patientId,
        department: payload.department ?? 'Cardiology',
        reason: (payload.reason ?? 'Follow-up medicine clarification').slice(
          0,
          250
        ),
        urgency: payload.urgency ?? 'routine',
        preferredSlot: payload.preferredSlot ?? 'Tomorrow 10:00 AM',
        status: 'PENDING',
        createdAt: new Date().toISOString(),
      };
      await repo.saveConsultation(req);
      return jsonResponse(201, { consultation: req }, origin);
    }

    // PATCH /consultations/{id}
    const consMatch = path.match(/^\/consultations\/([^/]+)$/);
    if (event.httpMethod === 'PATCH' && consMatch) {
      requireRole(auth, ['clinic', 'admin']);
      const consultationId = consMatch[1];
      const existing = await repo.getConsultation(consultationId);
      if (!existing) {
        throw new HttpError(404, 'Consultation not found', 'NOT_FOUND');
      }
      const payload = JSON.parse(event.body ?? '{}') as {
        status?: ConsultationRequestRecord['status'];
        doctorNotes?: string;
      };
      const updated = await repo.saveConsultation({
        ...existing,
        status: payload.status ?? 'CONFIRMED',
        doctorNotes: payload.doctorNotes ?? existing.doctorNotes,
      });
      return jsonResponse(200, { consultation: updated }, origin);
    }

    // GET & POST /feedback
    if (path === '/feedback') {
      if (event.httpMethod === 'GET') {
        const feedback = await repo.listFeedbackForClinic(
          auth.clinicId ?? 'clinic-city-care'
        );
        return jsonResponse(
          200,
          {
            feedback:
              auth.role === 'patient'
                ? feedback.filter((f) => f.patientId === auth.userId)
                : feedback,
          },
          origin
        );
      }
      if (event.httpMethod === 'POST') {
        requireRole(auth, ['patient', 'caregiver']);
        const payload = JSON.parse(event.body ?? '{}') as {
          department?: string;
          rating?: number;
          clarityScore?: number;
          comments?: string;
        };
        const fb: PatientFeedbackRecord = {
          feedbackId: `fb-${crypto.randomUUID().slice(0, 8)}`,
          patientId: auth.userId,
          department: payload.department ?? 'Cardiology',
          rating: Math.min(5, Math.max(1, Number(payload.rating ?? 5))),
          clarityScore: Math.min(
            5,
            Math.max(1, Number(payload.clarityScore ?? 5))
          ),
          comments: (payload.comments ?? 'Very easy to understand in Marathi.').slice(
            0,
            300
          ),
          createdAt: new Date().toISOString(),
        };
        await repo.addFeedback(fb);
        return jsonResponse(201, { feedback: fb }, origin);
      }
    }

    // GET /events
    if (event.httpMethod === 'GET' && path === '/events') {
      const events = await repo.listSystemEvents(
        auth.clinicId ?? 'clinic-city-care'
      );
      const filtered =
        auth.role === 'patient'
          ? events.filter((e) => e.patientId === auth.userId)
          : events;
      return jsonResponse(200, { events: filtered }, origin);
    }

    throw new HttpError(404, 'Route not found', 'NOT_FOUND');
  } catch (err) {
    return handleApiError(err, origin, 'patientCare');
  }
}

