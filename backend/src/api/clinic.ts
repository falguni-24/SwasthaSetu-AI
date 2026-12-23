import crypto from 'node:crypto';
import type { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { publishDomainEvent } from '../events/eventBus';
import { extractAuthContext, HttpError, requireRole } from '../shared/auth';
import { getRequestOrigin, handleApiError, jsonResponse } from '../shared/http';
import { safeLog } from '../shared/logger';
import { getRepository } from '../shared/repository';

export async function handler(
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> {
  const origin = getRequestOrigin(event);
  try {
    const auth = extractAuthContext(event);
    requireRole(auth, ['clinic', 'admin']);
    const repo = getRepository();
    const clinicId = auth.clinicId ?? 'clinic-city-care';

    if (event.httpMethod === 'GET' && event.path === '/clinic/dashboard') {
      const [users, summaries] = await Promise.all([
        repo.listClinicUsers(clinicId),
        repo.listSummariesForClinic(clinicId),
      ]);

      const patients = users.filter((u) => u.role === 'patient');
      const patientIds = new Set<string>([
        ...patients.map((p) => p.userId),
        ...summaries.map((s) => s.patientId),
      ]);

      const doseLists = await Promise.all(
        Array.from(patientIds).map(async (pid) => ({
          patientId: pid,
          doses: await repo.listDoseLogsForPatient(pid),
        }))
      );
      const dosesByPatient = new Map(
        doseLists.map((entry) => [entry.patientId, entry.doses])
      );

      let totalTaken = 0;
      let totalMissed = 0;
      let totalPending = 0;

      const patientRows = Array.from(patientIds).map((pid) => {
        const user = patients.find((p) => p.userId === pid);
        const pSummaries = summaries.filter((s) => s.patientId === pid);
        const pDoses = dosesByPatient.get(pid) ?? [];
        const taken = pDoses.filter((d) => d.status === 'TAKEN').length;
        const missed = pDoses.filter((d) => d.status === 'MISSED').length;
        const pending = pDoses.filter((d) => d.status === 'PENDING').length;

        totalTaken += taken;
        totalMissed += missed;
        totalPending += pending;

        const completedDenominator = taken + missed;
        const adherenceRatePercent =
          completedDenominator > 0
            ? Math.round((taken / completedDenominator) * 100)
            : pDoses.length > 0
            ? 100
            : 0;

        const latest = pSummaries[0];
        return {
          patientId: pid,
          patientName: user?.fullName ?? pid,
          preferredLanguage: user?.preferredLanguage ?? 'en',
          summaryCount: pSummaries.length,
          latestSummaryId: latest?.summaryId,
          latestFileName: latest?.fileName,
          latestStatus: latest?.status,
          ocrConfidenceAvg: latest?.ocrConfidenceAvg,
          needsHumanReview: pSummaries.some((s) => s.needsHumanReview && !s.doctorVerified),
          doctorVerified: latest?.doctorVerified ?? false,
          lowConfidenceFlags: latest?.lowConfidenceFlags ?? [],
          takenCount: taken,
          missedCount: missed,
          pendingCount: pending,
          adherenceRatePercent,
        };
      });

      const overallDenom = totalTaken + totalMissed;
      const overallAdherencePercent =
        overallDenom > 0 ? Math.round((totalTaken / overallDenom) * 100) : 100;

      safeLog('INFO', 'clinic_dashboard_viewed', {
        clinicId,
        patientCount: patientRows.length,
        needsReviewCount: patientRows.filter((p) => p.needsHumanReview).length,
      });

      return jsonResponse(
        200,
        {
          clinicId,
          metrics: {
            dischargedPatients: patientRows.length,
            totalSummaries: summaries.length,
            needsReviewCount: summaries.filter(
              (s) => s.needsHumanReview && !s.doctorVerified
            ).length,
            overallAdherencePercent,
            totalTaken,
            totalMissed,
            totalPending,
          },
          patients: patientRows,
        },
        origin
      );
    }

    const verifyMatch = event.path.match(
      /^\/clinic\/summaries\/([^/]+)\/verify$/
    );
    if (event.httpMethod === 'POST' && verifyMatch) {
      const summaryId = verifyMatch[1];
      const summary = await repo.getSummaryById(summaryId);
      if (!summary) {
        throw new HttpError(404, 'Summary not found', 'NOT_FOUND');
      }

      const updated = await repo.updateSummary(summary.patientId, summaryId, {
        doctorVerified: true,
        needsHumanReview: false,
        status: 'READY',
      });

      await publishDomainEvent({
        eventType: 'DoctorVerificationCompleted',
        patientId: summary.patientId,
        summaryId,
        detail: `Doctor approved extracted OCR summary ${summaryId}.`,
      });

      await repo.addAuditLog({
        auditId: `aud-${crypto.randomUUID().slice(0, 8)}`,
        actorId: auth.userId,
        actorRole: auth.role,
        patientId: summary.patientId,
        action: 'DOCTOR_VERIFY_SUMMARY',
        resourceType: 'DischargeSummary',
        resourceId: summaryId,
        summary: 'Doctor verified OCR summary and cleared review flag.',
        createdAt: new Date().toISOString(),
      });

      safeLog('INFO', 'clinic_summary_verified', {
        summaryId,
        clinicId,
      });

      return jsonResponse(200, { summary: updated }, origin);
    }

    throw new HttpError(404, 'Route not found', 'NOT_FOUND');
  } catch (err) {
    return handleApiError(err, origin, 'clinic');
  }
}

