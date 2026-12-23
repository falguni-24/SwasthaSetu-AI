export type UserRole = 'patient' | 'caregiver' | 'clinic' | 'admin';
export type LanguageCode = 'en' | 'hi' | 'mr';
export type SummaryStatus =
  | 'UPLOADED'
  | 'PROCESSING'
  | 'NEEDS_REVIEW'
  | 'READY'
  | 'FAILED';
export type DocumentCategory =
  | 'discharge_summary'
  | 'prescription'
  | 'medical_report';
export type DoseSlot = 'morning' | 'afternoon' | 'night';
export type DoseStatus = 'PENDING' | 'TAKEN' | 'MISSED';

export const SAFETY_DISCLAIMER: Record<LanguageCode, string> = {
  en: "Not medical advice; follow your doctor's instructions.",
  hi: 'यह चिकित्सीय सलाह नहीं है; अपने डॉक्टर के निर्देशों का पालन करें।',
  mr: 'हा वैद्यकीय सल्ला नाही; तुमच्या डॉक्टरांच्या सूचनांचे पालन करा.',
};

export interface NotificationPreferences {
  dischargeAlerts: boolean;
  medicineReminders: boolean;
  followUpReminders: boolean;
  missedAppointmentAlerts: boolean;
  caregiverAlerts: boolean;
  smsEnabled: boolean;
  emailEnabled: boolean;
}

export interface UserProfile {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  preferredLanguage: LanguageCode;
  phoneNumber?: string;
  caregiverEmail?: string;
  caregiverPhone?: string;
  linkedPatientIds?: string[];
  clinicId?: string;
  department?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  mfaEnabled?: boolean;
  notificationPreferences?: NotificationPreferences;
  updatedAt: string;
}

export interface OcrLowConfidenceFlag {
  lineNumber: number;
  text: string;
  confidence: number;
  reason: string;
}

export interface MedicationItem {
  name: string;
  dosage: string;
  frequency: string;
  slot: DoseSlot;
  timingNote: string;
  durationDays?: number;
  confidenceVerified: boolean;
}

export interface LocalizedRecoveryPlan {
  language: LanguageCode;
  diagnosisSummary: string;
  medications: MedicationItem[];
  dietInstructions: string[];
  activityInstructions: string[];
  warningSigns: string[];
  followUpDate?: string;
  followUpInstructions?: string;
}

export interface ExtractedPatientDetails {
  patientDisplayName?: string;
  mrn?: string;
  admissionDate?: string;
  dischargeDate?: string;
  department?: string;
  attendingDoctor?: string;
}

export interface DischargeSummaryRecord {
  summaryId: string;
  patientId: string;
  clinicId: string;
  fileName: string;
  contentType: string;
  documentCategory?: DocumentCategory;
  department?: string;
  s3Key: string;
  status: SummaryStatus;
  ocrConfidenceAvg?: number;
  needsHumanReview: boolean;
  doctorVerified: boolean;
  lowConfidenceFlags: OcrLowConfidenceFlag[];
  ocrText?: string;
  extractedPatientDetails?: ExtractedPatientDetails;
  plans?: Partial<Record<LanguageCode, LocalizedRecoveryPlan>>;
  audioKeys?: Partial<Record<LanguageCode, string>>;
  editedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DoseLogRecord {
  doseId: string;
  summaryId: string;
  patientId: string;
  date: string;
  slot: DoseSlot;
  medicationName: string;
  dosage: string;
  scheduledTime: string;
  status: DoseStatus;
  takenAt?: string;
  caregiverAlerted: boolean;
}

export interface ChatMessageRecord {
  messageId: string;
  summaryId: string;
  question: string;
  answer: string;
  groundedCitation: string;
  refusedOutsideScope: boolean;
  createdAt: string;
}

export interface NotificationLogRecord {
  notificationId: string;
  patientId: string;
  summaryId: string;
  recipientRole: 'patient' | 'caregiver';
  channel: 'sms' | 'email';
  type:
    | 'DOSE_REMINDER'
    | 'MISSED_DOSE_ALERT'
    | 'FOLLOWUP_REMINDER'
    | 'DISCHARGE_APPROVED'
    | 'MISSED_APPOINTMENT';
  message: string;
  read?: boolean;
  createdAt: string;
}

export type WorkflowStageId =
  | 'DOCTOR_REQUEST'
  | 'ADMIN_VERIFY'
  | 'BILLING_CLEARANCE'
  | 'PHARMACY_VERIFY'
  | 'DOCTOR_FINAL_APPROVAL'
  | 'DIGITAL_SUMMARY_GENERATED'
  | 'PATIENT_NOTIFIED'
  | 'RECOVERY_TRACKING_ACTIVE';

export type WorkflowStageStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'COMPLETED';

export interface WorkflowStageState {
  stageId: WorkflowStageId;
  label: string;
  requiredRole: UserRole | 'system';
  status: WorkflowStageStatus;
  actorName?: string;
  notes?: string;
  updatedAt?: string;
}

export interface WorkflowHistoryEntry {
  timestamp: string;
  stageId: WorkflowStageId;
  status: WorkflowStageStatus;
  actorRole: UserRole | 'system';
  actorName: string;
  note: string;
}

export interface DischargeWorkflowCase {
  workflowId: string;
  patientId: string;
  patientName: string;
  clinicId: string;
  department: string;
  summaryId?: string;
  currentStageIndex: number;
  overallStatus: WorkflowStageStatus;
  stages: WorkflowStageState[];
  history: WorkflowHistoryEntry[];
  stepFunctionsExecutionArn?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PatientConsentRecord {
  patientId: string;
  sharePlanWithCaregiver: boolean;
  shareMissedDoseAlerts: boolean;
  shareAppointmentsWithCaregiver: boolean;
  allowAnonymizedAnalytics: boolean;
  updatedAt: string;
}

export interface AuditLogRecord {
  auditId: string;
  actorId: string;
  actorRole: UserRole | 'system';
  patientId: string;
  action: string;
  resourceType: string;
  resourceId: string;
  summary: string;
  createdAt: string;
}

export interface AppointmentRecord {
  appointmentId: string;
  patientId: string;
  doctorName: string;
  department: string;
  scheduledAt: string;
  location: string;
  status: 'SCHEDULED' | 'COMPLETED' | 'MISSED';
  notes?: string;
  createdAt: string;
}

export interface ConsultationRequestRecord {
  consultationId: string;
  patientId: string;
  patientName: string;
  department: string;
  reason: string;
  urgency: 'routine' | 'priority';
  preferredSlot: string;
  status: 'PENDING' | 'CONFIRMED' | 'COMPLETED';
  doctorNotes?: string;
  createdAt: string;
}

export interface RecoveryUpdateRecord {
  updateId: string;
  patientId: string;
  painLevel: number;
  symptomStatus: 'improving' | 'stable' | 'needs_attention';
  temperatureF?: string;
  bpReading?: string;
  notes: string;
  createdAt: string;
}

export interface PatientFeedbackRecord {
  feedbackId: string;
  patientId: string;
  department: string;
  rating: number;
  clarityScore: number;
  comments: string;
  createdAt: string;
}

export type DomainEventType =
  | 'DischargeApproved'
  | 'DocumentUploaded'
  | 'DoctorVerificationCompleted'
  | 'FollowUpScheduled'
  | 'AppointmentMissed'
  | 'RecoveryUpdateSubmitted';

export interface SystemEventRecord {
  eventId: string;
  eventType: DomainEventType;
  patientId: string;
  summaryId?: string;
  source: string;
  detail: string;
  processedBySqs: boolean;
  createdAt: string;
}

