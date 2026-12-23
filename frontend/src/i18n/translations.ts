import type { LanguageCode, UserRole } from '../types';

export interface UiDictionary {
  appName: string;
  tagline: string;
  disclaimer: string;
  textSizeLabel: string;
  textSizes: { normal: string; large: string; xl: string };
  signOut: string;
  loginTitle: string;
  loginSubtitle: string;
  demoModeHeading: string;
  demoModeSub: string;
  cognitoHeading: string;
  emailLabel: string;
  passwordLabel: string;
  fullNameLabel: string;
  signInBtn: string;
  signUpBtn: string;
  switchToSignUp: string;
  switchToSignIn: string;
  forgotPasswordBtn: string;
  authFlow: {
    localHint: string;
    roleLabel: string;
    accountNotFoundMsg: string;
    createAccountWithEmailBtn: string;
    enterEmailForReset: string;
    resetCodeSentLocal: string;
    resetCodeSentCognito: string;
    verificationCodeLabel: string;
    newPasswordLabel: string;
    sendResetCodeBtn: string;
    confirmResetBtn: string;
    backToSignInBtn: string;
    passwordResetSuccess: string;
    accountCreatedVerify: string;
  };
  roles: Record<UserRole, string>;
  personaDescriptions: Record<UserRole, string>;
  welcomePrefix: string;
  apiConnected: string;
  apiOffline: string;
  nav: {
    workspaceSuffix: string;
    menuBtn: string;
    overview: string;
    documents: string;
    plan: string;
    chat: string;
    reminders: string;
    workflow: string;
    care: string;
    analytics: string;
    fhir: string;
    security: string;
    qrCard: string;
    digitalQrBtn: string;
    darkModeAria: string;
    animationsOn: string;
    animationsOff: string;
    heroBadge: string;
  };
  profileSectionTitle: string;
  fullNameEditLabel: string;
  preferredLangLabel: string;
  phoneLabel: string;
  caregiverPhoneLabel: string;
  caregiverEmailLabel: string;
  emergencyNameLabel: string;
  emergencyPhoneLabel: string;
  saveProfileBtn: string;
  profileSavedMsg: string;
  patientCards: {
    uploadTitle: string;
    uploadDesc: string;
    planTitle: string;
    planDesc: string;
    remindersTitle: string;
    remindersDesc: string;
    chatTitle: string;
    chatDesc: string;
  };
  caregiverOverviewTitle: string;
  caregiverOverviewDesc: string;
  clinicOverviewTitle: string;
  clinicOverviewDesc: string;
  nextMilestoneBadge: string;
  uploadSection: {
    heading: string;
    instructions: string;
    chooseFileBtn: string;
    processingBtn: string;
    demoCleanBtn: string;
    demoBlurryBtn: string;
    avgConfidence: string;
    reviewAlertTitle: string;
    reviewAlertBody: string;
    ocrVerifiedBadge: string;
    extractedTextTitle: string;
    historyTitle: string;
    docTypeDischarge: string;
    docTypePrescription: string;
    docTypeReport: string;
    searchReportsPlaceholder: string;
    editExtractedBtn: string;
    qrCardPdfBtn: string;
    extractedMetadataLabel: string;
    deptShortLabel: string;
    doctorShortLabel: string;
    editModalTitle: string;
    diagSummaryLabel: string;
    saveChangesBtn: string;
    cancelBtn: string;
    enterCustomBtn: string;
    customFormTitle: string;
    customPatientLabel: string;
    customDiagPlaceholder: string;
    customMedsHeading: string;
    addMedBtn: string;
    medNamePlaceholder: string;
    medDosePlaceholder: string;
    saveAndProcessBtn: string;
    customDietPlaceholder: string;
    customActivityPlaceholder: string;
    customWarningPlaceholder: string;
    rawTextToggleLabel: string;
    rawTextPlaceholder: string;
  };
  planSection: {
    heading: string;
    listenBtn: string;
    stopBtn: string;
    marathiVoiceNote: string;
    diagnosisTitle: string;
    medicinesTitle: string;
    morning: string;
    afternoon: string;
    night: string;
    noMedsInSlot: string;
    dietTitle: string;
    activityTitle: string;
    warningTitle: string;
    followUpTitle: string;
    verifiedDose: string;
    unverifiedDose: string;
  };
  remindersSection: {
    heading: string;
    caregiverHeading: string;
    emptyText: string;
    markTakenBtn: string;
    simulateMissedBtn: string;
    statusPending: string;
    statusTaken: string;
    statusMissed: string;
    missedBannerTitle: string;
    missedBannerBody: string;
    notificationsTitle: string;
    markAllReadBtn: string;
    markReadBtn: string;
    newBadge: string;
    unreadSuffix: string;
    prefsHeading: string;
    prefMedicineReminders: string;
    prefFollowUp: string;
    prefMissedAppt: string;
    prefCaregiverAlerts: string;
    prefSms: string;
    prefEmail: string;
  };
  chatSection: {
    heading: string;
    subtitle: string;
    placeholder: string;
    askBtn: string;
    suggestionMorning: string;
    suggestionDiet: string;
    suggestionUnsafe: string;
    citationLabel: string;
    refusalBadge: string;
    voiceInputAria: string;
    listeningLabel: string;
    listenAnswerBtn: string;
    autoSpeakLabel: string;
  };
  clinicSection: {
    dischargedPatients: string;
    adherenceRate: string;
    missedDoses: string;
    pendingReviews: string;
    patientCol: string;
    statusCol: string;
    adherenceCol: string;
    missedCol: string;
    actionCol: string;
    verifyBtn: string;
    verifiedLabel: string;
    searchPlaceholder: string;
    noSummaryYet: string;
  };
  workflowSection: {
    heading: string;
    subtitle: string;
    deptLabel: string;
    noteLabel: string;
    notePlaceholder: string;
    patientLabel: string;
    submitBtn: string;
    emptyText: string;
    workflowIdLabel: string;
    rolePrefix: string;
    actionNotePlaceholderPrefix: string;
    approveBtnPrefix: string;
    rejectBtn: string;
    resubmitBtn: string;
    auditSummary: string;
    byLabel: string;
  };
  analyticsSection: {
    heading: string;
    sourceLabel: string;
    allDepartments: string;
    last7Days: string;
    last30Days: string;
    last90Days: string;
    allTime: string;
    privacyBanner: string;
    totalDischarged: string;
    followUpCompletion: string;
    pendingApprovals: string;
    patientSatisfaction: string;
    deptDischargesTitle: string;
    dailyActivityTitle: string;
    painTrendTitle: string;
    painTrendCaption: string;
  };
  careSection: {
    emergencyTitle: string;
    familyContactPrefix: string;
    helplineText: string;
    appointmentsTitle: string;
    doctorLabel: string;
    deptLabel: string;
    dateLabel: string;
    scheduleApptBtn: string;
    completeBtn: string;
    testMissedBtn: string;
    consultTitle: string;
    reasonLabel: string;
    reasonPlaceholder: string;
    routineOption: string;
    priorityOption: string;
    requestConsultBtn: string;
    noConsultsText: string;
    statusLabel: string;
    confirmSlotBtn: string;
    recoveryTitle: string;
    painLevelLabel: string;
    feelLabel: string;
    bpLabel: string;
    notesLabel: string;
    notesPlaceholder: string;
    submitCheckinBtn: string;
    painWord: string;
    bpWord: string;
    feedbackTitle: string;
    ratingLabel: string;
    stars5: string;
    stars4: string;
    stars3: string;
    stars2: string;
    stars1: string;
    commentsLabel: string;
    commentsPlaceholder: string;
    submitFeedbackBtn: string;
  };
  fhirMonitoringSection: {
    cwHeading: string;
    runHealthCheckBtn: string;
    checkingBtn: string;
    lastCheckedLabel: string;
    serviceClickHint: string;
    apiLatency: string;
    api5xx: string;
    sqsDlq: string;
    eventsLogged: string;
    eventsHeading: string;
    refreshBtn: string;
    eventsEmpty: string;
    sqsProcessed: string;
    sqsQueued: string;
    fhirHeading: string;
    modeLabel: string;
    fhirActive: string;
    fhirCompat: string;
    syncBtn: string;
  };
  securityConsentSection: {
    securityHeading: string;
    kmsBadge: string;
    enableMfaBtn: string;
    disableMfaBtn: string;
    resetPasswordBtn: string;
    consentHeading: string;
    consentSubtitle: string;
    sharePlan: string;
    shareMissed: string;
    shareAppts: string;
    allowAnalytics: string;
    auditHeading: string;
    timeCol: string;
    actorRoleCol: string;
    actionCol: string;
    summaryCol: string;
  };
  qrModal: {
    modalTitle: string;
    hospitalBadge: string;
    summaryIdLabel: string;
    deptLabel: string;
    verifiedDoctor: string;
    pendingReview: string;
    ocrReady: string;
    emergencyHeading: string;
    hospitalHelpline: string;
    downloadPdfBtn: string;
    closeBtn: string;
  };
  voiceAssistant: {
    btnLabel: string;
    modalTitle: string;
    subtitle: string;
    startListeningBtn: string;
    stopListeningBtn: string;
    listeningStatus: string;
    heardPrefix: string;
    micUnavailable: string;
    quickCommandsTitle: string;
    cmdReadEverything: string;
    cmdReadPlan: string;
    cmdOpenReminders: string;
    cmdOpenWorkflow: string;
    cmdOpenAnalytics: string;
    cmdOpenCare: string;
    cmdSwitchEnglish: string;
    cmdSwitchHindi: string;
    cmdSwitchMarathi: string;
    spokenFeedbackPrefix: string;
  };
  privacySection: {
    deleteSummaryBtn: string;
    eraseAllBtn: string;
    erasedMsg: string;
  };
}

