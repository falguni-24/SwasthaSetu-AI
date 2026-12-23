import type {
  AnalyticsData,
  AppointmentRecord,
  AuditLogRecord,
  ChatMessageRecord,
  ClinicDashboardData,
  ConsultationRequestRecord,
  DemoPersona,
  DischargeSummaryRecord,
  DischargeWorkflowCase,
  DocumentCategory,
  DoseLogRecord,
  ExtractedPatientDetails,
  LanguageCode,
  LocalizedRecoveryPlan,
  NotificationLogRecord,
  PatientConsentRecord,
  PatientFeedbackRecord,
  RecoveryUpdateRecord,
  SystemEventRecord,
  SystemHealthData,
  UserProfile,
  UserRole,
} from '../types';

export const DEMO_PERSONAS: DemoPersona[] = [
  {
    userId: 'patient-ramesh',
    email: 'ramesh.kulkarni@demo.local',
    fullName: 'Ramesh Kulkarni',
    role: 'patient',
    preferredLanguage: 'mr',
    clinicId: 'clinic-city-care',
  },
  {
    userId: 'caregiver-priya',
    email: 'priya.kulkarni@demo.local',
    fullName: 'Priya Kulkarni',
    role: 'caregiver',
    preferredLanguage: 'mr',
    clinicId: 'clinic-city-care',
  },
  {
    userId: 'clinic-dr-anjali',
    email: 'dr.anjali@citycare.demo.local',
    fullName: 'Dr. Anjali Deshmukh',
    role: 'clinic',
    preferredLanguage: 'en',
    clinicId: 'clinic-city-care',
  },
  {
    userId: 'admin-vikram',
    email: 'admin.vikram@citycare.demo.local',
    fullName: 'Vikram Joshi',
    role: 'admin',
    preferredLanguage: 'en',
    clinicId: 'clinic-city-care',
  },
];

function resolveApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL as string | undefined;
  if (configured) return configured;
  if (typeof window !== 'undefined') {
    const { hostname } = window.location;
    if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
      return '/api';
    }
  }
  return 'http://127.0.0.1:3001';
}

const API_BASE_URL = resolveApiBaseUrl();
const USER_POOL_ID =
  (import.meta.env.VITE_COGNITO_USER_POOL_ID as string | undefined) ?? '';
const CLIENT_ID =
  (import.meta.env.VITE_COGNITO_CLIENT_ID as string | undefined) ?? '';
export const IS_DEMO_ENABLED =
  (import.meta.env.VITE_DEMO_MODE as string | undefined) !== 'false' ||
  !USER_POOL_ID ||
  !CLIENT_ID;

export interface ActiveSession {
  mode: 'demo' | 'cognito';
  token?: string;
  persona?: DemoPersona;
}

function buildAuthHeaders(session: ActiveSession): Record<string, string> {
  if (session.mode === 'demo' && session.persona) {
    return {
      'Content-Type': 'application/json',
      'X-Demo-User': JSON.stringify({
        userId: session.persona.userId,
        email: session.persona.email,
        role: session.persona.role,
        clinicId: session.persona.clinicId,
      }),
    };
  }
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${session.token ?? ''}`,
  };
}

async function apiJson<T>(
  session: ActiveSession,
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      ...buildAuthHeaders(session),
      ...(init.headers as Record<string, string> | undefined),
    },
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    let msg = `Request failed (${res.status})`;
    try {
      const parsed = JSON.parse(errText) as { error?: string };
      if (parsed.error) msg = parsed.error;
    } catch {
      // keep default message
    }
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

export async function checkApiHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/health`);
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchMyProfile(session: ActiveSession): Promise<UserProfile> {
  const data = await apiJson<{ profile: UserProfile }>(session, '/me', { method: 'GET' });
  return data.profile;
}

export async function updateMyProfile(
  session: ActiveSession,
  updates: Partial<UserProfile>
): Promise<UserProfile> {
  const data = await apiJson<{ profile: UserProfile }>(session, '/me', {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
  return data.profile;
}

export async function requestSummaryUploadUrl(
  session: ActiveSession,
  fileName: string,
  contentType: string,
  documentCategory: DocumentCategory = 'discharge_summary',
  department?: string
): Promise<{ summaryId: string; uploadUrl: string; summary: DischargeSummaryRecord }> {
  return apiJson(session, '/summaries/upload-url', {
    method: 'POST',
    body: JSON.stringify({ fileName, contentType, documentCategory, department }),
  });
}

export async function uploadFileToPresignedUrl(
  uploadUrl: string,
  file: Blob,
  contentType: string
): Promise<void> {
  const res = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: file,
  });
  if (!res.ok) throw new Error(`File upload failed (${res.status})`);
}

