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
  AppointmentRecord,
  DoseLogRecord,
  NotificationLogRecord,
} from '../shared/types';

export async function handler(
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> {
  const origin = getRequestOrigin(event);
  try {
    const auth = extractAuthContext(event);
    const repo = getRepository();
    const path = event.path;

    // GET /doses
    if (event.httpMethod === 'GET' && path === '/doses') {
      let doses: DoseLogRecord[] = [];
      if (auth.role === 'patient') {
        doses = await repo.listDoseLogsForPatient(auth.userId);
      } else if (auth.role === 'caregiver') {
        const profile = await repo.getUserProfile(auth.userId);
        const linked = profile?.linkedPatientIds ?? [];
        const lists = await Promise.all(
          linked.map((pid) => repo.listDoseLogsForPatient(pid))
        );
        doses = lists.flat();
      } else if (auth.role === 'clinic' || auth.role === 'admin') {
        const users = await repo.listClinicUsers(
          auth.clinicId ?? 'clinic-city-care'
        );
        const patientIds = users
          .filter((u) => u.role === 'patient')
          .map((u) => u.userId);
        const lists = await Promise.all(
          patientIds.map((pid) => repo.listDoseLogsForPatient(pid))
        );
        doses = lists.flat();
      }
      return jsonResponse(200, { doses }, origin);
    }

    // GET /notifications
    if (event.httpMethod === 'GET' && path === '/notifications') {
      let notifications: NotificationLogRecord[] = [];
      if (auth.role === 'patient') {
        notifications = await repo.listNotificationsForPatient(auth.userId);
      } else if (auth.role === 'caregiver') {
        const profile = await repo.getUserProfile(auth.userId);
        const linked = profile?.linkedPatientIds ?? [];
        const lists = await Promise.all(
          linked.map((pid) => repo.listNotificationsForPatient(pid))
        );
        notifications = lists.flat();
      } else if (auth.role === 'clinic' || auth.role === 'admin') {
        const users = await repo.listClinicUsers(
          auth.clinicId ?? 'clinic-city-care'
        );
        const lists = await Promise.all(
          users
            .filter((u) => u.role === 'patient')
            .map((u) => repo.listNotificationsForPatient(u.userId))
        );
        notifications = lists.flat();
      }
      return jsonResponse(200, { notifications }, origin);
    }

    // PATCH /notifications/{notificationId}/read
    const readMatch = path.match(/^\/notifications\/([^/]+)\/read$/);
    if (event.httpMethod === 'PATCH' && readMatch) {
      const notificationId = readMatch[1];
      const targetPatient =
        auth.role === 'caregiver'
          ? (await repo.getUserProfile(auth.userId))?.linkedPatientIds?.[0] ??
            auth.userId
          : auth.userId;
      await repo.markNotificationRead(targetPatient, notificationId);
      return jsonResponse(200, { updated: true, notificationId }, origin);
    }

    // POST /notifications/mark-all-read
    if (event.httpMethod === 'POST' && path === '/notifications/mark-all-read') {
      const targetPatient =
        auth.role === 'caregiver'
          ? (await repo.getUserProfile(auth.userId))?.linkedPatientIds?.[0] ??
            auth.userId
          : auth.userId;
      await repo.markAllNotificationsRead(targetPatient);
      return jsonResponse(200, { updated: true }, origin);
    }

    // GET /appointments
    if (event.httpMethod === 'GET' && path === '/appointments') {
      let appointments: AppointmentRecord[] = [];
      if (auth.role === 'patient') {
        appointments = await repo.listAppointmentsForPatient(auth.userId);
      } else if (auth.role === 'caregiver') {
        const profile = await repo.getUserProfile(auth.userId);
        const linked = profile?.linkedPatientIds ?? [];
        const lists = await Promise.all(
          linked.map((pid) => repo.listAppointmentsForPatient(pid))
        );
        appointments = lists.flat();
      } else {
        appointments = await repo.listAppointmentsForClinic(
          auth.clinicId ?? 'clinic-city-care'
        );
      }
      return jsonResponse(200, { appointments }, origin);
    }

    // POST /appointments
    if (event.httpMethod === 'POST' && path === '/appointments') {
      requireRole(auth, ['patient', 'clinic', 'admin']);
      const payload = JSON.parse(event.body ?? '{}') as {
        patientId?: string;
        doctorName?: string;
        department?: string;
        scheduledAt?: string;
        location?: string;
        notes?: string;
      };
      const patientId =
        auth.role === 'patient'
          ? auth.userId
          : payload.patientId ?? 'patient-ramesh';

      const appt: AppointmentRecord = {
        appointmentId: `appt-${crypto.randomUUID().slice(0, 8)}`,
        patientId,
        doctorName: payload.doctorName ?? 'Dr. Anjali Deshmukh',
        department: payload.department ?? 'Cardiology',
        scheduledAt:
          payload.scheduledAt ??
          new Date(Date.now() + 7 * 86400_000).toISOString(),
        location: payload.location ?? 'City Care Hospital OPD Room 204',
        status: 'SCHEDULED',
        notes: payload.notes,
        createdAt: new Date().toISOString(),
      };
      await repo.saveAppointment(appt);
      await publishDomainEvent({
        eventType: 'FollowUpScheduled',
        patientId,
        detail: `Follow-up scheduled with ${appt.doctorName} (${appt.department}) on ${appt.scheduledAt.slice(0, 10)}.`,
      });
      return jsonResponse(201, { appointment: appt }, origin);
    }

    // POST /appointments/{id}/complete or /miss
    const apptActionMatch = path.match(
      /^\/appointments\/([^/]+)\/(complete|miss)$/
    );
    if (event.httpMethod === 'POST' && apptActionMatch) {
      const [, appointmentId, action] = apptActionMatch;
      const existing = await repo.getAppointment(appointmentId);
      if (!existing) {
        throw new HttpError(404, 'Appointment not found', 'NOT_FOUND');
      }
      const profile =
        auth.role === 'caregiver' ? await repo.getUserProfile(auth.userId) : null;
      if (!canAccessPatient(auth, existing.patientId, profile?.linkedPatientIds)) {
        throw new HttpError(403, 'Access denied', 'FORBIDDEN');
      }
      const nextStatus = action === 'complete' ? 'COMPLETED' : 'MISSED';
      const updated = await repo.saveAppointment({
        ...existing,
        status: nextStatus,
      });

      if (nextStatus === 'MISSED') {
        await publishDomainEvent({
          eventType: 'AppointmentMissed',
          patientId: existing.patientId,
          detail: `Follow-up appointment with ${existing.doctorName} (${existing.department}) was missed.`,
        });
      }
      return jsonResponse(200, { appointment: updated }, origin);
    }

    // POST /doses/{doseId}/take
    const takeMatch = path.match(/^\/doses\/([^/]+)\/take$/);
    if (event.httpMethod === 'POST' && takeMatch) {
      requireRole(auth, ['patient', 'caregiver']);
      const doseId = takeMatch[1];
      const existing = await repo.getDoseById(doseId);
      if (!existing) {
        throw new HttpError(404, 'Dose not found', 'NOT_FOUND');
      }
      const profile =
        auth.role === 'caregiver' ? await repo.getUserProfile(auth.userId) : null;
      if (!canAccessPatient(auth, existing.patientId, profile?.linkedPatientIds)) {
        throw new HttpError(403, 'Access denied', 'FORBIDDEN');
      }

      const updated = await repo.updateDoseStatus(
        existing.patientId,
        doseId,
        'TAKEN'
      );
      safeLog('INFO', 'dose_marked_taken', {
        doseId,
        slot: existing.slot,
      });
      return jsonResponse(200, { dose: updated }, origin);
    }

    // POST /doses/{doseId}/simulate-missed
    const missedMatch = path.match(/^\/doses\/([^/]+)\/simulate-missed$/);
    if (event.httpMethod === 'POST' && missedMatch) {
      requireRole(auth, ['patient', 'caregiver', 'clinic']);
      const doseId = missedMatch[1];
      const existing = await repo.getDoseById(doseId);
      if (!existing) {
        throw new HttpError(404, 'Dose not found', 'NOT_FOUND');
      }
      const profile =
        auth.role === 'caregiver' ? await repo.getUserProfile(auth.userId) : null;
      if (!canAccessPatient(auth, existing.patientId, profile?.linkedPatientIds)) {
        throw new HttpError(403, 'Access denied', 'FORBIDDEN');
      }

      const consent = await repo.getConsent(existing.patientId);
      const updated = await repo.updateDoseStatus(
        existing.patientId,
        doseId,
        'MISSED',
        consent.shareMissedDoseAlerts
      );

      let alert: NotificationLogRecord | null = null;
      if (consent.shareMissedDoseAlerts) {
        alert = await repo.addNotification({
          notificationId: `notif-${crypto.randomUUID().slice(0, 8)}`,
          patientId: existing.patientId,
          summaryId: existing.summaryId,
          recipientRole: 'caregiver',
          channel: 'sms',
          type: 'MISSED_DOSE_ALERT',
          message: `Missed dose alert: ${existing.medicationName} (${existing.dosage}) scheduled at ${existing.scheduledTime} (${existing.slot}) was not taken.`,
          read: false,
          createdAt: new Date().toISOString(),
        });
      }

      safeLog('WARN', 'missed_dose_caregiver_alerted', {
        doseId,
        summaryId: existing.summaryId,
      });

      return jsonResponse(200, { dose: updated, alert }, origin);
    }

    throw new HttpError(404, 'Route not found', 'NOT_FOUND');
  } catch (err) {
    return handleApiError(err, origin, 'doses');
  }
}

