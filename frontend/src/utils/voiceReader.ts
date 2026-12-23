import {
  localizeDepartment,
  localizeMixedText,
  localizePersonName,
  localizeRole,
  localizeStatusBadge,
  localizeWorkflowStage,
} from '../i18n/localizeEntities';
import type {
  AnalyticsData,
  AppointmentRecord,
  ClinicDashboardData,
  DischargeSummaryRecord,
  DischargeWorkflowCase,
  DoseLogRecord,
  LanguageCode,
  NotificationLogRecord,
  RecoveryUpdateRecord,
  UserProfile,
} from '../types';

export type VoiceTargetSection =
  | 'all'
  | 'plan'
  | 'reminders'
  | 'workflow'
  | 'care'
  | 'analytics'
  | 'clinic'
  | 'documents';

export interface VoiceLiveContext {
  language: LanguageCode;
  profile: UserProfile | null;
  summaries: DischargeSummaryRecord[];
  doses: DoseLogRecord[];
  notifications: NotificationLogRecord[];
  workflows: DischargeWorkflowCase[];
  appointments: AppointmentRecord[];
  updates: RecoveryUpdateRecord[];
  clinicDashboard: ClinicDashboardData | null;
  analytics: AnalyticsData | null;
}

function buildPlanSpeech(
  summary: DischargeSummaryRecord | undefined,
  language: LanguageCode
): string {
  const isMr = language === 'mr';
  const isHi = language === 'hi';
  const plan = summary?.plans?.[language] ?? summary?.plans?.en;
  if (!summary || !plan) {
    return isMr
      ? 'अजून कोणतीही डिस्चार्ज समरी किंवा औषध माहिती जोडलेली नाही. कृपया अपलोड किंवा माझा स्वतःचा डेटा भरा मधून तुमची माहिती जोडा.'
      : isHi
      ? 'अभी तक कोई डिस्चार्ज समरी या दवा की जानकारी नहीं जोड़ी गई है। कृपया अपलोड या अपना डेटा स्वयं दर्ज करें से जानकारी जोड़ें।'
      : 'No discharge summary or custom medical data has been added yet. Use Select Photo or PDF or Enter My Own Data to create your recovery plan.';
  }

  const parts: string[] = [];
  const docName = localizePersonName(
    summary.extractedPatientDetails?.attendingDoctor ?? 'Dr. Anjali Deshmukh',
    language
  );
  const deptName = localizeDepartment(
    summary.department ?? summary.extractedPatientDetails?.department,
    language
  );

  parts.push(
    isMr
      ? `विभाग: ${deptName}. डॉक्टर: ${docName}. ${localizeMixedText(plan.diagnosisSummary, language)}`
      : isHi
      ? `विभाग: ${deptName}. डॉक्टर: ${docName}. ${localizeMixedText(plan.diagnosisSummary, language)}`
      : `Department: ${deptName}. Doctor: ${docName}. ${plan.diagnosisSummary}`
  );

  const slotLabels = {
    morning: isMr ? 'सकाळची औषधे' : isHi ? 'सुबह की दवाइयाँ' : 'Morning medicines',
    afternoon: isMr ? 'दुपारची औषधे' : isHi ? 'दोपहर की दवाइयाँ' : 'Afternoon medicines',
    night: isMr ? 'रात्रीची औषधे' : isHi ? 'रात की दवाइयाँ' : 'Night medicines',
  };

  for (const slot of ['morning', 'afternoon', 'night'] as const) {
    const meds = plan.medications.filter((m) => m.slot === slot);
    if (meds.length > 0) {
      const list = meds.map((m) => `${m.name} ${m.dosage} (${m.timingNote})`).join(', ');
      parts.push(`${slotLabels[slot]}: ${list}.`);
    }
  }

  if (plan.dietInstructions.length > 0) {
    parts.push(
      `${isMr ? 'आहार सूचना' : isHi ? 'खान-पान निर्देश' : 'Diet instructions'}: ${plan.dietInstructions.join(' ')}`
    );
  }
  if (plan.activityInstructions.length > 0) {
    parts.push(
      `${isMr ? 'विश्रांती व हालचाल' : isHi ? 'आराम और गतिविधि' : 'Activity instructions'}: ${plan.activityInstructions.join(' ')}`
    );
  }
  if (plan.warningSigns.length > 0) {
    parts.push(
      `${
        isMr
          ? 'धोक्याची लक्षणे, त्वरित डॉक्टरांशी संपर्क साधा'
          : isHi
          ? 'खतरे के संकेत, तुरंत डॉक्टर से संपर्क करें'
          : 'Warning signs to call your doctor immediately'
      }: ${plan.warningSigns.join(', ')}.`
    );
  }
  if (plan.followUpInstructions || plan.followUpDate) {
    const fu = localizeMixedText(plan.followUpInstructions ?? '', language);
    parts.push(
      `${isMr ? 'पुढील भेट' : isHi ? 'अगली मुलाकात' : 'Follow-up visit'}: ${plan.followUpDate ?? ''} ${fu}.`
    );
  }

  return parts.join(' ');
}