export async function processSummaryOcr(
  session: ActiveSession,
  summaryId: string
): Promise<DischargeSummaryRecord> {
  const data = await apiJson<{ summary: DischargeSummaryRecord }>(
    session,
    `/summaries/${summaryId}/process`,
    { method: 'POST' }
  );
  return data.summary;
}

export async function updateExtractedSummary(
  session: ActiveSession,
  summaryId: string,
  extractedPatientDetails: ExtractedPatientDetails,
  englishPlan?: Partial<LocalizedRecoveryPlan>
): Promise<DischargeSummaryRecord> {
  const data = await apiJson<{ summary: DischargeSummaryRecord }>(
    session,
    `/summaries/${summaryId}/extracted`,
    {
      method: 'PUT',
      body: JSON.stringify({ extractedPatientDetails, englishPlan }),
    }
  );
  return data.summary;
}

export async function listSummaries(
  session: ActiveSession
): Promise<DischargeSummaryRecord[]> {
  const data = await apiJson<{ summaries: DischargeSummaryRecord[] }>(
    session,
    '/summaries',
    { method: 'GET' }
  );
  return data.summaries;
}

export async function listDoses(session: ActiveSession): Promise<DoseLogRecord[]> {
  const data = await apiJson<{ doses: DoseLogRecord[] }>(session, '/doses', {
    method: 'GET',
  });
  return data.doses;
}

export async function markDoseTaken(
  session: ActiveSession,
  doseId: string
): Promise<DoseLogRecord> {
  const data = await apiJson<{ dose: DoseLogRecord }>(
    session,
    `/doses/${doseId}/take`,
    { method: 'POST' }
  );
  return data.dose;
}

export async function simulateMissedDose(
  session: ActiveSession,
  doseId: string
): Promise<{ dose: DoseLogRecord; alert: NotificationLogRecord | null }> {
  return apiJson(session, `/doses/${doseId}/simulate-missed`, {
    method: 'POST',
  });
}

export async function listNotifications(
  session: ActiveSession
): Promise<NotificationLogRecord[]> {
  const data = await apiJson<{ notifications: NotificationLogRecord[] }>(
    session,
    '/notifications',
    { method: 'GET' }
  );
  return data.notifications;
}

export async function markNotificationRead(
  session: ActiveSession,
  notificationId: string
): Promise<void> {
  await apiJson(session, `/notifications/${notificationId}/read`, {
    method: 'PATCH',
  });
}

export async function markAllNotificationsRead(
  session: ActiveSession
): Promise<void> {
  await apiJson(session, '/notifications/mark-all-read', { method: 'POST' });
}

export async function listChatMessages(
  session: ActiveSession,
  summaryId: string
): Promise<ChatMessageRecord[]> {
  const data = await apiJson<{ messages: ChatMessageRecord[] }>(
    session,
    `/summaries/${summaryId}/chat`,
    { method: 'GET' }
  );
  return data.messages;
}

export async function sendChatQuestion(
  session: ActiveSession,
  summaryId: string,
  question: string,
  language: LanguageCode
): Promise<ChatMessageRecord> {
  const data = await apiJson<{ message: ChatMessageRecord }>(
    session,
    `/summaries/${summaryId}/chat`,
    {
      method: 'POST',
      body: JSON.stringify({ question, language }),
    }
  );
  return data.message;
}

export async function deleteSummaryData(
  session: ActiveSession,
  summaryId: string
): Promise<void> {
  await apiJson(session, `/summaries/${summaryId}`, { method: 'DELETE' });
}

export async function deleteAllMyPatientData(
  session: ActiveSession
): Promise<void> {
  await apiJson(session, '/me/data', { method: 'DELETE' });
}

export async function fetchClinicDashboard(
  session: ActiveSession
): Promise<ClinicDashboardData> {
  return apiJson(session, '/clinic/dashboard', { method: 'GET' });
}

