import crypto from 'node:crypto';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import {
  DeleteScheduleCommand,
  SchedulerClient,
} from '@aws-sdk/client-scheduler';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import {
  canAccessPatient,
  extractAuthContext,
  HttpError,
  requireRole,
} from '../shared/auth';
import { publishDomainEvent } from '../events/eventBus';
import { getRequestOrigin, handleApiError, jsonResponse } from '../shared/http';
import { safeLog } from '../shared/logger';
import { getRepository } from '../shared/repository';
import type {
  DischargeSummaryRecord,
  DocumentCategory,
  ExtractedPatientDetails,
  LocalizedRecoveryPlan,
} from '../shared/types';
import {
  buildDeterministicLocalPlan,
  verifyPlanDoseIntegrity,
} from '../workflow/bedrockPlan';
import { extractLocalEntitiesFromText } from '../workflow/comprehendMedical';
import { simulateLocalTextractOcr } from '../workflow/localOcrSimulator';
import { buildDoseSchedulePayload } from '../workflow/scheduleReminders';
import {
  buildSpokenRecoveryScript,
  localizePlanForDemo,
} from '../workflow/translateAndPolly';

const ALLOWED_CONTENT_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'text/plain',
]);

// Local upload buffer store used only when LOCAL_DEMO_MODE=true
const localUploadBuffers = new Map<string, Buffer>();

export function storeLocalUploadBuffer(summaryId: string, buf: Buffer): void {
  localUploadBuffers.set(summaryId, buf);
}

export function getLocalUploadBuffer(summaryId: string): Buffer | undefined {
  return localUploadBuffers.get(summaryId);
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) || 'summary.pdf';
}

const DEPARTMENT_KEYWORDS: Array<{ keywords: string[]; department: string }> = [
  { keywords: ['stemi', 'cardiology', 'angioplasty', 'cardiac', 'ptca'], department: 'Cardiology' },
  { keywords: ['neurolog', 'stroke', 'migraine', 'seizure', 'epilepsy', 'parkinson'], department: 'Neurology' },
  { keywords: ['gynecolog', 'gynaecolog', 'obstetric', 'maternity', 'pregnancy', 'c-section', 'pcos'], department: 'Gynecology & Obstetrics' },
  { keywords: ['diabetes', 'endocrin', 'thyroid', 'insulin'], department: 'Endocrinology' },
  { keywords: ['copd', 'pneumonia', 'pulmonol', 'asthma', 'bronchit'], department: 'Pulmonology' },
  { keywords: ['knee', 'ortho', 'arthroplasty', 'bone'], department: 'Orthopaedics' },
  { keywords: ['pediatric', 'paediatric', 'neonatal', 'infant'], department: 'Pediatrics' },
  { keywords: ['gastro', 'liver', 'hepat', 'endoscopy', 'ulcer'], department: 'Gastroenterology' },
  { keywords: ['nephro', 'kidney', 'renal', 'dialysis'], department: 'Nephrology' },
  { keywords: ['urolog', 'urinary', 'prostate'], department: 'Urology' },
  { keywords: ['dermatol', 'eczema', 'psoriasis'], department: 'Dermatology' },
  { keywords: ['oncolog', 'cancer', 'chemo', 'tumor'], department: 'Oncology' },
  { keywords: ['psychiatr', 'mental health', 'depression'], department: 'Psychiatry' },
  { keywords: ['ent', 'ear, nose', 'tonsil', 'sinusitis'], department: 'ENT (Ear, Nose & Throat)' },
  { keywords: ['ophthalm', 'cataract', 'glaucoma', 'retina'], department: 'Ophthalmology' },
  { keywords: ['general surgery', 'appendec', 'hernia', 'cholecyst'], department: 'General Surgery' },
  { keywords: ['dental', 'root canal', 'oral'], department: 'Dental & Oral Care' },
  { keywords: ['emergency', 'trauma'], department: 'Emergency & Trauma' },
  { keywords: ['physiotherap', 'rehab'], department: 'Physiotherapy & Rehabilitation' },
];