function buildRemindersSpeech(
  doses: DoseLogRecord[],
  notifications: NotificationLogRecord[],
  language: LanguageCode
): string {
  const isMr = language === 'mr';
  const isHi = language === 'hi';
  if (doses.length === 0) {
    return isMr
      ? 'सध्या कोणतीही औषध स्मरणपत्रे तयार नाहीत. कृपया प्रथम डिस्चार्ज माहिती जोडा.'
      : isHi
      ? 'अभी कोई दवा रिमाइंडर शेड्यूल नहीं है। कृपया पहले डिस्चार्ज जानकारी जोड़ें।'
      : 'No daily medicine reminders are scheduled yet. Add or upload discharge details first.';
  }

  const taken = doses.filter((d) => d.status === 'TAKEN').length;
  const missed = doses.filter((d) => d.status === 'MISSED').length;
  const pending = doses.filter((d) => d.status === 'PENDING').length;

  const header = isMr
    ? `एकूण ${doses.length} औषधांपैकी ${taken} घेतली आहेत, ${pending} बाकी आहेत आणि ${missed} चुकली आहेत.`
    : isHi
    ? `कुल ${doses.length} दवाइयों में से ${taken} ली जा चुकी हैं, ${pending} बाकी हैं और ${missed} छूट गई हैं।`
    : `Out of ${doses.length} scheduled medicines, ${taken} taken, ${pending} upcoming, and ${missed} missed.`;

  const items = doses
    .slice(0, 8)
    .map(
      (d) =>
        `${d.medicationName} ${d.dosage} (${d.scheduledTime} ${localizeStatusBadge(
          d.slot,
          language
        )} — ${localizeStatusBadge(d.status, language)})`
    )
    .join(', ');

  const latestNotif = notifications[0]
    ? localizeMixedText(notifications[0].message, language)
    : '';

  return [header, items, latestNotif ? `${isMr ? 'सूचना' : isHi ? 'अलर्ट' : 'Latest alert'}: ${latestNotif}` : '']
    .filter(Boolean)
    .join(' ');
}

function buildWorkflowSpeech(
  workflows: DischargeWorkflowCase[],
  language: LanguageCode
): string {
  const isMr = language === 'mr';
  const isHi = language === 'hi';
  if (workflows.length === 0) {
    return isMr
      ? 'सध्या कोणताही डिस्चार्ज कार्यप्रवाह सक्रिय नाही.'
      : isHi
      ? 'अभी कोई डिस्चार्ज प्रक्रिया सक्रिय नहीं है।'
      : 'No discharge approval workflows are currently active.';
  }

  return workflows
    .slice(0, 3)
    .map((wf) => {
      const patient = localizePersonName(wf.patientName, language);
      const dept = localizeDepartment(wf.department, language);
      const status = localizeStatusBadge(wf.overallStatus, language);
      const current = wf.stages[wf.currentStageIndex];
      const stageLabel = current
        ? localizeWorkflowStage(current.stageId, current.label, language)
        : '';
      const roleLabel = current ? localizeRole(current.requiredRole, language) : '';

      return isMr
        ? `${patient} (${dept}) — स्थिती: ${status}. सध्याचा टप्पा: ${stageLabel} (जबाबदारी: ${roleLabel}).`
        : isHi
        ? `${patient} (${dept}) — स्थिति: ${status}. वर्तमान चरण: ${stageLabel} (भूमिका: ${roleLabel}).`
        : `${patient} (${dept}) — Status: ${status}. Current stage: ${stageLabel} (${roleLabel}).`;
    })
    .join(' ');
}