export async function verifyClinicSummary(
  session: ActiveSession,
  summaryId: string
): Promise<DischargeSummaryRecord> {
  const data = await apiJson<{ summary: DischargeSummaryRecord }>(
    session,
    `/clinic/summaries/${summaryId}/verify`,
    { method: 'POST' }
  );
  return data.summary;
}

export async function listWorkflows(
  session: ActiveSession
): Promise<DischargeWorkflowCase[]> {
  const data = await apiJson<{ workflows: DischargeWorkflowCase[] }>(
    session,
    '/workflow',
    { method: 'GET' }
  );
  return data.workflows;
}

export async function createWorkflow(
  session: ActiveSession,
  payload: {
    patientId?: string;
    patientName?: string;
    department?: string;
    summaryId?: string;
    note?: string;
  }
): Promise<DischargeWorkflowCase> {
  const data = await apiJson<{ workflow: DischargeWorkflowCase }>(
    session,
    '/workflow',
    { method: 'POST', body: JSON.stringify(payload) }
  );
  return data.workflow;
}

export async function advanceWorkflow(
  session: ActiveSession,
  workflowId: string,
  action: 'APPROVE' | 'REJECT' | 'RESUBMIT',
  note?: string
): Promise<DischargeWorkflowCase> {
  const data = await apiJson<{ workflow: DischargeWorkflowCase }>(
    session,
    `/workflow/${workflowId}/advance`,
    { method: 'POST', body: JSON.stringify({ action, note }) }
  );
  return data.workflow;
}

export async function getConsent(
  session: ActiveSession
): Promise<PatientConsentRecord> {
  const data = await apiJson<{ consent: PatientConsentRecord }>(
    session,
    '/consent',
    { method: 'GET' }
  );
  return data.consent;
}

export async function updateConsent(
  session: ActiveSession,
  updates: Partial<PatientConsentRecord>
): Promise<PatientConsentRecord> {
  const data = await apiJson<{ consent: PatientConsentRecord }>(
    session,
    '/consent',
    { method: 'PUT', body: JSON.stringify(updates) }
  );
  return data.consent;
}

export async function listAuditLogs(
  session: ActiveSession
): Promise<AuditLogRecord[]> {
  const data = await apiJson<{ auditLogs: AuditLogRecord[] }>(
    session,
    '/audit-logs',
    { method: 'GET' }
  );
  return data.auditLogs;
}

export async function listAppointments(
  session: ActiveSession
): Promise<AppointmentRecord[]> {
  const data = await apiJson<{ appointments: AppointmentRecord[] }>(
    session,
    '/appointments',
    { method: 'GET' }
  );
  return data.appointments;
}

export async function createAppointment(
  session: ActiveSession,
  payload: Partial<AppointmentRecord>
): Promise<AppointmentRecord> {
  const data = await apiJson<{ appointment: AppointmentRecord }>(
    session,
    '/appointments',
    { method: 'POST', body: JSON.stringify(payload) }
  );
  return data.appointment;
}

export async function updateAppointmentState(
  session: ActiveSession,
  appointmentId: string,
  action: 'complete' | 'miss'
): Promise<AppointmentRecord> {
  const data = await apiJson<{ appointment: AppointmentRecord }>(
    session,
    `/appointments/${appointmentId}/${action}`,
    { method: 'POST' }
  );
  return data.appointment;
}

export async function listConsultations(
  session: ActiveSession
): Promise<ConsultationRequestRecord[]> {
  const data = await apiJson<{ consultations: ConsultationRequestRecord[] }>(
    session,
    '/consultations',
    { method: 'GET' }
  );
  return data.consultations;
}

export async function createConsultation(
  session: ActiveSession,
  payload: {
    department: string;
    reason: string;
    urgency: 'routine' | 'priority';
    preferredSlot: string;
  }
): Promise<ConsultationRequestRecord> {
  const data = await apiJson<{ consultation: ConsultationRequestRecord }>(
    session,
    '/consultations',
    { method: 'POST', body: JSON.stringify(payload) }
  );
  return data.consultation;
}