function parsePatientDetails(ocrText: string): ExtractedPatientDetails {
  const nameMatch = ocrText.match(/Patient Name:\s*([^\n|]+)/i);
  const mrnMatch = ocrText.match(/MRN:\s*([A-Z0-9-]+)/i);
  const admMatch = ocrText.match(/Admission Date:\s*([0-9-]+)/i);
  const disMatch = ocrText.match(/Discharge Date:\s*([0-9-]+)/i);
  const explicitDeptMatch = ocrText.match(/Department:\s*([^\n|]+)/i);
  const explicitDocMatch = ocrText.match(/(?:Attending )?Doctor:\s*([^\n|]+)/i);
  const withDocMatch = ocrText.match(/with\s+(Dr\.?\s+[A-Za-z.\s]+)/i);
  const lower = ocrText.toLowerCase();
  const matchedDept = DEPARTMENT_KEYWORDS.find((entry) =>
    entry.keywords.some((kw) => lower.includes(kw))
  )?.department;
  const department =
    explicitDeptMatch?.[1]?.trim() ?? matchedDept ?? 'General Medicine';

  return {
    patientDisplayName: nameMatch?.[1]?.trim(),
    mrn: mrnMatch?.[1]?.trim(),
    admissionDate: admMatch?.[1]?.trim(),
    dischargeDate: disMatch?.[1]?.trim(),
    department,
    attendingDoctor:
      explicitDocMatch?.[1]?.trim() ??
      withDocMatch?.[1]?.trim() ??
      'Dr. Anjali Deshmukh',
  };
}