function buildCareSpeech(
  profile: UserProfile | null,
  appointments: AppointmentRecord[],
  updates: RecoveryUpdateRecord[],
  language: LanguageCode
): string {
  const isMr = language === 'mr';
  const isHi = language === 'hi';
  const parts: string[] = [];

  const emergName = localizePersonName(
    profile?.emergencyContactName ?? 'Priya Kulkarni',
    language
  );
  const emergPhone = profile?.emergencyContactPhone ?? profile?.caregiverPhone ?? '+919800000002';
  parts.push(
    isMr
      ? `आपत्कालीन संपर्क: ${emergName}, फोन ${emergPhone}, आणि हॉस्पिटल हेल्पलाइन १०८.`
      : isHi
      ? `आपातकालीन संपर्क: ${emergName}, नंबर ${emergPhone}, और अस्पताल हेल्पलाइन 108.`
      : `Emergency contact: ${emergName} at ${emergPhone}, Hospital helpline 108.`
  );

  if (appointments.length > 0) {
    const apptsText = appointments
      .slice(0, 3)
      .map(
        (a) =>
          `${localizePersonName(a.doctorName, language)} (${localizeDepartment(
            a.department,
            language
          )}) — ${a.scheduledAt.slice(0, 10)}, ${localizeStatusBadge(a.status, language)}`
      )
      .join('; ');
    parts.push(
      `${isMr ? 'पुढील तपासणी भेटी' : isHi ? 'फॉलो-अप अपॉइंटमेंट' : 'Appointments'}: ${apptsText}.`
    );
  }

  if (updates.length > 0) {
    const u = updates[0];
    parts.push(
      `${isMr ? 'ताजी प्रकृती नोंद' : isHi ? 'नवीनतम रिकवरी स्थिति' : 'Latest recovery check-in'}: ${localizeStatusBadge(
        u.symptomStatus,
        language
      )}, ${isMr ? 'वेदना' : isHi ? 'दर्द' : 'Pain'} ${u.painLevel}/10${
        u.bpReading ? `, BP ${u.bpReading}` : ''
      }. ${u.notes}`
    );
  }

  return parts.join(' ');
}

function buildClinicAnalyticsSpeech(
  clinic: ClinicDashboardData | null,
  analytics: AnalyticsData | null,
  language: LanguageCode
): string {
  const isMr = language === 'mr';
  const isHi = language === 'hi';
  const parts: string[] = [];

  if (clinic) {
    parts.push(
      isMr
        ? `क्लिनिक डॅशबोर्ड: एकूण ${clinic.metrics.dischargedPatients} डिस्चार्ज रुग्ण, एकूण औषध पालन ${clinic.metrics.overallAdherencePercent} टक्के, चुकलेले डोस ${clinic.metrics.totalMissed}, आणि तपासणी बाकी असलेले अहवाल ${clinic.metrics.needsReviewCount}.`
        : isHi
        ? `क्लिनिक डैशबोर्ड: कुल ${clinic.metrics.dischargedPatients} डिस्चार्ज मरीज, कुल दवा अनुपालन ${clinic.metrics.overallAdherencePercent} प्रतिशत, छूटी खुराकें ${clinic.metrics.totalMissed}, और समीक्षा के लिए लंबित रिपोर्ट ${clinic.metrics.needsReviewCount}.`
        : `Clinic Dashboard: ${clinic.metrics.dischargedPatients} discharged patients, ${clinic.metrics.overallAdherencePercent}% adherence rate, ${clinic.metrics.totalMissed} missed doses, and ${clinic.metrics.needsReviewCount} reports awaiting doctor review.`
    );
  }

  if (analytics) {
    parts.push(
      isMr
        ? `विश्लेषण अहवाल: फॉलो-अप पूर्णता ${analytics.summaryStats.followUpCompletionPercent} टक्के, प्रलंबित मंजुरी ${analytics.summaryStats.pendingDischargeApprovals}, आणि रुग्ण समाधान ${analytics.summaryStats.averageSatisfactionRating} पैकी ५ स्टार.`
        : isHi
        ? `एनालिटिक्स रिपोर्ट: फॉलो-अप पूर्णता ${analytics.summaryStats.followUpCompletionPercent} प्रतिशत, लंबित स्वीकृतियाँ ${analytics.summaryStats.pendingDischargeApprovals}, और मरीज संतुष्टि ${analytics.summaryStats.averageSatisfactionRating} में से 5 स्टार।`
        : `Hospital Analytics: ${analytics.summaryStats.followUpCompletionPercent}% follow-up completion, ${analytics.summaryStats.pendingDischargeApprovals} pending discharge approvals, and ${analytics.summaryStats.averageSatisfactionRating} out of 5 patient satisfaction.`
    );
  }

  return (
    parts.join(' ') ||
    (isMr
      ? 'क्लिनिक आणि विश्लेषण माहिती सध्या लोड होत आहे.'
      : isHi
      ? 'क्लिनिक और एनालिटिक्स जानकारी उपलब्ध नहीं है।'
      : 'Clinic analytics details are unavailable for this role.')
  );
}