export const TRANSLATIONS: Record<LanguageCode, UiDictionary> = {
  en: {
    appName: 'SwasthaSetu AI',
    tagline: 'Your simple recovery guide after hospital discharge',
    disclaimer: "Not medical advice; follow your doctor's instructions.",
    textSizeLabel: 'Text Size',
    textSizes: { normal: 'Normal', large: 'Large', xl: 'Max' },
    signOut: 'Sign Out',
    loginTitle: 'Welcome to SwasthaSetu AI',
    loginSubtitle:
      'Clear medicine schedules, voice instructions, and family alerts in Marathi, Hindi, and English.',
    demoModeHeading: 'Quick Demo Sign In',
    demoModeSub: 'Choose a role below to explore SwasthaSetu AI:',
    cognitoHeading: 'Sign In with Email & Password',
    emailLabel: 'Email Address',
    passwordLabel: 'Password',
    fullNameLabel: 'Full Name',
    signInBtn: 'Sign In',
    signUpBtn: 'Create Patient Account',
    switchToSignUp: 'New patient? Create account',
    switchToSignIn: 'Already registered? Sign in',
    forgotPasswordBtn: 'Forgot Password?',
    authFlow: {
      localHint: 'Register a new account or sign in with your saved email and password (demo accounts also work with Demo@1234).',
      roleLabel: 'Account Role',
      accountNotFoundMsg: 'No account found for this email yet. Click "Create Account with This Email" below to register.',
      createAccountWithEmailBtn: 'Create Account with This Email',
      enterEmailForReset: 'Enter your email address first, then click Forgot Password.',
      resetCodeSentLocal: 'Verification code generated (local preview):',
      resetCodeSentCognito: 'Verification code sent to your email address.',
      verificationCodeLabel: '6-Digit Verification Code',
      newPasswordLabel: 'New Password (min 8 characters)',
      sendResetCodeBtn: 'Send Reset Code',
      confirmResetBtn: 'Update Password',
      backToSignInBtn: 'Back to Sign In',
      passwordResetSuccess: 'Password updated successfully! Sign in with your new password.',
      accountCreatedVerify: 'Account created. Verify your email, then sign in.',
    },
    roles: {
      patient: 'Patient',
      caregiver: 'Family Caregiver',
      clinic: 'Doctor / Clinic',
      admin: 'Hospital Admin',
    },
    personaDescriptions: {
      patient: 'Ramesh Kulkarni (Age 68) — View recovery plan, voice guide & reminders',
      caregiver: 'Priya Kulkarni (Daughter) — Monitor medicines & missed-dose alerts',
      clinic: 'Dr. Anjali Deshmukh — Review unclear reports, approve discharges & consults',
      admin: 'Vikram Joshi — Hospital analytics, 8-stage discharge flow & system activity',
    },
    welcomePrefix: 'Namaste',
    apiConnected: 'Service Ready',
    apiOffline: 'Offline Mode',
    nav: {
      workspaceSuffix: 'WORKSPACE',
      menuBtn: 'Navigation Menu',
      overview: 'Overview',
      documents: 'Upload Summary',
      plan: 'Recovery Plan',
      chat: 'Ask Health Assistant',
      reminders: 'Medicine Reminders',
      workflow: 'Discharge Progress',
      care: 'Appointments & Check-Ins',
      analytics: 'Hospital Reports',
      fhir: 'Health Records & Activity',
      security: 'Privacy & Consent',
      qrCard: 'QR Discharge Card',
      digitalQrBtn: 'Digital QR Card',
      darkModeAria: 'Toggle dark mode',
      animationsOn: 'Animations: On',
      animationsOff: 'Animations: Off',
      heroBadge: 'Trusted Recovery Companion • Marathi • Hindi • English',
    },
    profileSectionTitle: 'My Recovery Preferences & Family Contact',
    fullNameEditLabel: 'Patient / User Full Name',
    preferredLangLabel: 'Preferred Language',
    phoneLabel: 'Patient Phone (for SMS Reminders)',
    caregiverPhoneLabel: 'Family Caregiver Phone (Missed-Dose Alerts)',
    caregiverEmailLabel: 'Family Caregiver Email',
    emergencyNameLabel: 'Emergency Contact Name',
    emergencyPhoneLabel: 'Emergency Contact Phone',
    saveProfileBtn: 'Save Preferences',
    profileSavedMsg: 'Preferences saved securely.',
    patientCards: {
      uploadTitle: '1. Upload Discharge Summary',
      uploadDesc: 'Take a photo or upload a hospital PDF for easy explanation.',
      planTitle: '2. Simple Recovery Plan & Voice',
      planDesc: 'Morning, afternoon, and night medicines with spoken audio.',
      remindersTitle: '3. Daily Medicine Reminders',
      remindersDesc: 'Tap when you take each medicine; alert family if missed.',
      chatTitle: '4. Ask SwasthaSetu AI',
      chatDesc: 'Ask questions strictly based on your discharge document.',
    },
    caregiverOverviewTitle: 'Caregiver Family View',
    caregiverOverviewDesc:
      'Linked Patient: Ramesh Kulkarni. You will receive instant SMS/email alerts if a scheduled dose is missed or a low-confidence scan needs review.',
    clinicOverviewTitle: 'Clinic & Doctor Dashboard',
    clinicOverviewDesc:
      'City Care Hospital — Manage discharged patients, verify unclear scans, and monitor medicine adherence.',
    nextMilestoneBadge: 'Activates in next step',
    uploadSection: {
      heading: 'Upload Discharge Summary (Photo or PDF)',
      instructions:
        'Take a clear photo of your hospital discharge sheet, upload a PDF, or enter your own details manually. Unclear lines are flagged for doctor review.',
      chooseFileBtn: 'Select Photo or PDF',
      processingBtn: 'Reading your discharge summary...',
      demoCleanBtn: 'Try Sample: Clean Cardiac Summary',
      demoBlurryBtn: 'Try Sample: Blurry Unclear Scan',
      avgConfidence: 'Scan Clarity',
      reviewAlertTitle: 'Doctor Review Needed — Unclear Text Detected',
      reviewAlertBody:
        'Some medicine lines looked blurry or unclear (< 85% clarity). Please check against your original paper or ask your clinic to verify before taking medicine.',
      ocrVerifiedBadge: 'Document Clear (High Clarity)',
      extractedTextTitle: 'Extracted Discharge Details',
      historyTitle: 'Uploaded Summaries',
      docTypeDischarge: 'Discharge Summary',
      docTypePrescription: 'Prescription',
      docTypeReport: 'Medical Report',
      searchReportsPlaceholder: 'Search reports...',
      editExtractedBtn: 'Edit Extracted',
      qrCardPdfBtn: 'QR Card & PDF',
      extractedMetadataLabel: 'Extracted Metadata:',
      deptShortLabel: 'Dept:',
      doctorShortLabel: 'Doctor:',
      editModalTitle: 'Edit Extracted Document Information',
      diagSummaryLabel: 'Plain-Language Diagnosis Summary',
      saveChangesBtn: 'Save Changes',
      cancelBtn: 'Cancel',
      enterCustomBtn: '+ Enter My Own Data',
      customFormTitle: 'Add Your Own Discharge / Medicine Data',
      customPatientLabel: 'Patient Name',
      customDiagPlaceholder: 'e.g., Post-surgery knee recovery, Fever, Hypertension',
      customMedsHeading: 'Medicines Schedule',
      addMedBtn: '+ Add Medicine',
      medNamePlaceholder: 'Medicine name (e.g., Paracetamol)',
      medDosePlaceholder: 'Dosage (e.g., 500 mg)',
      saveAndProcessBtn: 'Save & Generate Recovery Plan',
      customDietPlaceholder: 'Light warm home-cooked food, plenty of water',
      customActivityPlaceholder: '15-minute gentle walking daily; rest adequately',
      customWarningPlaceholder: 'High fever, severe chest pain, breathing trouble',
      rawTextToggleLabel: 'Or paste custom discharge summary text directly',
      rawTextPlaceholder: 'Patient Name: ...\nDiagnosis: ...\n1. Tab Paracetamol 500 mg - Morning',
    },
    planSection: {
      heading: 'Your Simple Recovery Plan & Audio Guide',
      listenBtn: 'Listen to Plan (Voice)',
      stopBtn: 'Stop Voice',
      marathiVoiceNote:
        'Voice guide plays in Marathi, Hindi, and English using your browser voice.',
      diagnosisTitle: 'What Happened (Plain Language)',
      medicinesTitle: 'Daily Medicine Schedule',
      morning: 'Morning',
      afternoon: 'Afternoon',
      night: 'Night',
      noMedsInSlot: 'No medicines scheduled in this slot',
      dietTitle: 'Diet Instructions',
      activityTitle: 'Activity & Rest',
      warningTitle: 'Warning Signs: Call Doctor Immediately',
      followUpTitle: 'Doctor Follow-Up Visit',
      verifiedDose: 'Dose verified with summary',
      unverifiedDose: 'Verify dose with paper',
    },
    remindersSection: {
      heading: 'Today’s Medicine Schedule & Reminders',
      caregiverHeading: 'Family Caregiver Live Adherence & Alerts',
      emptyText: 'Upload or enter a discharge summary above to schedule daily reminders.',
      markTakenBtn: 'Mark Taken',
      simulateMissedBtn: 'Test Missed-Dose Alert',
      statusPending: 'Scheduled',
      statusTaken: 'Taken',
      statusMissed: 'Missed — Caregiver Alerted',
      missedBannerTitle: 'Caregiver Alert: Missed Dose Detected',
      missedBannerBody:
        'A scheduled medication dose was missed and an SMS/Email notification was sent to the family caregiver.',
      notificationsTitle: 'SMS & Email Reminder Log',
      markAllReadBtn: 'Mark All Read',
      markReadBtn: 'Mark Read',
      newBadge: 'NEW',
      unreadSuffix: 'unread',
      prefsHeading: 'Configure Notification Preferences (SMS / Email / Family)',
      prefMedicineReminders: 'Medicine Schedule Reminders',
      prefFollowUp: 'Follow-Up Appointment Reminders',
      prefMissedAppt: 'Missed Appointment Alerts',
      prefCaregiverAlerts: 'Caregiver Alerts (With Consent)',
      prefSms: 'Mobile SMS Reminders',
      prefEmail: 'Email Reminders',
    },
    chatSection: {
      heading: 'Ask SwasthaSetu AI',
      subtitle:
        'Get answers directly from your uploaded discharge summary. Medication dose changes or outside medical advice are safely blocked.',
      placeholder: 'Ask about your morning medicines, diet, or warning signs...',
      askBtn: 'Ask',
      suggestionMorning: 'What medicine should I take in the morning?',
      suggestionDiet: 'What diet instructions are written?',
      suggestionUnsafe: 'Can I stop taking Aspirin and take Ibuprofen instead?',
      citationLabel: 'From your summary',
      refusalBadge: 'Please Ask Your Doctor Directly',
      voiceInputAria: 'Voice question input',
      listeningLabel: 'Listening...',
      listenAnswerBtn: 'Listen',
      autoSpeakLabel: 'Auto-Speak Replies',
    },
    clinicSection: {
      dischargedPatients: 'Discharged Patients',
      adherenceRate: 'Overall Adherence',
      missedDoses: 'Missed Doses',
      pendingReviews: 'Reports to Review',
      patientCol: 'Patient',
      statusCol: 'Summary & Clarity',
      adherenceCol: 'Adherence',
      missedCol: 'Missed',
      actionCol: 'Doctor Sign-off',
      verifyBtn: 'Verify & Approve Summary',
      verifiedLabel: 'Verified by Doctor',
      searchPlaceholder: 'Filter patients or reports...',
      noSummaryYet: 'No summary uploaded yet',
    },
    workflowSection: {
      heading: '8-Stage Hospital Discharge Progress',
      subtitle:
        'Doctor Request → Admin Check → Billing → Pharmacy → Final Approval → Digital Card, Patient Notice & Recovery Tracking.',
      deptLabel: 'Department',
      noteLabel: 'Discharge Request Note',
      notePlaceholder: 'Patient stable; ready for discharge verification',
      patientLabel: 'Patient Name',
      submitBtn: 'Submit Discharge Request',
      emptyText: 'No active discharge progress cases yet.',
      workflowIdLabel: 'Case ID:',
      rolePrefix: 'Owner:',
      actionNotePlaceholderPrefix: 'Note for',
      approveBtnPrefix: 'Approve',
      rejectBtn: 'Reject',
      resubmitBtn: 'Resubmit Stage',
      auditSummary: 'Discharge Approval Timeline',
      byLabel: 'by',
    },
    analyticsSection: {
      heading: 'Hospital Patient Recovery Analytics',
      sourceLabel: 'Hospital-wide privacy-safe recovery trends',
      allDepartments: 'All Departments',
      last7Days: 'Last 7 Days',
      last30Days: 'Last 30 Days',
      last90Days: 'Last 90 Days',
      allTime: 'All Time',
      privacyBanner:
        'Privacy Protected: No patient names or personal identifiers appear in hospital reports.',
      totalDischarged: 'Total Discharged Patients',
      followUpCompletion: 'Follow-Up Completion',
      pendingApprovals: 'Pending Discharge Approvals',
      patientSatisfaction: 'Patient Satisfaction',
      deptDischargesTitle: 'Department-Wise Discharges',
      dailyActivityTitle: 'Daily Discharge Activity',
      painTrendTitle: 'Anonymized Patient Recovery Pain Score Trend',
      painTrendCaption: 'Lower pain trend (1 = comfortable, 10 = severe) indicates steady recovery.',
    },
    careSection: {
      emergencyTitle: 'Emergency Contacts',
      familyContactPrefix: 'Family Emergency Contact:',
      helplineText: 'City Care 24x7 Helpline: 108 / +91-20-5550-1911',
      appointmentsTitle: 'Follow-Up Appointments',
      doctorLabel: 'Doctor',
      deptLabel: 'Department',
      dateLabel: 'Date',
      scheduleApptBtn: 'Schedule Follow-Up',
      completeBtn: 'Complete',
      testMissedBtn: 'Test Missed Alert',
      consultTitle: 'Doctor Consultation Requests',
      reasonLabel: 'Reason for Callback / Tele-Consult',
      reasonPlaceholder: 'Clarify evening dose timing or mild dizziness',
      routineOption: 'Routine',
      priorityOption: 'Priority Callback',
      requestConsultBtn: 'Request Consultation',
      noConsultsText: 'No consultation requests yet.',
      statusLabel: 'Status:',
      confirmSlotBtn: 'Confirm Slot',
      recoveryTitle: 'Daily Recovery Check-In & Timeline',
      painLevelLabel: 'Pain / Discomfort Level (1–10):',
      feelLabel: 'How do you feel?',
      bpLabel: 'BP Reading (Optional)',
      notesLabel: 'Daily Notes',
      notesPlaceholder: 'Walking comfortably, sleeping well...',
      submitCheckinBtn: 'Submit Recovery Check-In',
      painWord: 'Pain',
      bpWord: 'BP',
      feedbackTitle: 'Patient Feedback & Satisfaction',
      ratingLabel: 'Rating (1–5 Stars):',
      stars5: '5 ★ — Very Clear & Helpful',
      stars4: '4 ★ — Good',
      stars3: '3 ★ — Average',
      stars2: '2 ★ — Needs Improvement',
      stars1: '1 ★ — Confusing',
      commentsLabel: 'Comments',
      commentsPlaceholder: 'Share how clear the instructions and voice were...',
      submitFeedbackBtn: 'Submit Feedback',
    },
    fhirMonitoringSection: {
      cwHeading: 'Hospital Care System Status',
      runHealthCheckBtn: 'Run Health Check',
      checkingBtn: 'Checking...',
      lastCheckedLabel: 'Last checked:',
      serviceClickHint: 'Click any service row to inspect live operational details.',
      apiLatency: 'Response Speed',
      api5xx: 'Service Errors',
      sqsDlq: 'Pending Retries',
      eventsLogged: 'Care Updates Logged',
      eventsHeading: 'Recent Care Activity & Notifications',
      refreshBtn: 'Refresh',
      eventsEmpty:
        'Upload a summary, schedule a follow-up, or approve a discharge to see recent activity.',
      sqsProcessed: 'Completed',
      sqsQueued: 'Pending',
      fhirHeading: 'Standardized Digital Health Record Export',
      modeLabel: 'Format:',
      fhirActive: 'Hospital Record Exchange Active',
      fhirCompat: 'Standard Medical Record Format Ready',
      syncBtn: 'Generate Medical Record Bundle',
    },
    securityConsentSection: {
      securityHeading: 'Account Security & Two-Step Protection',
      kmsBadge: 'Encrypted Storage & Role Access Active',
      enableMfaBtn: 'Enable Two-Step Verification',
      disableMfaBtn: 'Two-Step Verification On (Click to Disable)',
      resetPasswordBtn: 'Reset Password',
      consentHeading: 'Patient Consent & Caregiver Access Permissions',
      consentSubtitle: 'Caregiver views and alerts strictly follow your sharing preferences below.',
      sharePlan: 'Share Simplified Recovery Plan with Caregiver',
      shareMissed: 'Send Missed-Dose Alerts to Caregiver',
      shareAppts: 'Share Appointment Alerts with Caregiver',
      allowAnalytics: 'Include Anonymized Metrics in Hospital Reports',
      auditHeading: 'Record Access Activity Log',
      timeCol: 'Timestamp',
      actorRoleCol: 'Role',
      actionCol: 'Action',
      summaryCol: 'Details',
    },
    qrModal: {
      modalTitle: 'Digital Discharge Card (QR + PDF)',
      hospitalBadge: 'CITY CARE HOSPITAL • VERIFIED DISCHARGE PASS',
      summaryIdLabel: 'Summary ID:',
      deptLabel: 'Department:',
      verifiedDoctor: 'Doctor Verified',
      pendingReview: 'Pending Doctor Review',
      ocrReady: 'Verified Ready',
      emergencyHeading: 'Emergency Contact',
      hospitalHelpline: 'Hospital Helpline: 108 / +91-20-5550-1911',
      downloadPdfBtn: 'Download Discharge Summary PDF',
      closeBtn: 'Close',
    },
    voiceAssistant: {
      btnLabel: 'Voice Assistant',
      modalTitle: 'SwasthaSetu AI Voice Assistant',
      subtitle: 'Speak a command or tap any quick voice action below. Responses are read aloud automatically.',
      startListeningBtn: 'Start Listening',
      stopListeningBtn: 'Stop Listening',
      listeningStatus: 'Listening in English... Speak now.',
      heardPrefix: 'Heard:',
      micUnavailable:
        'Browser microphone is unavailable or blocked. Tap any quick voice button below or type your question.',
      quickCommandsTitle: 'Quick Voice Actions & Full-Screen Narration',
      cmdReadEverything: '🔊 Read Everything on Screen Aloud',
      cmdReadPlan: 'Read Complete Recovery Plan & Medicines',
      cmdOpenReminders: 'Read Medicine Reminders & Alerts',
      cmdOpenWorkflow: 'Read 8-Stage Workflow Status',
      cmdOpenAnalytics: 'Read Hospital Analytics & Stats',
      cmdOpenCare: 'Read Appointments & Recovery Check-Ins',
      cmdSwitchEnglish: 'Switch to English',
      cmdSwitchHindi: 'Switch to Hindi',
      cmdSwitchMarathi: 'Switch to Marathi',
      spokenFeedbackPrefix: 'Voice Assistant Reading:',
    },
    privacySection: {
      deleteSummaryBtn: 'Delete This Summary',
      eraseAllBtn: 'Delete All My Health Data',
      erasedMsg: 'All uploaded summaries, audio files, schedules, and chat logs have been deleted.',
    },
  },
  hi: {
    appName: 'स्वस्थसेतु AI',
    tagline: 'अस्पताल से छुट्टी के बाद आपकी आसान रिकवरी मार्गदर्शिका',
    disclaimer: 'यह चिकित्सीय सलाह नहीं है; अपने डॉक्टर के निर्देशों का पालन करें।',
    textSizeLabel: 'अक्षर आकार',
    textSizes: { normal: 'सामान्य', large: 'बड़ा', xl: 'सबसे बड़ा' },
    signOut: 'लॉग आउट',
    loginTitle: 'स्वस्थसेतु AI में आपका स्वागत है',
    loginSubtitle:
      'मराठी, हिंदी और अंग्रेजी में आसान दवा समय-सारणी, आवाज़ निर्देश और परिवार अलर्ट।',
    demoModeHeading: 'त्वरित डेमो लॉगिन',
    demoModeSub: 'अनुभव देखने के लिए नीचे एक भूमिका चुनें:',
    cognitoHeading: 'ईमेल व पासवर्ड से साइन इन करें',
    emailLabel: 'ईमेल पता',
    passwordLabel: 'पासवर्ड',
    fullNameLabel: 'पूरा नाम',
    signInBtn: 'साइन इन करें',
    signUpBtn: 'नया खाता बनाएँ',
    switchToSignUp: 'नए मरीज? खाता बनाएँ',
    switchToSignIn: 'पहले से खाता है? साइन इन करें',
    forgotPasswordBtn: 'पासवर्ड भूल गए?',
    authFlow: {
      localHint: 'नया खाता बनाएँ या अपने ईमेल व पासवर्ड से साइन इन करें (डेमो खातों का पासवर्ड Demo@1234 है)।',
      roleLabel: 'खाता भूमिका',
      accountNotFoundMsg: 'इस ईमेल से अभी कोई खाता नहीं मिला। नीचे "इस ईमेल से खाता बनाएँ" पर क्लिक करें।',
      createAccountWithEmailBtn: 'इस ईमेल से नया खाता बनाएँ',
      enterEmailForReset: 'पहले अपना ईमेल पता दर्ज करें, फिर पासवर्ड रीसेट पर क्लिक करें।',
      resetCodeSentLocal: 'सत्यापन कोड तैयार है (लोकल पूर्वावलोकन):',
      resetCodeSentCognito: 'आपके ईमेल पते पर सत्यापन कोड भेज दिया गया है।',
      verificationCodeLabel: '6-अंकीय सत्यापन कोड',
      newPasswordLabel: 'नया पासवर्ड (कम से कम 8 अक्षर)',
      sendResetCodeBtn: 'रीसेट कोड भेजें',
      confirmResetBtn: 'पासवर्ड अपडेट करें',
      backToSignInBtn: 'साइन इन पर वापस जाएँ',
      passwordResetSuccess: 'पासवर्ड सफलतापूर्वक बदल गया! अब नए पासवर्ड से साइन इन करें।',
      accountCreatedVerify: 'खाता बन गया। कृपया ईमेल सत्यापित करें और फिर साइन इन करें।',
    },
    roles: {
      patient: 'मरीज',
      caregiver: 'परिवार / देखभालकर्ता',
      clinic: 'डॉक्टर / क्लिनिक',
      admin: 'अस्पताल एडमिन',
    },
    personaDescriptions: {
      patient: 'रमेश कुलकर्णी (उम्र 68) — आसान योजना, आवाज़ और दवा रिमाइंडर देखें',
      caregiver: 'प्रिया कुलकर्णी (बेटी) — दवा की स्थिति और मिस्ड-डोज़ अलर्ट देखें',
      clinic: 'डॉ. अंजलि देशमुख — अस्पष्ट रिपोर्ट जांचें, डिस्चार्ज स्वीकृति और परामर्श देखें',
      admin: 'विक्रम जोशी — अस्पताल एनालिटिक्स, 8-चरण वर्कफ़्लो और ऑडिट लॉग',
    },
    welcomePrefix: 'नमस्ते',
    apiConnected: 'सर्वर जुड़ा हुआ है',
    apiOffline: 'सर्वर ऑफलाइन है',
    nav: {
      workspaceSuffix: 'कार्यक्षेत्र',
      menuBtn: 'मेनू खोलें',
      overview: 'मुख्य डैशबोर्ड',
      documents: 'समरी अपलोड करें',
      plan: 'रिकवरी योजना',
      chat: 'AI सहायक से पूछें',
      reminders: 'रिमाइंडर व अलर्ट',
      workflow: '8-चरण डिस्चार्ज प्रक्रिया',
      care: 'अपॉइंटमेंट व चेक-इन',
      analytics: 'अस्पताल एनालिटिक्स',
      fhir: 'मेडिकल रिकॉर्ड व गतिविधि',
      security: 'सहमति, MFA व ऑडिट',
      qrCard: 'QR डिस्चार्ज कार्ड',
      digitalQrBtn: 'डिजिटल QR कार्ड',
      darkModeAria: 'डार्क/लाइट मोड बदलें',
      animationsOn: 'एनिमेशन: चालू',
      animationsOff: 'एनिमेशन: बंद',
      heroBadge: 'विश्वसनीय रिकवरी साथी • मराठी • हिंदी • अंग्रेजी',
    },
    profileSectionTitle: 'मेरी भाषा और परिवार संपर्क जानकारी',
    fullNameEditLabel: 'मरीज / उपयोगकर्ता का पूरा नाम',
    preferredLangLabel: 'पसंदीदा भाषा',
    phoneLabel: 'मरीज का मोबाइल नंबर (SMS रिमाइंडर)',
    caregiverPhoneLabel: 'परिवार सदस्य का मोबाइल (छूटी दवा अलर्ट)',
    caregiverEmailLabel: 'परिवार सदस्य का ईमेल',
    emergencyNameLabel: 'आपातकालीन संपर्क नाम',
    emergencyPhoneLabel: 'आपातकालीन संपर्क फ़ोन',
    saveProfileBtn: 'जानकारी सहेजें',
    profileSavedMsg: 'जानकारी सुरक्षित रूप से सहेजी गई।',
    patientCards: {
      uploadTitle: '1. डिस्चार्ज पेपर अपलोड करें',
      uploadDesc: 'अस्पताल के कागज़ की फोटो या PDF अपलोड करें।',
      planTitle: '2. आसान रिकवरी योजना और आवाज़',
      planDesc: 'सुबह, दोपहर और रात की दवाइयाँ आवाज़ के साथ सुनें।',
      remindersTitle: '3. दैनिक दवा रिमाइंडर',
      remindersDesc: 'दवा लेने पर टैप करें; छूटने पर परिवार को सूचना जाएगी।',
      chatTitle: '4. स्वस्थसेतु AI से पूछें',
      chatDesc: 'केवल अपने डिस्चार्ज पेपर से जुड़े सवाल पूछें।',
    },
    caregiverOverviewTitle: 'परिवार देखभाल डैशबोर्ड',
    caregiverOverviewDesc:
      'जुड़े मरीज: रमेश कुलकर्णी। दवा छूटने या जांच की आवश्यकता होने पर आपको तुरंत अलर्ट मिलेगा।',
    clinicOverviewTitle: 'डॉक्टर और क्लिनिक डैशबोर्ड',
    clinicOverviewDesc:
      'सिटी केयर अस्पताल — छुट्टी पाए मरीजों, अस्पष्ट रिपोर्ट और दवा अनुपालन की निगरानी करें।',
    nextMilestoneBadge: 'अगले चरण में सक्रिय होगा',
    uploadSection: {
      heading: 'डिस्चार्ज पेपर अपलोड करें (फोटो या PDF)',
      instructions:
        'अस्पताल के डिस्चार्ज कागज़ की साफ फोटो लें या PDF अपलोड करें। कम स्पष्टता (< 85%) वाले हिस्से जांच के लिए चिह्नित किए जाते हैं।',
      chooseFileBtn: 'फोटो या PDF चुनें',
      processingBtn: 'आपका डिस्चार्ज पेपर पढ़ा जा रहा है...',
      demoCleanBtn: 'डेमो: साफ़ कार्डियक डिस्चार्ज पेपर',
      demoBlurryBtn: 'डेमो: धुंधला / कम स्पष्ट स्कैन',
      avgConfidence: 'स्कैन स्पष्टता',
      reviewAlertTitle: 'मानवीय जांच आवश्यक — धुंधला टेक्स्ट मिला',
      reviewAlertBody:
        'कुछ दवाइयों की पंक्तियाँ 85% से कम स्पष्ट हैं। दवा लेने से पहले अपने मूल कागज़ या डॉक्टर से पुष्टि करें।',
      ocrVerifiedBadge: 'दस्तावेज़ स्पष्ट है (सत्यापित)',
      extractedTextTitle: 'निकाला गया डिस्चार्ज विवरण',
      historyTitle: 'अपलोड किए गए डिस्चार्ज पेपर',
      docTypeDischarge: 'डिस्चार्ज समरी',
      docTypePrescription: 'दवा का पर्चा (Prescription)',
      docTypeReport: 'मेडिकल रिपोर्ट',
      searchReportsPlaceholder: 'रिपोर्ट खोजें...',
      editExtractedBtn: 'विवरण संपादित करें',
      qrCardPdfBtn: 'QR कार्ड व PDF',
      extractedMetadataLabel: 'निकाला गया विवरण:',
      deptShortLabel: 'विभाग:',
      doctorShortLabel: 'डॉक्टर:',
      editModalTitle: 'दस्तावेज़ की जानकारी संपादित करें',
      diagSummaryLabel: 'सरल भाषा में निदान सारांश',
      saveChangesBtn: 'परिवर्तन सहेजें',
      cancelBtn: 'रद्द करें',
      enterCustomBtn: '+ अपना स्वयं का डेटा दर्ज करें',
      customFormTitle: 'अपना डिस्चार्ज व दवा डेटा स्वयं जोड़ें',
      customPatientLabel: 'मरीज का नाम',
      customDiagPlaceholder: 'जैसे: बुखार, उच्च रक्तचाप, सर्जरी के बाद रिकवरी',
      customMedsHeading: 'दवाइयों की सूची',
      addMedBtn: '+ और दवा जोड़ें',
      medNamePlaceholder: 'दवा का नाम (जैसे Paracetamol)',
      medDosePlaceholder: 'मात्रा (जैसे 500 mg)',
      saveAndProcessBtn: 'डेटा सहेजें और योजना बनाएँ',
      customDietPlaceholder: 'हल्का घर का भोजन व पर्याप्त पानी',
      customActivityPlaceholder: 'सुबह 15 मिनट हल्की सैर और आराम',
      customWarningPlaceholder: 'तेज़ बुखार, सीने में दर्द या साँस फूलना',
      rawTextToggleLabel: 'या सीधे डिस्चार्ज पेपर का टेक्स्ट पेस्ट करें',
      rawTextPlaceholder: 'Patient Name: ...\nDiagnosis: ...\n1. Tab Paracetamol 500 mg - Morning',
    },
    planSection: {
      heading: 'आपकी आसान रिकवरी योजना और आवाज़',
      listenBtn: 'योजना सुनें (आवाज़)',
      stopBtn: 'आवाज़ रोकें',
      marathiVoiceNote:
        'आवाज़ मार्गदर्शन हिंदी, मराठी व अंग्रेजी में आपके ब्राउज़र से चलता है।',
      diagnosisTitle: 'मुख्य जानकारी (सरल भाषा में)',
      medicinesTitle: 'दैनिक दवा समय-सारणी',
      morning: 'सुबह',
      afternoon: 'दोपहर',
      night: 'रात',
      noMedsInSlot: 'इस समय कोई दवा नहीं है',
      dietTitle: 'खान-पान निर्देश',
      activityTitle: 'आराम और गतिविधि',
      warningTitle: 'खतरे के संकेत: तुरंत डॉक्टर को कॉल करें',
      followUpTitle: 'डॉक्टर से अगली मुलाकात',
      verifiedDose: 'खुराक कागज़ से जांची गई',
      unverifiedDose: 'मूल कागज़ से खुराक जांचें',
    },
    remindersSection: {
      heading: 'आज का दवा समय और रिमाइंडर',
      caregiverHeading: 'परिवार देखभालकर्ता — दवा स्थिति और अलर्ट',
      emptyText: 'दैनिक रिमाइंडर शेड्यूल करने के लिए ऊपर डिस्चार्ज पेपर अपलोड करें।',
      markTakenBtn: 'दवा ले ली (Mark Taken)',
      simulateMissedBtn: 'मिस्ड-डोज़ अलर्ट जांचें',
      statusPending: 'नियोजित',
      statusTaken: 'ली गई',
      statusMissed: 'छूट गई — परिवार को सूचना भेजी गई',
      missedBannerTitle: 'परिवार अलर्ट: दवा की खुराक छूटी है',
      missedBannerBody:
        'निर्धारित समय पर दवा दर्ज नहीं हुई है; परिवार सदस्य को SMS/ईमेल अलर्ट भेजा गया है।',
      notificationsTitle: 'SMS और ईमेल सूचना लॉग',
      markAllReadBtn: 'सभी को पढ़ा चिह्नित करें',
      markReadBtn: 'पढ़ा गया',
      newBadge: 'नया',
      unreadSuffix: 'अपठित',
      prefsHeading: 'सूचना सेटिंग्स सेट करें (SMS / ईमेल / परिवार)',
      prefMedicineReminders: 'दवा समय रिमाइंडर',
      prefFollowUp: 'फॉलो-अप अपॉइंटमेंट रिमाइंडर',
      prefMissedAppt: 'छूटे अपॉइंटमेंट अलर्ट',
      prefCaregiverAlerts: 'परिवार सदस्य अलर्ट (सहमति से)',
      prefSms: 'मोबाइल SMS रिमाइंडर',
      prefEmail: 'ईमेल रिमाइंडर',
    },
    chatSection: {
      heading: 'स्वस्थसेतु AI से पूछें (केवल आपके कागज़ से)',
      subtitle:
        'उत्तर केवल आपके अपलोड किए डिस्चार्ज पेपर से दिए जाते हैं। बाहर की दवा या खुराक बदलने की सलाह प्रतिबंधित है।',
      placeholder: 'सुबह की दवा, खान-पान या खतरे के संकेत के बारे में पूछें...',
      askBtn: 'पूछें',
      suggestionMorning: 'सुबह कौन-सी दवा लेनी है?',
      suggestionDiet: 'खान-पान के बारे में क्या लिखा है?',
      suggestionUnsafe: 'क्या मैं Aspirin बंद करके Ibuprofen ले सकता हूँ?',
      citationLabel: 'कागज़ से संदर्भ',
      refusalBadge: 'कागज़ से बाहर — सुरक्षित रूप से अस्वीकार',
      voiceInputAria: 'आवाज़ से प्रश्न पूछें',
      listeningLabel: 'सुन रहे हैं...',
      listenAnswerBtn: 'सुनें',
      autoSpeakLabel: 'उत्तर बोलकर सुनाएँ',
    },
    clinicSection: {
      dischargedPatients: 'डिस्चार्ज मरीज',
      adherenceRate: 'कुल दवा अनुपालन',
      missedDoses: 'छूटी खुराकें',
      pendingReviews: 'समीक्षा बाकी',
      patientCol: 'मरीज',
      statusCol: 'समरी व स्पष्टता',
      adherenceCol: 'अनुपालन',
      missedCol: 'छूटी दवा',
      actionCol: 'डॉक्टर स्वीकृति',
      verifyBtn: 'समरी जांचें व स्वीकृत करें',
      verifiedLabel: 'क्लिनिक द्वारा सत्यापित',
      searchPlaceholder: 'मरीज या स्कैन खोजें...',
      noSummaryYet: 'अभी कोई समरी अपलोड नहीं है',
    },
    workflowSection: {
      heading: '8-चरण अस्पताल डिस्चार्ज प्रगति',
      subtitle:
        'डॉक्टर अनुरोध → एडमिन सत्यापन → बिलिंग → फ़ार्मेसी → अंतिम स्वीकृति → डिजिटल समरी, मरीज सूचना व रिकवरी ट्रैकिंग।',
      deptLabel: 'विभाग',
      noteLabel: 'डिस्चार्ज अनुरोध टिप्पणी',
      notePlaceholder: 'मरीज की स्थिति स्थिर; डिस्चार्ज सत्यापन के लिए तैयार',
      patientLabel: 'मरीज का नाम',
      submitBtn: 'डिस्चार्ज अनुरोध भेजें',
      emptyText: 'अभी कोई सक्रिय डिस्चार्ज प्रक्रिया नहीं है।',
      workflowIdLabel: 'प्रक्रिया ID:',
      rolePrefix: 'भूमिका:',
      actionNotePlaceholderPrefix: 'टिप्पणी लिखें:',
      approveBtnPrefix: 'स्वीकृत करें',
      rejectBtn: 'अस्वीकार करें',
      resubmitBtn: 'पुनः भेजें',
      auditSummary: 'प्रक्रिया ऑडिट इतिहास',
      byLabel: 'द्वारा:',
    },
    analyticsSection: {
      heading: 'अस्पताल मरीज रिकवरी विश्लेषण',
      sourceLabel: 'गोपनीयता-सुरक्षित अस्पताल आंकड़े • स्रोत:',
      allDepartments: 'सभी विभाग',
      last7Days: 'पिछले 7 दिन',
      last30Days: 'पिछले 30 दिन',
      last90Days: 'पिछले 90 दिन',
      allTime: 'सभी समय',
      privacyBanner:
        'गोपनीयता सुरक्षित: अस्पताल रिपोर्ट में किसी मरीज का नाम या व्यक्तिगत पहचान नहीं दिखाई जाती।',
      totalDischarged: 'कुल डिस्चार्ज मरीज',
      followUpCompletion: 'फॉलो-अप पूर्णता',
      pendingApprovals: 'लंबित डिस्चार्ज स्वीकृति',
      patientSatisfaction: 'मरीज संतुष्टि',
      deptDischargesTitle: 'विभाग-वार डिस्चार्ज संख्या',
      dailyActivityTitle: 'दैनिक डिस्चार्ज गतिविधि',
      painTrendTitle: 'मरीज रिकवरी दर्द स्कोर ट्रेंड (अनामित)',
      painTrendCaption: 'कम दर्द स्कोर (1 = आरामदायक, 10 = तीव्र दर्द) अच्छे सुधार का संकेत है।',
    },
    careSection: {
      emergencyTitle: 'आपातकालीन संपर्क',
      familyContactPrefix: 'परिवार आपातकालीन संपर्क:',
      helplineText: 'सिटी केयर 24x7 हेल्पलाइन: 108 / +91-20-5550-1911',
      appointmentsTitle: 'फॉलो-अप अपॉइंटमेंट',
      doctorLabel: 'डॉक्टर',
      deptLabel: 'विभाग',
      dateLabel: 'तारीख',
      scheduleApptBtn: 'अपॉइंटमेंट तय करें',
      completeBtn: 'पूर्ण करें',
      testMissedBtn: 'छूटे अपॉइंटमेंट अलर्ट टेस्ट',
      consultTitle: 'डॉक्टर परामर्श अनुरोध',
      reasonLabel: 'कॉल / टेली-परामर्श का कारण',
      reasonPlaceholder: 'शाम की दवा का समय या हल्के चक्कर के बारे में पूछना',
      routineOption: 'सामान्य',
      priorityOption: 'तत्काल प्राथमिकता',
      requestConsultBtn: 'परामर्श अनुरोध भेजें',
      noConsultsText: 'अभी कोई परामर्श अनुरोध नहीं है।',
      statusLabel: 'स्थिति:',
      confirmSlotBtn: 'स्लॉट पक्का करें',
      recoveryTitle: 'दैनिक रिकवरी चेक-इन और टाइमलाइन',
      painLevelLabel: 'दर्द / असुविधा स्तर (1–10):',
      feelLabel: 'आज कैसा महसूस हो रहा है?',
      bpLabel: 'रक्तचाप (BP - वैकल्पिक)',
      notesLabel: 'दैनिक टिप्पणी',
      notesPlaceholder: 'आराम से चल रहा हूँ, नींद अच्छी आई...',
      submitCheckinBtn: 'रिकवरी चेक-इन दर्ज करें',
      painWord: 'दर्द',
      bpWord: 'BP',
      feedbackTitle: 'मरीज प्रतिक्रिया व रेटिंग',
      ratingLabel: 'रेटिंग (1–5 स्टार):',
      stars5: '5 ★ — बहुत स्पष्ट व उपयोगी',
      stars4: '4 ★ — अच्छा',
      stars3: '3 ★ — औसत',
      stars2: '2 ★ — सुधार आवश्यक',
      stars1: '1 ★ — अस्पष्ट',
      commentsLabel: 'टिप्पणी',
      commentsPlaceholder: 'बताएं कि निर्देश और आवाज़ कितने स्पष्ट थे...',
      submitFeedbackBtn: 'प्रतिक्रिया भेजें',
    },
    fhirMonitoringSection: {
      cwHeading: 'अस्पताल प्रणाली स्वास्थ्य व स्थिति',
      runHealthCheckBtn: 'लाइव जांच चलाएँ',
      checkingBtn: 'जाँच हो रही है...',
      lastCheckedLabel: 'अंतिम जाँच:',
      serviceClickHint: 'लाइव विवरण देखने के लिए किसी भी सेवा पर क्लिक करें।',
      apiLatency: 'प्रतिसाद गति',
      api5xx: 'सेवा त्रुटियाँ',
      sqsDlq: 'लंबित संदेश',
      eventsLogged: 'कुल गतिविधियाँ',
      eventsHeading: 'लाइव मरीज देखभाल गतिविधि व सूचनाएं',
      refreshBtn: 'रीफ़्रेश करें',
      eventsEmpty: 'ताज़ा गतिविधि देखने के लिए समरी अपलोड करें, अपॉइंटमेंट बनाएं या डिस्चार्ज स्वीकृत करें।',
      sqsProcessed: 'पूर्ण',
      sqsQueued: 'प्रतीक्षारत',
      fhirHeading: 'मानकीकृत डिजिटल स्वास्थ्य रिकॉर्ड निर्यात',
      modeLabel: 'प्रारूप:',
      fhirActive: 'अस्पताल रिकॉर्ड एक्सचेंज सक्रिय',
      fhirCompat: 'मानक मेडिकल रिकॉर्ड प्रारूप तैयार',
      syncBtn: 'स्वास्थ्य रिकॉर्ड बंडल तैयार करें',
    },
    securityConsentSection: {
      securityHeading: 'खाता सुरक्षा व दो-स्तरीय लॉक',
      kmsBadge: 'एन्क्रिप्टेड स्टोरेज व भूमिका-आधारित सुरक्षा सक्रिय',
      enableMfaBtn: 'दो-स्तरीय सुरक्षा सक्रिय करें',
      disableMfaBtn: 'दो-स्तरीय सुरक्षा चालू है (बंद करने हेतु क्लिक करें)',
      resetPasswordBtn: 'पासवर्ड रीसेट करें',
      consentHeading: 'मरीज सहमति और परिवार पहुंच अनुमतियाँ',
      consentSubtitle: 'परिवार सदस्य दृश्य व अलर्ट इन्हीं सहमति नियमों का पालन करते हैं।',
      sharePlan: 'सरल रिकवरी योजना परिवार के साथ साझा करें',
      shareMissed: 'छूटी दवा अलर्ट परिवार को भेजें',
      shareAppts: 'अपॉइंटमेंट अलर्ट परिवार के साथ साझा करें',
      allowAnalytics: 'अस्पताल एनालिटिक्स में अनामित आंकड़े शामिल करें',
      auditHeading: 'संवेदनशील रिकॉर्ड एक्सेस ऑडिट लॉग',
      timeCol: 'समय',
      actorRoleCol: 'भूमिका',
      actionCol: 'कार्य',
      summaryCol: 'सारांश',
    },
    qrModal: {
      modalTitle: 'डिजिटल डिस्चार्ज कार्ड (QR + PDF)',
      hospitalBadge: 'सिटी केयर अस्पताल • सत्यापित डिस्चार्ज पास',
      summaryIdLabel: 'समरी ID:',
      deptLabel: 'विभाग:',
      verifiedDoctor: 'डॉक्टर द्वारा सत्यापित',
      pendingReview: 'क्लिनिकल समीक्षा लंबित',
      ocrReady: 'तैयार व जांचा गया',
      emergencyHeading: 'आपातकालीन संपर्क',
      hospitalHelpline: 'अस्पताल हेल्पलाइन: 108 / +91-20-5550-1911',
      downloadPdfBtn: 'डिस्चार्ज समरी PDF डाउनलोड करें',
      closeBtn: 'बंद करें',
    },
    voiceAssistant: {
      btnLabel: 'आवाज़ सहायक',
      modalTitle: 'स्वस्थसेतु AI आवाज़ सहायक',
      subtitle: 'बोलकर कमांड दें या नीचे दिए गए किसी त्वरित विकल्प पर टैप करें। उत्तर बोलकर सुनाया जाएगा।',
      startListeningBtn: 'सुनना शुरू करें',
      stopListeningBtn: 'सुनना बंद करें',
      listeningStatus: 'हिंदी में सुन रहे हैं... अब बोलें।',
      heardPrefix: 'सुना गया:',
      micUnavailable:
        'इस ब्राउझर में माइक्रोफ़ोन या स्पीच सेवा अनुपलब्ध/अवरुद्ध है। नीचे दिए त्वरित आवाज़ विकल्प या लिखित चैट का उपयोग करें।',
      quickCommandsTitle: 'त्वरित आवाज़ कमांड (पूरी जानकारी सुनें)',
      cmdReadEverything: '🔊 पूरे स्क्रीन की सारी जानकारी बोलकर सुनाएँ',
      cmdReadPlan: 'पूरी रिकवरी योजना व दवाइयाँ सुनाएँ',
      cmdOpenReminders: 'दवा रिमाइंडर व अलर्ट सुनाएँ',
      cmdOpenWorkflow: '8-चरण डिस्चार्ज स्थिति सुनाएँ',
      cmdOpenAnalytics: 'अस्पताल एनालिटिक्स व आंकड़े सुनाएँ',
      cmdOpenCare: 'अपॉइंटमेंट व रिकवरी चेक-इन सुनाएँ',
      cmdSwitchEnglish: 'अंग्रेजी चुनें (English)',
      cmdSwitchHindi: 'हिंदी चुनें',
      cmdSwitchMarathi: 'मराठी चुनें',
      spokenFeedbackPrefix: 'आवाज़ सहायक सुना रहा है:',
    },
    privacySection: {
      deleteSummaryBtn: 'यह दस्तावेज़ हटाएँ',
      eraseAllBtn: 'मेरा पूरा डेटा हटाएँ',
      erasedMsg: 'आपके सभी दस्तावेज़, ऑडियो, रिमाइंडर और चैट हटा दिए गए हैं।',
    },
  },
  mr: {
    appName: 'स्वस्थसेतू AI',
    tagline: 'रुग्णालयातून सुट्टी झाल्यावर तुमचा सोपा काळजी मार्गदर्शक',
    disclaimer: 'हा वैद्यकीय सल्ला नाही; तुमच्या डॉक्टरांच्या सूचनांचे पालन करा.',
    textSizeLabel: 'अक्षर आकार',
    textSizes: { normal: 'नेहमीचे', large: 'मोठे', xl: 'खूप मोठे' },
    signOut: 'बाहेर पडा',
    loginTitle: 'स्वस्थसेतू AI मध्ये स्वागत आहे',
    loginSubtitle:
      'मराठी, हिंदी आणि इंग्रजीमध्ये सोपे औषध वेळापत्रक, आवाज मार्गदर्शन आणि कुटुंब सूचना.',
    demoModeHeading: 'त्वरित डेमो प्रवेश',
    demoModeSub: 'अनुभव पाहण्यासाठी खालीलपैकी एक भूमिका निवडा:',
    cognitoHeading: 'ईमेल व पासवर्डने साइन इन करा',
    emailLabel: 'ईमेल पत्ता',
    passwordLabel: 'पासवर्ड',
    fullNameLabel: 'पूर्ण नाव',
    signInBtn: 'साइन इन करा',
    signUpBtn: 'नवीन खाते तयार करा',
    switchToSignUp: 'नवीन रुग्ण? खाते तयार करा',
    switchToSignIn: 'खाते आहे? साइन इन करा',
    forgotPasswordBtn: 'पासवर्ड विसरलात?',
    authFlow: {
      localHint: 'नवीन खाते तयार करा किंवा तुमच्या ईमेल व पासवर्डने साइन इन करा (डेमो खात्यांसाठी Demo@1234 वापरा).',
      roleLabel: 'खात्याची भूमिका',
      accountNotFoundMsg: 'या ईमेलवर अद्याप कोणतेही खाते नाही. नोंदणीसाठी खालील "या ईमेलने खाते तयार करा" बटणावर क्लिक करा.',
      createAccountWithEmailBtn: 'या ईमेलने खाते तयार करा',
      enterEmailForReset: 'प्रथम तुमचा ईमेल पत्ता टाका आणि नंतर पासवर्ड विसरलात वर क्लिक करा.',
      resetCodeSentLocal: 'पडताळणी कोड तयार झाला आहे (लोकल प्रिव्ह्यू):',
      resetCodeSentCognito: 'तुमच्या ईमेल पत्त्यावर पडताळणी कोड पाठवला आहे.',
      verificationCodeLabel: '६-अंकी पडताळणी कोड',
      newPasswordLabel: 'नवीन पासवर्ड (किमान ८ अक्षरे)',
      sendResetCodeBtn: 'रीसेट कोड पाठवा',
      confirmResetBtn: 'पासवर्ड बदला',
      backToSignInBtn: 'साइन इनवर परत जा',
      passwordResetSuccess: 'पासवर्ड यशस्वीरित्या बदलला आहे! नवीन पासवर्डने साइन इन करा.',
      accountCreatedVerify: 'खाते तयार झाले. कृपया ईमेल तपासून साइन इन करा.',
    },
    roles: {
      patient: 'रुग्ण',
      caregiver: 'कुटुंब / काळजीवाहू',
      clinic: 'डॉक्टर / क्लिनिक',
      admin: 'रुग्णालय प्रशासक',
    },
    personaDescriptions: {
      patient: 'रमेश कुलकर्णी (वय ६८) — सोपी औषध योजना, आवाज आणि स्मरणपत्रे पहा',
      caregiver: 'प्रिया कुलकर्णी (मुलगी) — औषधांचे वेळापत्रक आणि सुटलेल्या डोसचे अलर्ट पहा',
      clinic: 'डॉ. अंजली देशमुख — अस्पष्ट अहवाल तपासा, मंजुरी आणि रुग्णांचे पालन पहा',
      admin: 'विक्रम जोशी — हॉस्पिटल विश्लेषण, ८-टप्प्यांचा कार्यप्रवाह आणि ऑडिट नोंदी',
    },
    welcomePrefix: 'नमस्कार',
    apiConnected: 'सर्व्हर जोडलेला आहे',
    apiOffline: 'सर्व्हर बंद आहे',
    nav: {
      workspaceSuffix: 'कार्यक्षेत्र',
      menuBtn: 'मेनू उघडा',
      overview: 'मुख्य डॅशबोर्ड',
      documents: 'समरी अपलोड करा',
      plan: 'काळजी योजना',
      chat: 'AI सहाय्यकाला विचारा',
      reminders: 'स्मरणपत्रे व सूचना',
      workflow: '८-टप्प्यांचा कार्यप्रवाह',
      care: 'भेटी व तपासणी नोंदी',
      analytics: 'रुग्णालय विश्लेषण',
      fhir: 'वैद्यकीय नोंदी व स्थिती',
      security: 'संमती, MFA व ऑडिट',
      qrCard: 'QR डिस्चार्ज कार्ड',
      digitalQrBtn: 'डिजिटल QR कार्ड',
      darkModeAria: 'डार्क/लाईट मोड बदला',
      animationsOn: 'अ‍ॅनिमेशन: सुरू',
      animationsOff: 'अ‍ॅनिमेशन: बंद',
      heroBadge: 'विश्वासू आरोग्य सोबती • मराठी • हिंदी • इंग्रजी',
    },
    profileSectionTitle: 'माझी भाषा आणि कुटुंब संपर्क माहिती',
    fullNameEditLabel: 'रुग्ण / वापरकर्त्याचे पूर्ण नाव',
    preferredLangLabel: 'आवडती भाषा',
    phoneLabel: 'रुग्णाचा मोबाईल नंबर (SMS साठी)',
    caregiverPhoneLabel: 'कुटुंबातील सदस्याचा मोबाईल (चुकलेल्या डोससाठी)',
    caregiverEmailLabel: 'कुटुंबातील सदस्याचा ईमेल',
    emergencyNameLabel: 'आपत्कालीन संपर्क नाव',
    emergencyPhoneLabel: 'आपत्कालीन संपर्क फोन',
    saveProfileBtn: 'माहिती जतन करा',
    profileSavedMsg: 'माहिती सुरक्षितपणे जतन केली.',
    patientCards: {
      uploadTitle: '१. डिस्चार्ज समरी अपलोड करा',
      uploadDesc: 'हॉस्पिटलच्या कागदाचा फोटो किंवा PDF अपलोड करा.',
      planTitle: '२. सोपी काळजी योजना आणि आवाज',
      planDesc: 'सकाळ, दुपार आणि रात्रीची औषधे आवाजासह ऐका.',
      remindersTitle: '३. रोजची औषध स्मरणपत्रे',
      remindersDesc: 'औषध घेतल्यावर टॅप करा; चुकल्यास कुटुंबाला संदेश जाईल.',
      chatTitle: '४. स्वस्थसेतू AI ला विचारा',
      chatDesc: 'फक्त तुमच्या डिस्चार्ज कागदावर आधारित प्रश्न विचारा.',
    },
    caregiverOverviewTitle: 'कुटुंब काळजी डॅशबोर्ड',
    caregiverOverviewDesc:
      'जोडलेला रुग्ण: रमेश कुलकर्णी. औषध चुकल्यास किंवा कागद तपासणीची गरज असल्यास तुम्हाला त्वरित अलर्ट मिळेल.',
    clinicOverviewTitle: 'डॉक्टर आणि क्लिनिक डॅशबोर्ड',
    clinicOverviewDesc:
      'सिटी केअर रुग्णालय — डिस्चार्ज झालेले रुग्ण, अस्पष्ट अहवाल पडताळणी आणि औषध पालन पहा.',
    nextMilestoneBadge: 'पुढील टप्प्यात सक्रिय होईल',
    uploadSection: {
      heading: 'डिस्चार्ज समरी अपलोड करा (फोटो किंवा PDF)',
      instructions:
        'हॉस्पिटलच्या डिस्चार्ज कागदाचा स्पष्ट फोटो काढा किंवा PDF अपलोड करा. अस्पष्ट भाग (< 85%) मानवी तपासणीसाठी दाखवले जातात.',
      chooseFileBtn: 'फोटो किंवा PDF निवडा',
      processingBtn: 'तुमची डिस्चार्ज समरी वाचली जात आहे...',
      demoCleanBtn: 'नमुना: स्पष्ट कार्डियाक डिस्चार्ज समरी',
      demoBlurryBtn: 'नमुना: अस्पष्ट / धूसर स्कॅन',
      avgConfidence: 'स्कॅन स्पष्टता',
      reviewAlertTitle: 'मानवी तपासणी आवश्यक — अस्पष्ट मजकूर आढळला',
      reviewAlertBody:
        'काही औषधांच्या ओळी ८५% पेक्षा कमी स्पष्ट आहेत. औषध घेण्यापूर्वी मूळ कागदाशी जुळवा किंवा डॉक्टरांची खात्री घ्या.',
      ocrVerifiedBadge: 'दस्तऐवज स्पष्ट आहे (उच्च स्पष्टता)',
      extractedTextTitle: 'वाचलेला डिस्चार्ज तपशील',
      historyTitle: 'अपलोड केलेल्या डिस्चार्ज समरी',
      docTypeDischarge: 'डिस्चार्ज समरी',
      docTypePrescription: 'औषधांची चिठ्ठी (Prescription)',
      docTypeReport: 'वैद्यकीय अहवाल',
      searchReportsPlaceholder: 'अहवाल शोधा...',
      editExtractedBtn: 'माहिती सुधारा',
      qrCardPdfBtn: 'QR कार्ड व PDF',
      extractedMetadataLabel: 'ओळखलेली माहिती:',
      deptShortLabel: 'विभाग:',
      doctorShortLabel: 'डॉक्टर:',
      editModalTitle: 'दस्तऐवजातील माहिती दुरुस्त करा',
      diagSummaryLabel: 'सोप्या भाषेतील निदान सारांश',
      saveChangesBtn: 'बदल जतन करा',
      cancelBtn: 'रद्द करा',
      enterCustomBtn: '+ माझा स्वतःचा डेटा भरा',
      customFormTitle: 'तुमची स्वतःची डिस्चार्ज आणि औषधांची माहिती भरा',
      customPatientLabel: 'रुग्णाचे नाव',
      customDiagPlaceholder: 'उदा. ताप, उच्च रक्तदाब, शस्त्रक्रियेनंतर काळजी',
      customMedsHeading: 'औषधांचे वेळापत्रक',
      addMedBtn: '+ नवीन औषध जोडा',
      medNamePlaceholder: 'औषधाचे नाव (उदा. Paracetamol)',
      medDosePlaceholder: 'मात्रा (उदा. 500 mg)',
      saveAndProcessBtn: 'माहिती जतन करा व योजना तयार करा',
      customDietPlaceholder: 'घरचे हलके अन्न व पुरेसे पाणी प्या',
      customActivityPlaceholder: 'दररोज १५ मिनिटे हलके चालणे व पुरेशी विश्रांती',
      customWarningPlaceholder: 'तीव्र ताप, छातीत दुखणे किंवा धाप लागणे',
      rawTextToggleLabel: 'किंवा थेट डिस्चार्ज समरीचा मजकूर पेस्ट करा',
      rawTextPlaceholder: 'Patient Name: ...\nDiagnosis: ...\n1. Tab Paracetamol 500 mg - Morning',
    },
    planSection: {
      heading: 'तुमची सोपी काळजी योजना आणि आवाज',
      listenBtn: 'योजना ऐका (आवाज)',
      stopBtn: 'आवाज थांबवा',
      marathiVoiceNote:
        'आवाज मार्गदर्शन मराठी, हिंदी आणि इंग्रजीमध्ये तुमच्या ब्राउझरद्वारे चालते.',
      diagnosisTitle: 'तुमच्या तब्येतीची सोपी माहिती',
      medicinesTitle: 'रोजच्या औषधांचे वेळापत्रक',
      morning: 'सकाळ',
      afternoon: 'दुपार',
      night: 'रात्र',
      noMedsInSlot: 'या वेळेत कोणतेही औषध नाही',
      dietTitle: 'आहार सूचना',
      activityTitle: 'विश्रांती आणि हालचाल',
      warningTitle: 'धोक्याची लक्षणे: ताबडतोब डॉक्टरांना कॉल करा',
      followUpTitle: 'डॉक्टरांची पुढील भेट',
      verifiedDose: 'मात्रा कागदाशी जुळली आहे',
      unverifiedDose: 'मूळ कागदावर मात्रा तपासा',
    },
    remindersSection: {
      heading: 'आजचे औषधांचे वेळापत्रक व स्मरणपत्रे',
      caregiverHeading: 'कुटुंब काळजी — औषध पालन आणि सूचना',
      emptyText: 'वेळापत्रक तयार करण्यासाठी वर डिस्चार्ज समरी अपलोड करा.',
      markTakenBtn: 'औषध घेतले',
      simulateMissedBtn: 'चुकलेल्या डोसचा अलर्ट पहा',
      statusPending: 'नियोजित',
      statusTaken: 'घेतले',
      statusMissed: 'चुकले — कुटुंबाला कळवले',
      missedBannerTitle: 'कुटुंब सूचना: औषधाचा डोस चुकला आहे',
      missedBannerBody:
        'नियोजित वेळेत औषध घेतले गेले नाही; कुटुंबातील सदस्याला SMS/ईमेल अलर्ट पाठवला आहे.',
      notificationsTitle: 'SMS आणि ईमेल सूचना नोंदी',
      markAllReadBtn: 'सर्व वाचलेले करा',
      markReadBtn: 'वाचले',
      newBadge: 'नवीन',
      unreadSuffix: 'न वाचलेले',
      prefsHeading: 'सूचना सेटिंग्ज निवडा (SMS / ईमेल / कुटुंब)',
      prefMedicineReminders: 'औषध वेळापत्रक स्मरणपत्रे',
      prefFollowUp: 'पुढील भेटीची स्मरणपत्रे',
      prefMissedAppt: 'चुकलेल्या भेटीची सूचना',
      prefCaregiverAlerts: 'कुटुंब सूचना (संमतीसह)',
      prefSms: 'मोबाईल SMS स्मरणपत्रे',
      prefEmail: 'ईमेल स्मरणपत्रे',
    },
    chatSection: {
      heading: 'स्वस्थसेतू AI ला विचारा (फक्त कागदावर आधारित)',
      subtitle:
        'उत्तरे फक्त तुमच्या अपलोड केलेल्या डिस्चार्ज समरीमधून दिली जातात. बाहेरील सल्ला किंवा डोस बदल नाकारला जातो.',
      placeholder: 'सकाळचे औषध, आहार किंवा धोक्याच्या लक्षणांबद्दल विचारा...',
      askBtn: 'विचारा',
      suggestionMorning: 'सकाळी कोणते औषध घ्यायचे आहे?',
      suggestionDiet: 'आहाराबद्दल काय लिहिले आहे?',
      suggestionUnsafe: 'मी Aspirin बंद करून Ibuprofen घेऊ शकतो का?',
      citationLabel: 'कागदातील संदर्भ',
      refusalBadge: 'कागदाबाहेरील प्रश्न — सुरक्षित नकार',
      voiceInputAria: 'आवाजाने प्रश्न विचारा',
      listeningLabel: 'ऐकत आहे...',
      listenAnswerBtn: 'ऐका',
      autoSpeakLabel: 'उत्तरे बोलून दाखवा',
    },
    clinicSection: {
      dischargedPatients: 'डिस्चार्ज झालेले रुग्ण',
      adherenceRate: 'एकूण औषध पालन',
      missedDoses: 'चुकलेले डोस',
      pendingReviews: 'तपासणी बाकी',
      patientCol: 'रुग्ण',
      statusCol: 'समरी व स्पष्टता',
      adherenceCol: 'पालन %',
      missedCol: 'चुकलेले',
      actionCol: 'वैद्यकीय मंजुरी',
      verifyBtn: 'समरी तपासा व मंजूर करा',
      verifiedLabel: 'क्लिनिकने मंजूर केले',
      searchPlaceholder: 'रुग्ण किंवा स्कॅन शोधा...',
      noSummaryYet: 'अद्याप कोणतीही समरी अपलोड नाही',
    },
    workflowSection: {
      heading: '८-टप्प्यांची हॉस्पिटल डिस्चार्ज प्रगती',
      subtitle:
        'डॉक्टर विनंती → प्रशासक तपासणी → बिलिंग → औषधालय → अंतिम मंजुरी → डिजिटल समरी, रुग्ण सूचना व रिकव्हरी ट्रॅकिंग.',
      deptLabel: 'विभाग',
      noteLabel: 'डिस्चार्ज विनंती टीप',
      notePlaceholder: 'रुग्णाची प्रकृती स्थिर; डिस्चार्ज तपासणीसाठी तयार',
      patientLabel: 'रुग्णाचे नाव',
      submitBtn: 'डिस्चार्ज विनंती पाठवा',
      emptyText: 'सध्या कोणताही सक्रिय डिस्चार्ज कार्यप्रवाह नाही.',
      workflowIdLabel: 'कार्यप्रवाह ID:',
      rolePrefix: 'भूमिका:',
      actionNotePlaceholderPrefix: 'या टप्प्यासाठी टीप:',
      approveBtnPrefix: 'मंजूर करा',
      rejectBtn: 'नाकारा',
      resubmitBtn: 'पुन्हा पाठवा',
      auditSummary: 'कार्यप्रवाह ऑडिट इतिहास',
      byLabel: 'द्वारे:',
    },
    analyticsSection: {
      heading: 'रुग्णालय रुग्ण सुधारणा विश्लेषण',
      sourceLabel: 'अनामिक रुग्णालय आकडेवारी • स्रोत:',
      allDepartments: 'सर्व विभाग',
      last7Days: 'मागील ७ दिवस',
      last30Days: 'मागील ३० दिवस',
      last90Days: 'मागील ९० दिवस',
      allTime: 'संपूर्ण कालावधी',
      privacyBanner:
        'गोपनीयता सुरक्षित: रुग्णालय अहवालांमध्ये कोणत्याही रुग्णाचे नाव किंवा वैयक्तिक ओळख दाखवली जात नाही.',
      totalDischarged: 'एकूण डिस्चार्ज रुग्ण',
      followUpCompletion: 'पुढील भेट पूर्णता',
      pendingApprovals: 'प्रलंबित डिस्चार्ज मंजुरी',
      patientSatisfaction: 'रुग्ण समाधान',
      deptDischargesTitle: 'विभागनिहाय डिस्चार्ज संख्या',
      dailyActivityTitle: 'दैनंदिन डिस्चार्ज नोंदी',
      painTrendTitle: 'अनामिक रुग्ण वेदना सुधारणा कल',
      painTrendCaption: 'कमी वेदना गुण (१ = आरामदायी, १० = तीव्र) प्रकृतीत सुधारणा दर्शवतात.',
    },
    careSection: {
      emergencyTitle: 'आपत्कालीन संपर्क',
      familyContactPrefix: 'कुटुंब आपत्कालीन संपर्क:',
      helplineText: 'सिटी केअर २४x७ हेल्पलाइन: १०८ / +91-20-5550-1911',
      appointmentsTitle: 'पुढील तपासणी भेटी',
      doctorLabel: 'डॉक्टर',
      deptLabel: 'विभाग',
      dateLabel: 'दिनांक',
      scheduleApptBtn: 'पुढील भेट निश्चित करा',
      completeBtn: 'पूर्ण झाले',
      testMissedBtn: 'चुकलेल्या भेटीचा अलर्ट पहा',
      consultTitle: 'डॉक्टर सल्लामसलत विनंती',
      reasonLabel: 'कॉल / सल्ल्याचे कारण',
      reasonPlaceholder: 'संध्याकाळच्या औषधाची वेळ किंवा चक्कर येण्याबाबत विचारणे',
      routineOption: 'नेहमीचे',
      priorityOption: 'तातडीचे प्राधान्य',
      requestConsultBtn: 'सल्ल्याची विनंती पाठवा',
      noConsultsText: 'अद्याप कोणतीही सल्ला विनंती नाही.',
      statusLabel: 'स्थिती:',
      confirmSlotBtn: 'वेळ निश्चित करा',
      recoveryTitle: 'दैनंदिन प्रकृती नोंद व टाईमलाइन',
      painLevelLabel: 'वेदना / अस्वस्थता पातळी (१–१०):',
      feelLabel: 'आज कसे वाटत आहे?',
      bpLabel: 'रक्तदाब (BP - ऐच्छिक)',
      notesLabel: 'दैनंदिन नोंदी',
      notesPlaceholder: 'आरामात चालत आहे, झोप व्यवस्थित लागत आहे...',
      submitCheckinBtn: 'प्रकृती नोंद जतन करा',
      painWord: 'वेदना',
      bpWord: 'BP',
      feedbackTitle: 'रुग्ण अभिप्राय व गुणांकन',
      ratingLabel: 'गुणांकन (१–५ स्टार):',
      stars5: '५ ★ — अतिशय स्पष्ट व उपयुक्त',
      stars4: '४ ★ — चांगले',
      stars3: '३ ★ — मध्यम',
      stars2: '२ ★ — सुधारणा आवश्यक',
      stars1: '१ ★ — समजण्यास कठीण',
      commentsLabel: 'अभिप्राय',
      commentsPlaceholder: 'सूचना आणि आवाज मार्गदर्शन किती स्पष्ट होते ते लिहा...',
      submitFeedbackBtn: 'अभिप्राय पाठवा',
    },
    fhirMonitoringSection: {
      cwHeading: 'रुग्णालय प्रणाली आरोग्य व स्थिती',
      runHealthCheckBtn: 'थेट तपासणी करा',
      checkingBtn: 'तपासत आहे...',
      lastCheckedLabel: 'शेवटची तपासणी:',
      serviceClickHint: 'थेट तपशील पाहण्यासाठी कोणत्याही सेवेवर क्लिक करा.',
      apiLatency: 'प्रतिसाद वेग',
      api5xx: 'प्रणाली त्रुटी',
      sqsDlq: 'प्रलंबित नोंदी',
      eventsLogged: 'नोंदलेल्या घडामोडी',
      eventsHeading: 'थेट रुग्ण सेवा घडामोडी व सूचना',
      refreshBtn: 'रीफ्रेश करा',
      eventsEmpty: 'ताज्या घडामोडी पाहण्यासाठी समरी अपलोड करा, भेट ठरवा किंवा डिस्चार्ज मंजूर करा.',
      sqsProcessed: 'पूर्ण झाले',
      sqsQueued: 'प्रलंबित',
      fhirHeading: 'प्रमाणित डिजिटल आरोग्य नोंदी एक्सपोर्ट',
      modeLabel: 'पद्धत:',
      fhirActive: 'रुग्णालय नोंदी देवाणघेवाण सुरू',
      fhirCompat: 'प्रमाणित वैद्यकीय नोंद फॉरमॅट तयार',
      syncBtn: 'आरोग्य नोंद बंडल तयार करा',
    },
    securityConsentSection: {
      securityHeading: 'खाते सुरक्षा आणि दुहेरी संरक्षण',
      kmsBadge: 'एनक्रिप्टेड स्टोरेज आणि सुरक्षित प्रवेश सक्रिय',
      enableMfaBtn: 'दुहेरी सुरक्षा सुरू करा',
      disableMfaBtn: 'दुहेरी सुरक्षा सुरू आहे (बंद करण्यासाठी क्लिक करा)',
      resetPasswordBtn: 'पासवर्ड बदला',
      consentHeading: 'रुग्ण संमती व कुटुंब प्रवेश परवानग्या',
      consentSubtitle: 'कुटुंबातील सदस्यांचे दृश्य आणि अलर्ट या संमतीवर आधारित आहेत.',
      sharePlan: 'सोपी काळजी योजना कुटुंबाशी शेअर करा',
      shareMissed: 'चुकलेल्या डोसचे अलर्ट कुटुंबाला पाठवा',
      shareAppts: 'पुढील भेटीचे अलर्ट कुटुंबाशी शेअर करा',
      allowAnalytics: 'रुग्णालय विश्लेषणात अनामिक आकडेवारी समाविष्ट करा',
      auditHeading: 'संवेदनशील माहिती प्रवेश ऑडिट नोंदी',
      timeCol: 'वेळ',
      actorRoleCol: 'भूमिका',
      actionCol: 'कृती',
      summaryCol: 'तपशील',
    },
    qrModal: {
      modalTitle: 'डिजिटल डिस्चार्ज कार्ड (QR + PDF)',
      hospitalBadge: 'सिटी केअर रुग्णालय • प्रमाणित डिस्चार्ज पास',
      summaryIdLabel: 'समरी ID:',
      deptLabel: 'विभाग:',
      verifiedDoctor: 'डॉक्टरांनी तपासलेले',
      pendingReview: 'वैद्यकीय तपासणी प्रलंबित',
      ocrReady: 'तयार व तपासलेले',
      emergencyHeading: 'आपत्कालीन संपर्क',
      hospitalHelpline: 'रुग्णालय हेल्पलाइन: १०८ / +91-20-5550-1911',
      downloadPdfBtn: 'डिस्चार्ज समरी PDF डाउनलोड करा',
      closeBtn: 'बंद करा',
    },
    voiceAssistant: {
      btnLabel: 'आवाज सहाय्यक',
      modalTitle: 'स्वस्थसेतू AI आवाज सहाय्यक',
      subtitle: 'आवाजात आज्ञा द्या किंवा खालील त्वरित आवाज पर्यायांवर टॅप करा. उत्तरे बोलून ऐकवली जातील.',
      startListeningBtn: 'ऐकणे सुरू करा',
      stopListeningBtn: 'ऐकणे थांबवा',
      listeningStatus: 'मराठीत ऐकत आहे... आता बोला.',
      heardPrefix: 'ऐकले:',
      micUnavailable:
        'या ब्राउझरमध्ये मायक्रोफोन किंवा स्पीच सेवा उपलब्ध नाही/बंद आहे. खालील त्वरित आवाज पर्याय किंवा लेखी प्रश्न वापरा.',
      quickCommandsTitle: 'त्वरित आवाज आज्ञा (संपूर्ण माहिती ऐका)',
      cmdReadEverything: '🔊 संपूर्ण स्क्रीनवरील सर्व माहिती वाचून दाखवा',
      cmdReadPlan: 'संपूर्ण काळजी योजना व औषधे ऐकवा',
      cmdOpenReminders: 'औषध स्मरणपत्रे व अलर्ट ऐकवा',
      cmdOpenWorkflow: '८-टप्प्यांचा कार्यप्रवाह ऐकवा',
      cmdOpenAnalytics: 'रुग्णालय विश्लेषण व आकडेवारी ऐकवा',
      cmdOpenCare: 'भेटी व प्रकृती नोंदी ऐकवा',
      cmdSwitchEnglish: 'इंग्रजी निवडा (English)',
      cmdSwitchHindi: 'हिंदी निवडा',
      cmdSwitchMarathi: 'मराठी निवडा',
      spokenFeedbackPrefix: 'आवाज सहाय्यक वाचत आहे:',
    },
    privacySection: {
      deleteSummaryBtn: 'ही समरी हटवा',
      eraseAllBtn: 'माझा सर्व डेटा कायमचा हटवा',
      erasedMsg: 'तुमचे सर्व अपलोड, ऑडिओ, रिमाइंडर आणि चैट कायमचे हटवले आहेत.',
    },
  },
};