export async function handler(
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> {
  const origin = getRequestOrigin(event);
  try {
    const auth = extractAuthContext(event);
    const repo = getRepository();
    const path = event.path;

    // POST /summaries/upload-url
    if (event.httpMethod === 'POST' && path === '/summaries/upload-url') {
      requireRole(auth, ['patient', 'clinic', 'admin']);
      const payload = JSON.parse(event.body ?? '{}') as {
        fileName?: string;
        contentType?: string;
        patientId?: string;
        documentCategory?: DocumentCategory;
        department?: string;
      };

      const fileName = sanitizeFileName(payload.fileName ?? 'discharge-summary.pdf');
      const contentType = payload.contentType ?? 'application/pdf';
      if (!ALLOWED_CONTENT_TYPES.has(contentType)) {
        throw new HttpError(
          400,
          'Supported formats: PDF, JPG, PNG',
          'UNSUPPORTED_FILE_TYPE'
        );
      }

      const targetPatientId =
        (auth.role === 'clinic' || auth.role === 'admin') && payload.patientId
          ? payload.patientId
          : auth.userId;

      const summaryId = `sum-${crypto.randomUUID().slice(0, 8)}`;
      const s3Key = `uploads/${targetPatientId}/${summaryId}/${fileName}`;
      const now = new Date().toISOString();

      const record: DischargeSummaryRecord = {
        summaryId,
        patientId: targetPatientId,
        clinicId: auth.clinicId ?? 'clinic-city-care',
        fileName,
        contentType,
        documentCategory: payload.documentCategory ?? 'discharge_summary',
        department: payload.department,
        s3Key,
        status: 'UPLOADED',
        needsHumanReview: false,
        doctorVerified: false,
        lowConfidenceFlags: [],
        createdAt: now,
        updatedAt: now,
      };
      await repo.createSummary(record);

      let uploadUrl: string;
      if (process.env.LOCAL_DEMO_MODE === 'true') {
        const localApiBase =
          process.env.LOCAL_API_BASE_URL ??
          (process.env.VERCEL === '1' ? '/api' : 'http://127.0.0.1:3001');
        uploadUrl = `${localApiBase}/local-upload/${summaryId}`;
      } else {
        const s3 = new S3Client({});
        const cmd = new PutObjectCommand({
          Bucket: process.env.UPLOAD_BUCKET_NAME,
          Key: s3Key,
          ContentType: contentType,
          ServerSideEncryption: 'aws:kms',
          SSEKMSKeyId: process.env.KMS_KEY_ARN,
        });
        uploadUrl = await getSignedUrl(s3, cmd, { expiresIn: 300 });
      }

      safeLog('INFO', 'upload_url_created', {
        summaryId,
        role: auth.role,
        contentType,
      });

      return jsonResponse(201, { summaryId, uploadUrl, summary: record }, origin);
    }

    // POST /summaries/{summaryId}/process
    const processMatch = path.match(/^\/summaries\/([^/]+)\/process$/);
    if (event.httpMethod === 'POST' && processMatch) {
      requireRole(auth, ['patient', 'clinic', 'admin']);
      const summaryId = processMatch[1];
      const existing = await repo.getSummaryById(summaryId);
      if (!existing) {
        throw new HttpError(404, 'Summary not found', 'NOT_FOUND');
      }
      if (!canAccessPatient(auth, existing.patientId)) {
        throw new HttpError(403, 'Access denied', 'FORBIDDEN');
      }

      if (process.env.LOCAL_DEMO_MODE !== 'true') {
        return jsonResponse(
          202,
          {
            summary: existing,
            message: 'Processing triggered automatically via S3 Step Functions pipeline.',
          },
          origin
        );
      }

      const ocrResult = simulateLocalTextractOcr(
        existing.fileName,
        getLocalUploadBuffer(summaryId)
      );
      const entities = extractLocalEntitiesFromText(ocrResult.ocrText);
      const englishPlan = buildDeterministicLocalPlan(ocrResult.ocrText, entities);
      const integrity = verifyPlanDoseIntegrity(
        englishPlan,
        ocrResult.ocrText,
        entities
      );
      englishPlan.medications = integrity.medications;

      const hiPlan = localizePlanForDemo(englishPlan, 'hi', entities.conditions);
      const mrPlan = localizePlanForDemo(englishPlan, 'mr', entities.conditions);
      const needsHumanReview = ocrResult.needsHumanReview || !integrity.passed;
      const extractedPatientDetails = parsePatientDetails(ocrResult.ocrText);

      const updated = await repo.updateSummary(existing.patientId, summaryId, {
        status: needsHumanReview ? 'NEEDS_REVIEW' : 'READY',
        department: existing.department ?? extractedPatientDetails.department,
        ocrText: ocrResult.ocrText,
        ocrConfidenceAvg: ocrResult.ocrConfidenceAvg,
        lowConfidenceFlags: ocrResult.lowConfidenceFlags,
        needsHumanReview,
        extractedPatientDetails,
        plans: { en: englishPlan, hi: hiPlan, mr: mrPlan },
        audioKeys: {
          en: `local-speech://${summaryId}/en`,
          hi: `local-speech://${summaryId}/hi`,
          mr: `local-speech://${summaryId}/mr`,
        },
      });

      await publishDomainEvent({
        eventType: 'DocumentUploaded',
        patientId: existing.patientId,
        summaryId,
        detail: `Processed ${existing.fileName} (scan clarity ${ocrResult.ocrConfidenceAvg}%).`,
      });

      const doseLogs = buildDoseSchedulePayload(
        existing.patientId,
        summaryId,
        englishPlan
      );
      await repo.saveDoseLogs(doseLogs);

      await repo.addNotification({
        notificationId: `notif-${crypto.randomUUID().slice(0, 8)}`,
        patientId: existing.patientId,
        summaryId,
        recipientRole: 'patient',
        channel: 'sms',
        type: 'DOSE_REMINDER',
        message: `Scheduled ${doseLogs.length} daily medicine reminders via SMS and Email.${englishPlan.followUpDate ? ` Follow-up reminder set for ${englishPlan.followUpDate}.` : ''}`,
        createdAt: new Date().toISOString(),
      });

      safeLog('INFO', 'summary_pipeline_processed', {
        summaryId,
        ocrConfidenceAvg: ocrResult.ocrConfidenceAvg,
        flaggedLines: ocrResult.lowConfidenceFlags.length,
        doseIntegrityPassed: integrity.passed,
        needsHumanReview,
      });

      return jsonResponse(
        200,
        {
          summary: updated,
          spokenScripts: {
            en: buildSpokenRecoveryScript(englishPlan),
            hi: buildSpokenRecoveryScript(hiPlan),
            mr: buildSpokenRecoveryScript(mrPlan),
          },
        },
        origin
      );
    }

    // PUT /summaries/{summaryId}/extracted (allow editing extracted details before saving/approving)
    const editMatch = path.match(/^\/summaries\/([^/]+)\/extracted$/);
    if (event.httpMethod === 'PUT' && editMatch) {
      requireRole(auth, ['patient', 'clinic', 'admin']);
      const summaryId = editMatch[1];
      const existing = await repo.getSummaryById(summaryId);
      if (!existing) {
        throw new HttpError(404, 'Summary not found', 'NOT_FOUND');
      }
      if (!canAccessPatient(auth, existing.patientId)) {
        throw new HttpError(403, 'Access denied', 'FORBIDDEN');
      }

      const payload = JSON.parse(event.body ?? '{}') as {
        extractedPatientDetails?: ExtractedPatientDetails;
        englishPlan?: Partial<LocalizedRecoveryPlan>;
      };

      const baseEn: LocalizedRecoveryPlan = existing.plans?.en ?? {
        language: 'en',
        diagnosisSummary: '',
        medications: [],
        dietInstructions: [],
        activityInstructions: [],
        warningSigns: [],
      };

      const nextEn: LocalizedRecoveryPlan = {
        ...baseEn,
        ...(payload.englishPlan ?? {}),
        language: 'en',
      };

      const entities = extractLocalEntitiesFromText(existing.ocrText ?? '');
      const integrity = verifyPlanDoseIntegrity(
        nextEn,
        existing.ocrText ?? '',
        entities
      );
      nextEn.medications = integrity.medications;

      const hiPlan = localizePlanForDemo(nextEn, 'hi', entities.conditions);
      const mrPlan = localizePlanForDemo(nextEn, 'mr', entities.conditions);
      const updated = await repo.updateSummary(existing.patientId, summaryId, {
        extractedPatientDetails: {
          ...(existing.extractedPatientDetails ?? {}),
          ...(payload.extractedPatientDetails ?? {}),
        },
        plans: { en: nextEn, hi: hiPlan, mr: mrPlan },
        editedBy: auth.userId,
        needsHumanReview: !integrity.passed && !existing.doctorVerified,
      });

      await repo.addAuditLog({
        auditId: `aud-${crypto.randomUUID().slice(0, 8)}`,
        actorId: auth.userId,
        actorRole: auth.role,
        patientId: existing.patientId,
        action: 'EDIT_SUMMARY',
        resourceType: 'DischargeSummary',
        resourceId: summaryId,
        summary: 'Edited extracted summary details prior to approval.',
        createdAt: new Date().toISOString(),
      });

      return jsonResponse(200, { summary: updated }, origin);
    }

    // GET /summaries
    if (event.httpMethod === 'GET' && path === '/summaries') {
      let summaries: DischargeSummaryRecord[] = [];
      if (auth.role === 'patient') {
        summaries = await repo.listSummariesForPatient(auth.userId);
      } else if (auth.role === 'caregiver') {
        const profile = await repo.getUserProfile(auth.userId);
        const consent = profile?.linkedPatientIds?.[0]
          ? await repo.getConsent(profile.linkedPatientIds[0])
          : null;
        if (consent && !consent.sharePlanWithCaregiver) {
          summaries = [];
        } else {
          const linked = profile?.linkedPatientIds ?? [];
          const lists = await Promise.all(
            linked.map((pid) => repo.listSummariesForPatient(pid))
          );
          summaries = lists.flat();
        }
      } else if (auth.role === 'clinic' || auth.role === 'admin') {
        summaries = await repo.listSummariesForClinic(
          auth.clinicId ?? 'clinic-city-care'
        );
      }

      safeLog('INFO', 'summaries_listed', {
        role: auth.role,
        count: summaries.length,
      });
      return jsonResponse(200, { summaries }, origin);
    }

    // GET /summaries/{summaryId}
    const getMatch = path.match(/^\/summaries\/([^/]+)$/);
    if (event.httpMethod === 'GET' && getMatch) {
      const summaryId = getMatch[1];
      const summary = await repo.getSummaryById(summaryId);
      if (!summary) {
        throw new HttpError(404, 'Summary not found', 'NOT_FOUND');
      }
      const profile =
        auth.role === 'caregiver' ? await repo.getUserProfile(auth.userId) : null;
      if (!canAccessPatient(auth, summary.patientId, profile?.linkedPatientIds)) {
        throw new HttpError(403, 'Access denied', 'FORBIDDEN');
      }

      let audioUrls: Record<string, string> | undefined;
      if (summary.audioKeys && process.env.LOCAL_DEMO_MODE !== 'true') {
        const s3 = new S3Client({});
        audioUrls = {};
        for (const [lang, key] of Object.entries(summary.audioKeys)) {
          if (key) {
            audioUrls[lang] = await getSignedUrl(
              s3,
              new GetObjectCommand({
                Bucket: process.env.AUDIO_BUCKET_NAME,
                Key: key,
              }),
              { expiresIn: 900 }
            );
          }
        }
      }

      return jsonResponse(200, { summary, audioUrls }, origin);
    }

    // DELETE /summaries/{summaryId} (patient-controlled data deletion)
    const delMatch = path.match(/^\/summaries\/([^/]+)$/);
    if (event.httpMethod === 'DELETE' && delMatch) {
      requireRole(auth, ['patient']);
      const summaryId = delMatch[1];
      const existing = await repo.getSummaryById(summaryId);
      if (!existing) {
        throw new HttpError(404, 'Summary not found', 'NOT_FOUND');
      }
      if (existing.patientId !== auth.userId) {
        throw new HttpError(403, 'Only owning patient may delete summary', 'FORBIDDEN');
      }

      if (process.env.LOCAL_DEMO_MODE !== 'true') {
        const s3 = new S3Client({});
        if (process.env.UPLOAD_BUCKET_NAME && existing.s3Key) {
          await s3.send(
            new DeleteObjectCommand({
              Bucket: process.env.UPLOAD_BUCKET_NAME,
              Key: existing.s3Key,
            })
          );
        }
        if (process.env.AUDIO_BUCKET_NAME && existing.audioKeys) {
          for (const key of Object.values(existing.audioKeys)) {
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
        const scheduler = new SchedulerClient({});
        const groupName =
          process.env.SCHEDULER_GROUP_NAME ?? 'dischargesathi-reminders';
        for (const slot of ['morning', 'afternoon', 'night']) {
          try {
            await scheduler.send(
              new DeleteScheduleCommand({
                Name: `ds-${summaryId}-${slot}`.slice(0, 64),
                GroupName: groupName,
              })
            );
          } catch {
            // Schedule may not exist if slot had no medicines
          }
        }
      }

      await repo.deleteSummaryCascade(auth.userId, summaryId);
      safeLog('INFO', 'summary_deleted_by_patient', { summaryId });
      return jsonResponse(200, { deleted: true, summaryId }, origin);
    }

    throw new HttpError(404, 'Route not found', 'NOT_FOUND');
  } catch (err) {
    return handleApiError(err, origin, 'summaries');
  }
}