export function buildVoiceScriptForSection(
  target: VoiceTargetSection,
  ctx: VoiceLiveContext
): string {
  const {
    language,
    profile,
    summaries,
    doses,
    notifications,
    workflows,
    appointments,
    updates,
    clinicDashboard,
    analytics,
  } = ctx;
  const isMr = language === 'mr';
  const isHi = language === 'hi';

  if (target === 'plan') {
    return buildPlanSpeech(summaries[0], language);
  }
  if (target === 'reminders') {
    return buildRemindersSpeech(doses, notifications, language);
  }
  if (target === 'workflow') {
    return buildWorkflowSpeech(workflows, language);
  }
  if (target === 'care') {
    return buildCareSpeech(profile, appointments, updates, language);
  }
  if (target === 'analytics' || target === 'clinic') {
    return buildClinicAnalyticsSpeech(clinicDashboard, analytics, language);
  }
  if (target === 'documents') {
    const active = summaries[0];
    if (!active) return buildPlanSpeech(undefined, language);
    return isMr
      ? `अपलोड केलेले ${summaries.length} दस्तऐवज आहेत. सक्रिय फाइल: ${active.fileName}, स्कॅन स्पष्टता ${active.ocrConfidenceAvg ?? 95} टक्के. ${buildPlanSpeech(active, language)}`
      : isHi
      ? `${summaries.length} दस्तावेज़ अपलोड हैं। सक्रिय फ़ाइल: ${active.fileName}, स्कैन स्पष्टता ${active.ocrConfidenceAvg ?? 95} प्रतिशत। ${buildPlanSpeech(active, language)}`
      : `${summaries.length} documents uploaded. Active file: ${active.fileName} with ${active.ocrConfidenceAvg ?? 95}% scan clarity. ${buildPlanSpeech(active, language)}`;
  }

  // 'all' — comprehensive full-page narration tailored to user's role + live data
  const userName = localizePersonName(profile?.fullName ?? 'User', language);
  const roleLabel = localizeRole(profile?.role ?? 'patient', language);
  const intro = isMr
    ? `नमस्कार ${userName} (${roleLabel}). तुमच्या संपूर्ण डॅशबोर्डची माहिती वाचून दाखवत आहे.`
    : isHi
    ? `नमस्ते ${userName} (${roleLabel})। आपके पूरे डैशबोर्ड की पूरी जानकारी पढ़कर सुना रहे हैं।`
    : `Hello ${userName} (${roleLabel}). Reading your complete dashboard summary.`;

  const segments: string[] = [intro];
  if (profile?.role === 'clinic' || profile?.role === 'admin') {
    segments.push(buildClinicAnalyticsSpeech(clinicDashboard, analytics, language));
    segments.push(buildWorkflowSpeech(workflows, language));
    if (summaries[0]) segments.push(buildPlanSpeech(summaries[0], language));
  } else {
    segments.push(buildPlanSpeech(summaries[0], language));
    if (doses.length > 0) segments.push(buildRemindersSpeech(doses, notifications, language));
    if (appointments.length > 0 || updates.length > 0) {
      segments.push(buildCareSpeech(profile, appointments, updates, language));
    }
    if (workflows.length > 0) segments.push(buildWorkflowSpeech(workflows, language));
  }
  return segments.join(' ');
}