export async function updateConsultation(
  session: ActiveSession,
  consultationId: string,
  status: ConsultationRequestRecord['status'],
  doctorNotes?: string
): Promise<ConsultationRequestRecord> {
  const data = await apiJson<{ consultation: ConsultationRequestRecord }>(
    session,
    `/consultations/${consultationId}`,
    { method: 'PATCH', body: JSON.stringify({ status, doctorNotes }) }
  );
  return data.consultation;
}

export async function listRecoveryUpdates(
  session: ActiveSession
): Promise<RecoveryUpdateRecord[]> {
  const data = await apiJson<{ updates: RecoveryUpdateRecord[] }>(
    session,
    '/recovery-updates',
    { method: 'GET' }
  );
  return data.updates;
}

export async function submitRecoveryUpdate(
  session: ActiveSession,
  payload: {
    painLevel: number;
    symptomStatus: RecoveryUpdateRecord['symptomStatus'];
    temperatureF?: string;
    bpReading?: string;
    notes: string;
  }
): Promise<RecoveryUpdateRecord> {
  const data = await apiJson<{ update: RecoveryUpdateRecord }>(
    session,
    '/recovery-updates',
    { method: 'POST', body: JSON.stringify(payload) }
  );
  return data.update;
}

export async function listFeedback(
  session: ActiveSession
): Promise<PatientFeedbackRecord[]> {
  const data = await apiJson<{ feedback: PatientFeedbackRecord[] }>(
    session,
    '/feedback',
    { method: 'GET' }
  );
  return data.feedback;
}

export async function submitFeedback(
  session: ActiveSession,
  payload: {
    department: string;
    rating: number;
    clarityScore: number;
    comments: string;
  }
): Promise<PatientFeedbackRecord> {
  const data = await apiJson<{ feedback: PatientFeedbackRecord }>(
    session,
    '/feedback',
    { method: 'POST', body: JSON.stringify(payload) }
  );
  return data.feedback;
}

export async function listSystemEvents(
  session: ActiveSession
): Promise<SystemEventRecord[]> {
  const data = await apiJson<{ events: SystemEventRecord[] }>(
    session,
    '/events',
    { method: 'GET' }
  );
  return data.events;
}

export async function fetchAnalytics(
  session: ActiveSession,
  department = 'all',
  range = '30d'
): Promise<AnalyticsData> {
  const qs = new URLSearchParams({ department, range }).toString();
  return apiJson<AnalyticsData>(session, `/analytics?${qs}`, { method: 'GET' });
}

export async function fetchSystemHealth(
  session: ActiveSession
): Promise<SystemHealthData> {
  return apiJson<SystemHealthData>(session, '/system/health', { method: 'GET' });
}

export async function fetchFhirBundle(
  session: ActiveSession,
  patientId?: string
): Promise<{ bundle: Record<string, unknown>; healthLakeConfigured: boolean }> {
  const qs = patientId ? `?patientId=${encodeURIComponent(patientId)}` : '';
  return apiJson(session, `/fhir/bundle${qs}`, { method: 'GET' });
}

export async function syncHealthLake(
  session: ActiveSession,
  patientId?: string
): Promise<{
  syncResult: {
    mode: string;
    datastoreId?: string;
    syncedResources: number;
    note: string;
  };
  bundle: Record<string, unknown>;
}> {
  const qs = patientId ? `?patientId=${encodeURIComponent(patientId)}` : '';
  return apiJson(session, `/fhir/sync${qs}`, { method: 'POST' });
}

export class AuthApiError extends Error {
  constructor(
    message: string,
    public readonly code?: string
  ) {
    super(message);
    this.name = 'AuthApiError';
  }
}

export interface PasswordSignUpResult {
  session?: ActiveSession;
  requiresVerification: boolean;
}

export interface PasswordResetRequestResult {
  sent: boolean;
  demoResetCode?: string;
}

async function postLocalAuthJson<T>(
  path: string,
  payload: Record<string, unknown>
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new AuthApiError(
      'Unable to connect to the authentication service. Please try again.',
      'NETWORK_ERROR'
    );
  }

  const rawText = await res.text().catch(() => '');
  let parsed: Record<string, unknown> = {};
  try {
    parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
  } catch {
    parsed = {};
  }

  if (!res.ok) {
    throw new AuthApiError(
      typeof parsed.error === 'string'
        ? parsed.error
        : `Authentication failed (${res.status})`,
      typeof parsed.code === 'string' ? parsed.code : undefined
    );
  }

  return parsed as T;
}

