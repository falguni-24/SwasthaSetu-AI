import type { IDataRepository } from '../src/shared/repository';
import type { SystemEventRecord } from '../src/shared/types';

export async function seedHospitalDemoContext(repo: IDataRepository): Promise<void> {
  const now = new Date();
  const daysAgo = (d: number) =>
    new Date(now.getTime() - d * 86400_000).toISOString();

  // Seed anonymized multi-department sample patients for rich hospital analytics
  const extraPatients = [
    {
      userId: 'patient-sunita',
      email: 'sunita.patwardhan@demo.local',
      fullName: 'Sunita Patwardhan',
      role: 'patient' as const,
      preferredLanguage: 'mr' as const,
      department: 'Endocrinology',
      clinicId: 'clinic-city-care',
      updatedAt: daysAgo(2),
    },
    {
      userId: 'patient-tukaram',
      email: 'tukaram.shinde@demo.local',
      fullName: 'Tukaram Shinde',
      role: 'patient' as const,
      preferredLanguage: 'mr' as const,
      department: 'Pulmonology',
      clinicId: 'clinic-city-care',
      updatedAt: daysAgo(4),
    },
    {
      userId: 'patient-asha',
      email: 'asha.joshi@demo.local',
      fullName: 'Asha Joshi',
      role: 'patient' as const,
      preferredLanguage: 'hi' as const,
      department: 'Orthopaedics',
      clinicId: 'clinic-city-care',
      updatedAt: daysAgo(6),
    },
  ];
  for (const p of extraPatients) {
    await repo.upsertUserProfile(p);
  }

  // Seed historical summaries across departments so analytics charts have meaningful trends
  const historicalSummaries = [
    {
      summaryId: 'sum-demo-endo-1',
      patientId: 'patient-sunita',
      clinicId: 'clinic-city-care',
      fileName: '02_type2_diabetes_hypoglycemia.pdf',
      contentType: 'application/pdf',
      documentCategory: 'discharge_summary' as const,
      department: 'Endocrinology',
      s3Key: 'uploads/patient-sunita/sum-demo-endo-1/02_type2_diabetes_hypoglycemia.pdf',
      status: 'READY' as const,
      ocrConfidenceAvg: 95.8,
      needsHumanReview: false,
      doctorVerified: true,
      lowConfidenceFlags: [],
      ocrText: 'Diagnosis: Type 2 Diabetes Mellitus\n1. Tab Metformin 500 mg - 1-0-1',
      createdAt: daysAgo(2),
      updatedAt: daysAgo(2),
    },
    {
      summaryId: 'sum-demo-pulm-1',
      patientId: 'patient-tukaram',
      clinicId: 'clinic-city-care',
      fileName: '03_copd_acute_exacerbation.pdf',
      contentType: 'application/pdf',
      documentCategory: 'discharge_summary' as const,
      department: 'Pulmonology',
      s3Key: 'uploads/patient-tukaram/sum-demo-pulm-1/03_copd_acute_exacerbation.pdf',
      status: 'READY' as const,
      ocrConfidenceAvg: 96.1,
      needsHumanReview: false,
      doctorVerified: true,
      lowConfidenceFlags: [],
      ocrText: 'Diagnosis: Acute Exacerbation of COPD\n1. Tab Azithromycin 500 mg - Afternoon',
      createdAt: daysAgo(4),
      updatedAt: daysAgo(4),
    },
    {
      summaryId: 'sum-demo-ortho-1',
      patientId: 'patient-asha',
      clinicId: 'clinic-city-care',
      fileName: '04_post_knee_replacement.pdf',
      contentType: 'application/pdf',
      documentCategory: 'discharge_summary' as const,
      department: 'Orthopaedics',
      s3Key: 'uploads/patient-asha/sum-demo-ortho-1/04_post_knee_replacement.pdf',
      status: 'READY' as const,
      ocrConfidenceAvg: 97.2,
      needsHumanReview: false,
      doctorVerified: true,
      lowConfidenceFlags: [],
      ocrText: 'Diagnosis: Post Left TKA\n1. Tab Apixaban 2.5 mg - 1-0-1',
      createdAt: daysAgo(6),
      updatedAt: daysAgo(6),
    },
  ];
  for (const s of historicalSummaries) {
    await repo.createSummary(s);
  }

  // Seed recovery updates, feedback, appointments, and one active 8-stage workflow
  await repo.addRecoveryUpdate({
    updateId: 'rec-seed-1',
    patientId: 'patient-ramesh',
    painLevel: 4,
    symptomStatus: 'stable',
    temperatureF: '98.6',
    bpReading: '132/82',
    notes: 'Mild fatigue after discharge; walking indoors slowly.',
    createdAt: daysAgo(3),
  });
  await repo.addRecoveryUpdate({
    updateId: 'rec-seed-2',
    patientId: 'patient-ramesh',
    painLevel: 2,
    symptomStatus: 'improving',
    temperatureF: '98.4',
    bpReading: '124/78',
    notes: 'Sleeping comfortably and taking all morning/night tablets on time.',
    createdAt: daysAgo(1),
  });

  await repo.addFeedback({
    feedbackId: 'fb-seed-1',
    patientId: 'patient-sunita',
    department: 'Endocrinology',
    rating: 5,
    clarityScore: 5,
    comments: 'Marathi instructions helped my mother avoid skipping meals.',
    createdAt: daysAgo(1),
  });
  await repo.addFeedback({
    feedbackId: 'fb-seed-2',
    patientId: 'patient-tukaram',
    department: 'Pulmonology',
    rating: 4,
    clarityScore: 5,
    comments: 'Voice guide and morning/night icons are very clear.',
    createdAt: daysAgo(3),
  });

  await repo.saveAppointment({
    appointmentId: 'appt-seed-1',
    patientId: 'patient-ramesh',
    doctorName: 'Dr. Anjali Deshmukh',
    department: 'Cardiology',
    scheduledAt: new Date(now.getTime() + 5 * 86400_000).toISOString(),
    location: 'City Care Hospital OPD Room 204',
    status: 'SCHEDULED',
    notes: 'Bring Lipid Profile & ECG report',
    createdAt: daysAgo(1),
  });
  await repo.saveAppointment({
    appointmentId: 'appt-seed-2',
    patientId: 'patient-sunita',
    doctorName: 'Dr. R. Kulkarni',
    department: 'Endocrinology',
    scheduledAt: daysAgo(1),
    location: 'Diabetes Clinic Wing B',
    status: 'COMPLETED',
    createdAt: daysAgo(4),
  });

  await repo.saveWorkflowCase({
    workflowId: 'wf-demo-cardio-1',
    patientId: 'patient-ramesh',
    patientName: 'Ramesh Kulkarni',
    clinicId: 'clinic-city-care',
    department: 'Cardiology',
    currentStageIndex: 1,
    overallStatus: 'PENDING',
    stages: [
      {
        stageId: 'DOCTOR_REQUEST',
        label: '1. Doctor Submits Discharge Request',
        requiredRole: 'clinic',
        status: 'COMPLETED',
        actorName: 'Dr. Anjali Deshmukh',
        notes: 'Post-PTCA stable for discharge with antiplatelets.',
        updatedAt: daysAgo(1),
      },
      {
        stageId: 'ADMIN_VERIFY',
        label: '2. Admin Verifies Discharge Details',
        requiredRole: 'admin',
        status: 'PENDING',
      },
      {
        stageId: 'BILLING_CLEARANCE',
        label: '3. Billing Clearance',
        requiredRole: 'admin',
        status: 'PENDING',
      },
      {
        stageId: 'PHARMACY_VERIFY',
        label: '4. Pharmacy Verification',
        requiredRole: 'clinic',
        status: 'PENDING',
      },
      {
        stageId: 'DOCTOR_FINAL_APPROVAL',
        label: '5. Doctor Final Approval',
        requiredRole: 'clinic',
        status: 'PENDING',
      },
      {
        stageId: 'DIGITAL_SUMMARY_GENERATED',
        label: '6. Digital Summary Generated',
        requiredRole: 'system',
        status: 'PENDING',
      },
      {
        stageId: 'PATIENT_NOTIFIED',
        label: '7. Patient Receives Notification',
        requiredRole: 'system',
        status: 'PENDING',
      },
      {
        stageId: 'RECOVERY_TRACKING_ACTIVE',
        label: '8. Recovery Tracking Active',
        requiredRole: 'system',
        status: 'PENDING',
      },
    ],
    history: [
      {
        timestamp: daysAgo(1),
        stageId: 'DOCTOR_REQUEST',
        status: 'COMPLETED',
        actorRole: 'clinic',
        actorName: 'Dr. Anjali Deshmukh',
        note: 'Post-PTCA stable for discharge with antiplatelets.',
      },
    ],
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
  });

  // Seed baseline anonymized hospital care activity events so system status is live on boot
  const seedEvents: SystemEventRecord[] = [
    {
      eventId: 'evt-seed-1',
      eventType: 'DocumentUploaded',
      patientId: 'patient-sunita',
      summaryId: 'sum-demo-endo-1',
      source: 'swasthasetu.api',
      detail: 'Endocrinology discharge summary verified and published',
      processedBySqs: true,
      createdAt: daysAgo(2),
    },
    {
      eventId: 'evt-seed-2',
      eventType: 'FollowUpScheduled',
      patientId: 'patient-ramesh',
      source: 'swasthasetu.api',
      detail: 'Follow-up scheduled with Dr. Anjali Deshmukh (Cardiology)',
      processedBySqs: true,
      createdAt: daysAgo(1),
    },
    {
      eventId: 'evt-seed-3',
      eventType: 'RecoveryUpdateSubmitted',
      patientId: 'patient-ramesh',
      source: 'swasthasetu.api',
      detail: 'Patient check-in logged (improving, pain score 2/10)',
      processedBySqs: true,
      createdAt: daysAgo(1),
    },
  ];
  for (const ev of seedEvents) {
    await repo.addSystemEvent(ev);
  }
}

