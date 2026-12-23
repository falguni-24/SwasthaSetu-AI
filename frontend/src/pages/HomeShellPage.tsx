import { useEffect, useState, type FormEvent } from 'react';
import {
  BarChart3,
  BellRing,
  Calendar,
  CheckCircle2,
  Database,
  FileUp,
  GitPullRequest,
  LayoutDashboard,
  Menu,
  MessageCircleQuestion,
  QrCode,
  Shield,
  Trash2,
  Users,
  Volume2,
} from 'lucide-react';
import {
  RecoveryProgressPath,
  SathiMascot,
  SkeletonLoader,
} from '../design';
import { localizePersonName } from '../i18n/localizeEntities';
import { TRANSLATIONS } from '../i18n/translations';
import {
  checkApiHealth,
  deleteAllMyPatientData,
  fetchMyProfile,
  listAppointments,
  listConsultations,
  listDoses,
  listFeedback,
  listNotifications,
  listRecoveryUpdates,
  listSummaries,
  listWorkflows,
  markAllNotificationsRead,
  markDoseTaken,
  markNotificationRead,
  simulateMissedDose,
  updateMyProfile,
  type ActiveSession,
} from '../services/apiClient';
import type {
  AppointmentRecord,
  ConsultationRequestRecord,
  DischargeSummaryRecord,
  DischargeWorkflowCase,
  DoseLogRecord,
  LanguageCode,
  NotificationLogRecord,
  NotificationPreferences,
  PatientFeedbackRecord,
  RecoveryUpdateRecord,
  UserProfile,
} from '../types';
import { AnalyticsDashboardSection } from '../components/AnalyticsDashboardSection';
import {
  loadOfflineRecoverySnapshot,
  saveOfflineRecoverySnapshot,
} from '../utils/offlineCache';
import { AppointmentsAndConsultsSection } from '../components/AppointmentsAndConsultsSection';
import { AskChatSection } from '../components/AskChatSection';
import { ClinicDashboardSection } from '../components/ClinicDashboardSection';
import { DischargeCardModal } from '../components/DischargeCardModal';
import { FhirAndMonitoringSection } from '../components/FhirAndMonitoringSection';
import { RecoveryPlanSection } from '../components/RecoveryPlanSection';
import { RemindersSection } from '../components/RemindersSection';
import { SecurityConsentAuditSection } from '../components/SecurityConsentAuditSection';
import { useToast } from '../components/ToastAndModal';
import { UploadSummarySection } from '../components/UploadSummarySection';
import { WorkflowTrackerSection } from '../components/WorkflowTrackerSection';

export type NavTab =
  | 'overview'
  | 'documents'
  | 'plan'
  | 'chat'
  | 'reminders'
  | 'workflow'
  | 'care'
  | 'analytics'
  | 'fhir'
  | 'security';

interface HomeShellPageProps {
  session: ActiveSession;
  language: LanguageCode;
  onLanguageSynced: (lang: LanguageCode) => void;
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
}