export const HAS_COGNITO_CONFIG = Boolean(USER_POOL_ID && CLIENT_ID);

export async function signInWithCognito(
  email: string,
  password: string
): Promise<ActiveSession> {
  if (!USER_POOL_ID || !CLIENT_ID) {
    return postLocalAuthJson<{ persona: DemoPersona }>('/auth/login', {
      email,
      password,
    }).then((data) => ({
      mode: 'demo',
      persona: data.persona,
    }));
  }
  const { AuthenticationDetails, CognitoUser, CognitoUserPool } = await import(
    'amazon-cognito-identity-js'
  );
  const pool = new CognitoUserPool({
    UserPoolId: USER_POOL_ID,
    ClientId: CLIENT_ID,
  });
  const cognitoUser = new CognitoUser({ Username: email, Pool: pool });
  const authDetails = new AuthenticationDetails({
    Username: email,
    Password: password,
  });

  return new Promise((resolve, reject) => {
    cognitoUser.authenticateUser(authDetails, {
      onSuccess: (result) => {
        resolve({
          mode: 'cognito',
          token: result.getIdToken().getJwtToken(),
        });
      },
      onFailure: (err) => reject(err),
    });
  });
}

export async function signUpWithCognito(
  email: string,
  password: string,
  fullName: string,
  role: UserRole = 'patient',
  preferredLanguage: LanguageCode = 'en'
): Promise<PasswordSignUpResult> {
  if (!USER_POOL_ID || !CLIENT_ID) {
    return postLocalAuthJson<{ persona: DemoPersona }>('/auth/register', {
      email,
      password,
      fullName,
      role,
      preferredLanguage,
    }).then((data) => ({
      session: { mode: 'demo', persona: data.persona },
      requiresVerification: false,
    }));
  }
  const { CognitoUserAttribute, CognitoUserPool } = await import(
    'amazon-cognito-identity-js'
  );
  const pool = new CognitoUserPool({
    UserPoolId: USER_POOL_ID,
    ClientId: CLIENT_ID,
  });
  const attrs = [
    new CognitoUserAttribute({ Name: 'email', Value: email }),
    new CognitoUserAttribute({ Name: 'name', Value: fullName }),
  ];

  return new Promise((resolve, reject) => {
    pool.signUp(email, password, attrs, [], (err) => {
      if (err) reject(err);
      else resolve({ requiresVerification: true });
    });
  });
}

export async function requestPasswordResetCognito(
  email: string
): Promise<PasswordResetRequestResult> {
  if (!USER_POOL_ID || !CLIENT_ID) {
    if (!email.trim()) {
      return Promise.resolve({ sent: false });
    }
    return postLocalAuthJson<{ sent: boolean; demoResetCode?: string }>(
      '/auth/forgot-password',
      { email }
    );
  }
  const { CognitoUser, CognitoUserPool } = await import(
    'amazon-cognito-identity-js'
  );
  const pool = new CognitoUserPool({
    UserPoolId: USER_POOL_ID,
    ClientId: CLIENT_ID,
  });
  const user = new CognitoUser({ Username: email, Pool: pool });
  return new Promise((resolve, reject) => {
    user.forgotPassword({
      onSuccess: () => resolve({ sent: true }),
      onFailure: (err) => reject(err),
    });
  });
}

export async function confirmPasswordResetCognito(
  email: string,
  verificationCode: string,
  newPassword: string
): Promise<void> {
  if (!USER_POOL_ID || !CLIENT_ID) {
    return postLocalAuthJson('/auth/reset-password', {
      email,
      code: verificationCode,
      newPassword,
    }).then(() => undefined);
  }
  const { CognitoUser, CognitoUserPool } = await import(
    'amazon-cognito-identity-js'
  );
  const pool = new CognitoUserPool({
    UserPoolId: USER_POOL_ID,
    ClientId: CLIENT_ID,
  });
  const user = new CognitoUser({ Username: email, Pool: pool });
  return new Promise((resolve, reject) => {
    user.confirmPassword(verificationCode, newPassword, {
      onSuccess: () => resolve(),
      onFailure: (err) => reject(err),
    });
  });
}