export function HomeShellPage({
  session,
  language,
  onLanguageSynced,
  activeTab,
  onTabChange,
}: HomeShellPageProps) {
  const t = TRANSLATIONS[language];
  const { pushToast } = useToast();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [initialLoading, setInitialLoading] = useState<boolean>(true);
  const [usingOfflineCache, setUsingOfflineCache] = useState<boolean>(false);
  const [apiOnline, setApiOnline] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [fullNameInput, setFullNameInput] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [caregiverPhone, setCaregiverPhone] = useState('');
  const [caregiverEmail, setCaregiverEmail] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>(language);
  const [savedBanner, setSavedBanner] = useState(false);
  const [erasedBanner, setErasedBanner] = useState(false);

  const [summaries, setSummaries] = useState<DischargeSummaryRecord[]>([]);
  const [activeSummary, setActiveSummary] = useState<DischargeSummaryRecord | null>(null);
  const [doses, setDoses] = useState<DoseLogRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationLogRecord[]>([]);
  const [workflows, setWorkflows] = useState<DischargeWorkflowCase[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [consultations, setConsultations] = useState<ConsultationRequestRecord[]>([]);
  const [updates, setUpdates] = useState<RecoveryUpdateRecord[]>([]);
  const [feedbackList, setFeedbackList] = useState<PatientFeedbackRecord[]>([]);
  const [qrModalSummary, setQrModalSummary] = useState<DischargeSummaryRecord | null>(null);

  const refreshCareState = async () => {
    const [
      existingSummaries,
      existingDoses,
      existingNotifs,
      existingWorkflows,
      existingAppts,
      existingConsults,
      existingUpdates,
      existingFeedback,
    ] = await Promise.all([
      listSummaries(session).catch(() => []),
      listDoses(session).catch(() => []),
      listNotifications(session).catch(() => []),
      listWorkflows(session).catch(() => []),
      listAppointments(session).catch(() => []),
      listConsultations(session).catch(() => []),
      listRecoveryUpdates(session).catch(() => []),
      listFeedback(session).catch(() => []),
    ]);

    setSummaries(existingSummaries);
    setActiveSummary((prev) =>
      prev
        ? existingSummaries.find((s) => s.summaryId === prev.summaryId) ??
          existingSummaries[0] ??
          null
        : existingSummaries[0] ?? null
    );
    setDoses(existingDoses);
    setNotifications(existingNotifs);
    setWorkflows(existingWorkflows);
    setAppointments(existingAppts);
    setConsultations(existingConsults);
    setUpdates(existingUpdates);
    setFeedbackList(existingFeedback);
    const cacheKey = profile?.userId ?? session.persona?.userId ?? 'default';
    if (existingSummaries.length > 0 || existingDoses.length > 0) {
      saveOfflineRecoverySnapshot(cacheKey, existingSummaries, existingDoses);
    }
  };

  useEffect(() => {
    let active = true;
    async function load() {
      setInitialLoading(true);
      const ok = await checkApiHealth();
      if (!active) return;
      setApiOnline(ok);
      try {
        const fetched = await fetchMyProfile(session);
        if (!active) return;
        setProfile(fetched);
        setFullNameInput(fetched.fullName ?? '');
        setPhoneNumber(fetched.phoneNumber ?? '');
        setCaregiverPhone(fetched.caregiverPhone ?? '');
        setCaregiverEmail(fetched.caregiverEmail ?? '');
        setEmergencyContactName(fetched.emergencyContactName ?? '');
        setEmergencyContactPhone(fetched.emergencyContactPhone ?? '');
        setPreferredLanguage(fetched.preferredLanguage);
        onLanguageSynced(fetched.preferredLanguage);

        if (ok) {
          setUsingOfflineCache(false);
          await refreshCareState();
        } else {
          const cached = loadOfflineRecoverySnapshot(fetched.userId);
          if (cached && active) {
            setUsingOfflineCache(true);
            setSummaries(cached.summaries);
            setActiveSummary(cached.summaries[0] ?? null);
            setDoses(cached.doses);
          }
        }
      } catch {
        if (session.persona && active) {
          setProfile({
            userId: session.persona.userId,
            email: session.persona.email,
            fullName: session.persona.fullName,
            role: session.persona.role,
            preferredLanguage: session.persona.preferredLanguage,
            clinicId: session.persona.clinicId,
            updatedAt: new Date().toISOString(),
          });
          const cached = loadOfflineRecoverySnapshot(session.persona.userId);
          if (cached) {
            setUsingOfflineCache(true);
            setSummaries(cached.summaries);
            setActiveSummary(cached.summaries[0] ?? null);
            setDoses(cached.doses);
          }
        }
      } finally {
        if (active) setInitialLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [session]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSavedBanner(false);
    try {
      const updated = await updateMyProfile(session, {
        fullName: fullNameInput.trim() || undefined,
        preferredLanguage,
        phoneNumber,
        caregiverPhone,
        caregiverEmail,
        emergencyContactName,
        emergencyContactPhone,
      });
      setProfile(updated);
      onLanguageSynced(updated.preferredLanguage);
      setSavedBanner(true);
      pushToast(t.profileSavedMsg, 'success');
    } catch {
      setSavedBanner(false);
    }
  };

  const handlePrefsUpdate = async (prefs: NotificationPreferences) => {
    const updated = await updateMyProfile(session, { notificationPreferences: prefs });
    setProfile(updated);
    pushToast('Notification preferences updated', 'success');
  };

  const role = profile?.role ?? session.persona?.role ?? 'patient';
  const rawName = profile?.fullName ?? session.persona?.fullName ?? 'User';
  const displayName = localizePersonName(rawName, language);
  const unreadNotifs = notifications.filter((n) => !n.read).length;

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: JSX.Element;
    badge?: number;
    roles: Array<UserProfile['role']>;
  }> = [
    {
      id: 'overview',
      label: t.nav.overview,
      icon: <LayoutDashboard size={18} />,
      roles: ['patient', 'caregiver', 'clinic', 'admin'],
    },
    {
      id: 'documents',
      label: t.nav.documents,
      icon: <FileUp size={18} />,
      roles: ['patient', 'clinic', 'admin'],
    },
    {
      id: 'plan',
      label: t.nav.plan,
      icon: <Volume2 size={18} />,
      roles: ['patient', 'caregiver'],
    },
    {
      id: 'chat',
      label: t.nav.chat,
      icon: <MessageCircleQuestion size={18} />,
      roles: ['patient', 'caregiver'],
    },
    {
      id: 'reminders',
      label: t.nav.reminders,
      icon: <BellRing size={18} />,
      badge: unreadNotifs > 0 ? unreadNotifs : undefined,
      roles: ['patient', 'caregiver'],
    },
    {
      id: 'workflow',
      label: t.nav.workflow,
      icon: <GitPullRequest size={18} />,
      roles: ['patient', 'caregiver', 'clinic', 'admin'],
    },
    {
      id: 'care',
      label: t.nav.care,
      icon: <Calendar size={18} />,
      roles: ['patient', 'caregiver', 'clinic', 'admin'],
    },
    {
      id: 'analytics',
      label: t.nav.analytics,
      icon: <BarChart3 size={18} />,
      roles: ['clinic', 'admin'],
    },
    {
      id: 'fhir',
      label: t.nav.fhir,
      icon: <Database size={18} />,
      roles: ['patient', 'clinic', 'admin'],
    },
    {
      id: 'security',
      label: t.nav.security,
      icon: <Shield size={18} />,
      roles: ['patient', 'caregiver', 'clinic', 'admin'],
    },
  ];

  const visibleNav = navItems.filter((n) => n.roles.includes(role));

  return (
    <div className="saas-layout">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <button
          type="button"
          className="btn btn-outline mobile-menu-toggle"
          onClick={() => setMobileMenuOpen((v) => !v)}
        >
          <Menu size={18} />
          <span>{t.nav.menuBtn}</span>
        </button>

        <aside
          className={`sidebar ${mobileMenuOpen ? '' : 'collapsed-mobile'}`}
          aria-label="Primary dashboard navigation"
        >
          <div className="muted" style={{ fontSize: '0.78rem', fontWeight: 700, padding: '0.25rem 0.6rem' }}>
            {t.roles[role].toUpperCase()} {t.nav.workspaceSuffix}
          </div>
          {visibleNav.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`sidebar-btn ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => {
                onTabChange(item.id);
                setMobileMenuOpen(false);
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                {item.icon}
                <span>{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span className="unread-dot">{item.badge}</span>
              )}
            </button>
          ))}

          {activeSummary && (
            <button
              type="button"
              className="btn btn-blue"
              style={{ marginTop: '0.5rem', width: '100%' }}
              onClick={() => setQrModalSummary(activeSummary)}
            >
              <QrCode size={18} />
              <span>{t.nav.qrCard}</span>
            </button>
          )}
        </aside>
      </div>

      <div className="main-pane">
        <section className="card" style={{ background: 'var(--bg-subtle)' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.75rem',
            }}
          >
            <div>
              <span className="role-badge">{t.roles[role]}</span>
              <h1 style={{ margin: '0.4rem 0 0', fontSize: '1.5rem' }}>
                {t.welcomePrefix}, {displayName}
              </h1>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
              {activeSummary && (
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ minHeight: 40, padding: '0.35rem 0.8rem', fontSize: '0.85rem' }}
                  onClick={() => setQrModalSummary(activeSummary)}
                >
                  <QrCode size={16} />
                  <span>{t.nav.digitalQrBtn}</span>
                </button>
              )}

              <div
                className="status-chip"
                style={
                  apiOnline
                    ? undefined
                    : { background: 'var(--warning-bg)', color: 'var(--warning-text)' }
                }
              >
                <CheckCircle2 size={18} aria-hidden="true" />
                <span>{apiOnline ? t.apiConnected : t.apiOffline}</span>
              </div>
            </div>
          </div>
        </section>

        <SathiMascot userName={displayName} language={language} compact />

        {usingOfflineCache && (
          <div className="alert-warning" role="status">
            {language === 'mr'
              ? 'ऑफलाइन मोड सक्रिय — आजची जतन केलेली औषधे आणि योजना दाखवत आहे.'
              : language === 'hi'
              ? 'ऑफलाइन मोड सक्रिय — आज की सहेजी गई दवाइयाँ व योजना दिखा रहा है।'
              : 'Offline mode — showing your cached medicines and recovery plan.'}
          </div>
        )}

        {initialLoading && <SkeletonLoader rows={3} />}

        {(role === 'patient' || role === 'caregiver') &&
          activeTab === 'overview' &&
          !initialLoading && (
            <RecoveryProgressPath
              dischargeDate={activeSummary?.extractedPatientDetails?.dischargeDate}
              followUpDate={
                activeSummary?.plans?.[language]?.followUpDate ??
                activeSummary?.plans?.en?.followUpDate
              }
              checkInCount={updates.length}
              language={language}
            />
          )}

        {/* OVERVIEW OR FOCUSED VIEW */}
        {role === 'patient' && (activeTab === 'overview' || activeTab === 'documents') && (
          <>
            {activeTab === 'overview' && (
              <section className="grid-2" aria-label="Patient quick actions">
                <button
                  type="button"
                  className="persona-card"
                  style={{ borderColor: 'var(--brand-primary)' }}
                  onClick={() => onTabChange('documents')}
                >
                  <FileUp size={26} color="var(--brand-primary)" aria-hidden="true" />
                  <h2 style={{ margin: '0.35rem 0 0.15rem', fontSize: '1.1rem' }}>
                    {t.patientCards.uploadTitle}
                  </h2>
                  <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
                    {t.patientCards.uploadDesc}
                  </p>
                  <span className="status-chip">
                    {language === 'hi'
                      ? 'फोटो, PDF अपलोड या स्वयं भरें'
                      : language === 'mr'
                      ? 'फोटो, PDF अपलोड किंवा स्वतः भरा'
                      : 'Upload photo, PDF, or enter manually'}
                  </span>
                </button>

                <button
                  type="button"
                  className="persona-card"
                  style={{ borderColor: 'var(--brand-primary)' }}
                  onClick={() => onTabChange('plan')}
                >
                  <Volume2 size={26} color="var(--brand-primary)" aria-hidden="true" />
                  <h2 style={{ margin: '0.35rem 0 0.15rem', fontSize: '1.1rem' }}>
                    {t.patientCards.planTitle}
                  </h2>
                  <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
                    {t.patientCards.planDesc}
                  </p>
                  <span className="status-chip">
                    {language === 'hi'
                      ? 'सरल योजना और आवाज़ मार्गदर्शन'
                      : language === 'mr'
                      ? 'सोपी योजना आणि आवाज मार्गदर्शन'
                      : 'Simple schedule & spoken audio'}
                  </span>
                </button>

                <button
                  type="button"
                  className="persona-card"
                  style={{ borderColor: 'var(--brand-primary)' }}
                  onClick={() => onTabChange('reminders')}
                >
                  <BellRing size={26} color="var(--brand-primary)" aria-hidden="true" />
                  <h2 style={{ margin: '0.35rem 0 0.15rem', fontSize: '1.1rem' }}>
                    {t.patientCards.remindersTitle}
                  </h2>
                  <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
                    {t.patientCards.remindersDesc}
                  </p>
                  <span className="status-chip">
                    {language === 'hi'
                      ? 'दैनिक SMS व ईमेल अलर्ट'
                      : language === 'mr'
                      ? 'दैनंदिन SMS व ईमेल सूचना'
                      : 'Daily SMS & Email dose alerts'}
                  </span>
                </button>

                <button
                  type="button"
                  className="persona-card"
                  style={{ borderColor: 'var(--brand-primary)' }}
                  onClick={() => onTabChange('chat')}
                >
                  <MessageCircleQuestion size={26} color="var(--brand-primary)" aria-hidden="true" />
                  <h2 style={{ margin: '0.35rem 0 0.15rem', fontSize: '1.1rem' }}>
                    {t.patientCards.chatTitle}
                  </h2>
                  <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
                    {t.patientCards.chatDesc}
                  </p>
                  <span className="status-chip">
                    {language === 'hi'
                      ? 'आवाज़ और कागज़ आधारित उत्तर'
                      : language === 'mr'
                      ? 'आवाज आणि कागदावर आधारित उत्तरे'
                      : 'Voice & summary-based Q&A'}
                  </span>
                </button>
              </section>
            )}

            <UploadSummarySection
              session={session}
              language={language}
              summaries={summaries}
              activeSummary={activeSummary}
              onSummaryProcessed={async (summary) => {
                setErasedBanner(false);
                setSummaries((prev) => [
                  summary,
                  ...prev.filter((s) => s.summaryId !== summary.summaryId),
                ]);
                setActiveSummary(summary);
                await refreshCareState();
              }}
              onSelectSummary={setActiveSummary}
              onSummaryDeleted={async () => {
                await refreshCareState();
              }}
              onOpenDischargeCard={setQrModalSummary}
            />
          </>
        )}

        {activeSummary &&
          (role === 'patient' || role === 'caregiver') &&
          (activeTab === 'overview' || activeTab === 'plan') && (
            <RecoveryPlanSection summary={activeSummary} language={language} />
          )}

        {activeSummary &&
          (role === 'patient' || role === 'caregiver') &&
          (activeTab === 'overview' || activeTab === 'chat') && (
            <AskChatSection
              session={session}
              summaryId={activeSummary.summaryId}
              language={language}
            />
          )}

        {(role === 'patient' || role === 'caregiver') &&
          (activeTab === 'overview' || activeTab === 'reminders') && (
            <RemindersSection
              role={role}
              language={language}
              doses={doses}
              notifications={notifications}
              prefs={profile?.notificationPreferences}
              onMarkTaken={async (doseId) => {
                await markDoseTaken(session, doseId);
                pushToast('Medicine marked taken', 'success');
                await refreshCareState();
              }}
              onSimulateMissed={async (doseId) => {
                await simulateMissedDose(session, doseId);
                pushToast('Missed-dose alert triggered to caregiver', 'info');
                await refreshCareState();
              }}
              onMarkNotificationRead={async (id) => {
                await markNotificationRead(session, id);
                await refreshCareState();
              }}
              onMarkAllRead={async () => {
                await markAllNotificationsRead(session);
                await refreshCareState();
              }}
              onUpdatePrefs={handlePrefsUpdate}
              onCallDoctor={() => onTabChange('care')}
            />
          )}

        {role === 'caregiver' && activeTab === 'overview' && (
          <section className="card" style={{ borderColor: 'var(--brand-primary)' }}>
            <Users size={26} color="var(--brand-primary)" aria-hidden="true" />
            <h2 style={{ margin: '0.45rem 0 0.25rem' }}>{t.caregiverOverviewTitle}</h2>
            <p className="muted" style={{ marginBottom: '0.6rem' }}>
              {t.caregiverOverviewDesc}
            </p>
            <span className="status-chip">
              {language === 'hi'
                ? 'सक्रिय • परिवार अलर्ट (सहमति आधारित)'
                : language === 'mr'
                ? 'सक्रिय • कुटुंब सूचना (संमतीवर आधारित)'
                : 'Active • Linked Caregiver Alerts (Consent-Gated)'}
            </span>
          </section>
        )}

        {(role === 'clinic' || role === 'admin') &&
          (activeTab === 'overview' || activeTab === 'documents') && (
            <ClinicDashboardSection session={session} language={language} />
          )}

        {(role === 'clinic' || role === 'admin') && activeTab === 'documents' && (
          <UploadSummarySection
            session={session}
            language={language}
            summaries={summaries}
            activeSummary={activeSummary}
            onSummaryProcessed={async (summary) => {
              setSummaries((prev) => [
                summary,
                ...prev.filter((s) => s.summaryId !== summary.summaryId),
              ]);
              setActiveSummary(summary);
              await refreshCareState();
            }}
            onSelectSummary={setActiveSummary}
            onSummaryDeleted={async () => {
              await refreshCareState();
            }}
            onOpenDischargeCard={setQrModalSummary}
          />
        )}

        {(activeTab === 'workflow' ||
          ((role === 'clinic' || role === 'admin') && activeTab === 'overview')) && (
          <WorkflowTrackerSection
            session={session}
            role={role}
            language={language}
            workflows={workflows}
            onRefresh={refreshCareState}
          />
        )}

        {(role === 'clinic' || role === 'admin') &&
          (activeTab === 'analytics' || (role === 'admin' && activeTab === 'overview')) && (
            <AnalyticsDashboardSection session={session} language={language} />
          )}

        {activeTab === 'care' && (
          <AppointmentsAndConsultsSection
            session={session}
            role={role}
            language={language}
            profile={profile}
            appointments={appointments}
            consultations={consultations}
            updates={updates}
            feedbackList={feedbackList}
            onRefresh={refreshCareState}
          />
        )}

        {activeTab === 'fhir' && (
          <FhirAndMonitoringSection session={session} role={role} language={language} />
        )}

        {activeTab === 'security' && (
          <SecurityConsentAuditSection
            session={session}
            role={role}
            language={language}
            profile={profile}
            onProfileUpdated={setProfile}
          />
        )}

        {activeTab === 'overview' && (
          <section className="card" aria-labelledby="profile-heading">
            <h2 id="profile-heading" style={{ marginTop: 0, fontSize: '1.2rem' }}>
              {t.profileSectionTitle}
            </h2>
            <form onSubmit={handleSave} style={{ maxWidth: 560 }}>
              <div className="form-field">
                <label htmlFor="pref-fullname">{t.fullNameEditLabel}</label>
                <input
                  id="pref-fullname"
                  type="text"
                  value={fullNameInput}
                  onChange={(e) => setFullNameInput(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="pref-lang">{t.preferredLangLabel}</label>
                <select
                  id="pref-lang"
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value as LanguageCode)}
                >
                  <option value="mr">मराठी (Marathi)</option>
                  <option value="hi">हिंदी (Hindi)</option>
                  <option value="en">English</option>
                </select>
              </div>

              {role !== 'clinic' && role !== 'admin' && (
                <div className="form-field">
                  <label htmlFor="patient-phone">{t.phoneLabel}</label>
                  <input
                    id="patient-phone"
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="+91..."
                  />
                </div>
              )}

              {role === 'patient' && (
                <>
                  <div className="form-field">
                    <label htmlFor="caregiver-phone">{t.caregiverPhoneLabel}</label>
                    <input
                      id="caregiver-phone"
                      type="tel"
                      value={caregiverPhone}
                      onChange={(e) => setCaregiverPhone(e.target.value)}
                      placeholder="+91..."
                    />
                  </div>

                  <div className="form-field">
                    <label htmlFor="caregiver-email">{t.caregiverEmailLabel}</label>
                    <input
                      id="caregiver-email"
                      type="email"
                      value={caregiverEmail}
                      onChange={(e) => setCaregiverEmail(e.target.value)}
                      placeholder="family@example.com"
                    />
                  </div>

                  <div className="grid-2">
                    <div className="form-field">
                      <label htmlFor="emerg-name">{t.emergencyNameLabel}</label>
                      <input
                        id="emerg-name"
                        value={emergencyContactName}
                        onChange={(e) => setEmergencyContactName(e.target.value)}
                        placeholder={localizePersonName('Priya Kulkarni', language)}
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="emerg-phone">{t.emergencyPhoneLabel}</label>
                      <input
                        id="emerg-phone"
                        value={emergencyContactPhone}
                        onChange={(e) => setEmergencyContactPhone(e.target.value)}
                        placeholder="+91..."
                      />
                    </div>
                  </div>
                </>
              )}

              {savedBanner && (
                <p role="status" style={{ color: 'var(--brand-primary)', fontWeight: 700 }}>
                  {t.profileSavedMsg}
                </p>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                <button type="submit" className="btn btn-primary">
                  {t.saveProfileBtn}
                </button>

                {role === 'patient' && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ borderColor: '#b91c1c', color: '#b91c1c' }}
                    onClick={async () => {
                      await deleteAllMyPatientData(session);
                      setErasedBanner(true);
                      pushToast('All patient data erased', 'info');
                      await refreshCareState();
                    }}
                  >
                    <Trash2 size={18} aria-hidden="true" />
                    <span>{t.privacySection.eraseAllBtn}</span>
                  </button>
                )}
              </div>

              {erasedBanner && (
                <p role="status" style={{ color: '#b91c1c', fontWeight: 700 }}>
                  {t.privacySection.erasedMsg}
                </p>
              )}
            </form>
          </section>
        )}
      </div>

      <DischargeCardModal
        open={qrModalSummary !== null}
        onClose={() => setQrModalSummary(null)}
        summary={qrModalSummary}
        profile={profile}
        language={language}
      />
    </div>
  );
}
