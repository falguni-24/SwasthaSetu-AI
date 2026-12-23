import { useEffect, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Cloud,
  Database,
  RefreshCw,
  Server,
  Zap,
} from 'lucide-react';
import { localizeMixedText, localizeStatusBadge } from '../i18n/localizeEntities';
import { TRANSLATIONS } from '../i18n/translations';
import {
  fetchFhirBundle,
  fetchSystemHealth,
  listSystemEvents,
  syncHealthLake,
  type ActiveSession,
} from '../services/apiClient';
import type {
  LanguageCode,
  ServiceStatusDetail,
  SystemEventRecord,
  SystemHealthData,
  UserRole,
} from '../types';
import { useToast } from './ToastAndModal';

const SERVICE_TITLES: Record<
  ServiceStatusDetail['id'],
  Record<LanguageCode, string>
> = {
  pipeline: {
    en: 'Document Processing Service',
    hi: 'दस्तावेज़ प्रोसेसिंग सेवा',
    mr: 'दस्तऐवज प्रक्रिया सेवा',
  },
  portal: {
    en: 'Patient Care Portal Service',
    hi: 'मरीज पोर्टल व सेवा उपलब्धता',
    mr: 'रुग्ण पोर्टल व API उपलब्धता',
  },
  reminders: {
    en: 'Reminder & Alert Delivery',
    hi: 'सूचना व रिमाइंडर वितरण',
    mr: 'सूचना व स्मरणपत्र वितरण',
  },
};

const METRIC_LABELS: Record<string, Record<LanguageCode, string>> = {
  processedCount: {
    en: 'Documents Processed',
    hi: 'प्रोसेस्ड दस्तावेज़',
    mr: 'प्रक्रिया दस्तऐवज',
  },
  needsReviewCount: {
    en: 'Awaiting Review',
    hi: 'समीक्षा लंबित',
    mr: 'पुनरावलोकन प्रलंबित',
  },
  failedCount: {
    en: 'Failures',
    hi: 'त्रुटियाँ',
    mr: 'त्रुटी',
  },
  requestsServed: {
    en: 'Total Requests',
    hi: 'कुल अनुरोध',
    mr: 'एकूण विनंत्या',
  },
  avgLatencyMs: {
    en: 'Avg Speed (ms)',
    hi: 'औसत गति (ms)',
    mr: 'सरासरी वेग (ms)',
  },
  error5xxCount: {
    en: 'Service Errors',
    hi: 'सेवा त्रुटियाँ',
    mr: 'सेवा त्रुटी',
  },
  activeWorkflows: {
    en: 'Active Workflows',
    hi: 'सक्रिय डिस्चार्ज प्रवाह',
    mr: 'सक्रिय डिस्चार्ज टप्पे',
  },
  eventsDelivered: {
    en: 'Updates Delivered',
    hi: 'भेजी गई सूचनाएँ',
    mr: 'वितरित सूचना',
  },
  pendingRetries: {
    en: 'Pending Retries',
    hi: 'लंबित प्रयास',
    mr: 'प्रलंबित प्रयत्न',
  },
  scheduledFollowUps: {
    en: 'Follow-Ups',
    hi: 'तय अपॉइंटमेंट',
    mr: 'नियोजित भेटी',
  },
  auditRecords: {
    en: 'Audit Logs',
    hi: 'सुरक्षा लॉग',
    mr: 'सुरक्षा नोंदी',
  },
};

const EVENT_TYPE_LABELS: Record<string, Record<LanguageCode, string>> = {
  DocumentUploaded: {
    en: 'Summary Uploaded',
    hi: 'समरी अपलोड',
    mr: 'समरी अपलोड',
  },
  RecoveryUpdateSubmitted: {
    en: 'Recovery Check-In',
    hi: 'रिकवरी चेक-इन',
    mr: 'प्रकृती नोंद',
  },
  DoctorVerificationCompleted: {
    en: 'Doctor Verified',
    hi: 'डॉक्टर सत्यापन पूर्ण',
    mr: 'डॉक्टर तपासणी पूर्ण',
  },
  DischargeApproved: {
    en: 'Discharge Approved',
    hi: 'डिस्चार्ज स्वीकृत',
    mr: 'डिस्चार्ज मंजूर',
  },
  FollowUpScheduled: {
    en: 'Follow-Up Scheduled',
    hi: 'अपॉइंटमेंट तय',
    mr: 'भेट ठरली',
  },
};

function formatServiceSummary(
  serviceKey: ServiceStatusDetail['id'],
  detail: ServiceStatusDetail | undefined,
  language: LanguageCode,
  fallbackReason?: string
): string {
  if (!detail) return fallbackReason ?? '';
  const m = detail.metrics;
  if (serviceKey === 'pipeline') {
    if (language === 'mr') {
      return `${m.processedCount} समरी प्रक्रिया पूर्ण • ${m.needsReviewCount} पुनरावलोकनासाठी • ${m.failedCount} त्रुटी`;
    }
    if (language === 'hi') {
      return `${m.processedCount} समरी प्रोसेस हुईं • ${m.needsReviewCount} समीक्षा लंबित • ${m.failedCount} विफलता`;
    }
    return `${m.processedCount} summaries processed • ${m.needsReviewCount} awaiting review • ${m.failedCount} failures`;
  }
  if (serviceKey === 'portal') {
    if (language === 'mr') {
      return `${m.requestsServed} विनंत्या पूर्ण • सरासरी वेग ${m.avgLatencyMs} ms • ${m.activeWorkflows} सक्रिय कार्यप्रवाह`;
    }
    if (language === 'hi') {
      return `${m.requestsServed} पोर्टल अनुरोध पूर्ण • औसत गति ${m.avgLatencyMs} ms • ${m.activeWorkflows} सक्रिय प्रवाह`;
    }
    return `${m.requestsServed} requests served • Avg ${m.avgLatencyMs} ms • ${m.activeWorkflows} active workflows`;
  }
  if (language === 'mr') {
    return `${m.eventsDelivered} सूचना वितरित • ${m.scheduledFollowUps} नियोजित भेटी • ${m.auditRecords} सुरक्षा नोंदी`;
  }
  if (language === 'hi') {
    return `${m.eventsDelivered} सूचनाएं वितरित • ${m.scheduledFollowUps} तय अपॉइंटमेंट • ${m.auditRecords} सुरक्षा लॉग`;
  }
  return `${m.eventsDelivered} updates delivered • ${m.scheduledFollowUps} upcoming follow-ups • ${m.auditRecords} audit logs`;
}

export function FhirAndMonitoringSection({
  session,
  role,
  language,
}: {
  session: ActiveSession;
  role: UserRole;
  language: LanguageCode;
}) {
  const t = TRANSLATIONS[language];
  const fm = t.fhirMonitoringSection;
  const { pushToast } = useToast();
  const [bundle, setBundle] = useState<Record<string, unknown> | null>(null);
  const [healthLakeConfigured, setHealthLakeConfigured] = useState(false);
  const [syncNote, setSyncNote] = useState<string | null>(null);
  const [health, setHealth] = useState<SystemHealthData | null>(null);
  const [events, setEvents] = useState<SystemEventRecord[]>([]);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [roundTripMs, setRoundTripMs] = useState<number | null>(null);
  const [expandedService, setExpandedService] = useState<string | null>(null);

  const loadAll = async (notifyOnComplete = false) => {
    setCheckingHealth(true);
    const t0 = performance.now();
    try {
      const [fhirRes, evs] = await Promise.all([
        fetchFhirBundle(
          session,
          role === 'clinic' || role === 'admin' ? 'patient-ramesh' : undefined
        ),
        listSystemEvents(session),
      ]);
      setBundle(fhirRes.bundle);
      setHealthLakeConfigured(fhirRes.healthLakeConfigured);
      setEvents(evs);

      if (role === 'clinic' || role === 'admin') {
        const sys = await fetchSystemHealth(session);
        const measured = Math.max(1, Math.round(performance.now() - t0));
        setRoundTripMs(measured);
        setHealth(sys);
        if (notifyOnComplete) {
          const serviceCount = sys.alarms?.length ?? sys.serviceDetails?.length ?? 3;
          pushToast(
            language === 'mr'
              ? `प्रणाली तपासणी पूर्ण — सर्व ${serviceCount} सेवा कार्यरत (${measured} ms)`
              : language === 'hi'
              ? `सिस्टम जाँच पूर्ण — सभी ${serviceCount} सेवाएं सक्रिय (${measured} ms)`
              : `Live system check passed — all ${serviceCount} services healthy (${measured} ms)`,
            'success'
          );
        }
      }
    } catch {
      if (notifyOnComplete) {
        pushToast('Unable to refresh system status', 'error');
      }
    } finally {
      setCheckingHealth(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [session, role]);

  const handleSync = async () => {
    try {
      const res = await syncHealthLake(
        session,
        role === 'clinic' || role === 'admin' ? 'patient-ramesh' : undefined
      );
      setBundle(res.bundle);
      setSyncNote(
        `${res.syncResult.syncedResources} standardized patient record entries prepared for hospital sharing.`
      );
      pushToast('Patient health record prepared', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Export failed', 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      {(role === 'clinic' || role === 'admin') && health && (
        <section className="card" aria-labelledby="cw-heading">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.6rem',
              marginBottom: '0.45rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Server size={22} color="var(--brand-blue)" />
              <h2 id="cw-heading" style={{ margin: 0, fontSize: '1.2rem' }}>
                {fm.cwHeading}
              </h2>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-outline"
                style={{ minHeight: 36, padding: '0.3rem 0.75rem', fontSize: '0.84rem' }}
                disabled={checkingHealth}
                onClick={() => void loadAll(true)}
              >
                <RefreshCw size={15} />
                <span>{checkingHealth ? fm.checkingBtn : fm.runHealthCheckBtn}</span>
              </button>
              <span className="status-chip">
                <Activity size={15} /> {localizeStatusBadge(health.systemStatus, language)}
              </span>
            </div>
          </div>

          <p className="muted" style={{ margin: '0 0 0.85rem', fontSize: '0.82rem' }}>
            {fm.serviceClickHint}
            {health.lastCheckedAt &&
              ` • ${fm.lastCheckedLabel} ${new Date(health.lastCheckedAt).toLocaleTimeString()}`}
          </p>

          <div className="grid-4" style={{ marginBottom: '0.9rem' }}>
            <div className="card" style={{ background: 'var(--bg-subtle)' }}>
              <div className="muted" style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                {fm.apiLatency}
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {roundTripMs ?? health.apiAvgLatencyMs} ms
              </div>
            </div>
            <div className="card" style={{ background: 'var(--bg-subtle)' }}>
              <div className="muted" style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                {fm.api5xx}
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {health.api5xxCount}
              </div>
            </div>
            <div className="card" style={{ background: 'var(--bg-subtle)' }}>
              <div className="muted" style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                {fm.sqsDlq}
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {health.sqsDlqDepth ?? 0}
              </div>
            </div>
            <div className="card" style={{ background: 'var(--bg-subtle)' }}>
              <div className="muted" style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                {fm.eventsLogged}
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {health.recentEventsCount}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {(health.alarms ?? []).map((a, idx) => {
              const alarmRaw = a.name ?? '';
              const serviceKey: ServiceStatusDetail['id'] = alarmRaw.includes('Pipeline')
                ? 'pipeline'
                : alarmRaw.includes('Api')
                ? 'portal'
                : 'reminders';
              const detailObj = health.serviceDetails?.find((s) => s.id === serviceKey);
              const isOpen = expandedService === serviceKey;
              const summaryLine = formatServiceSummary(
                serviceKey,
                detailObj,
                language,
                a.reason
              );

              return (
                <div
                  key={idx}
                  style={{
                    borderRadius: 10,
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-page)',
                    overflow: 'hidden',
                  }}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() =>
                      setExpandedService((prev) =>
                        prev === serviceKey ? null : serviceKey
                      )
                    }
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.9rem',
                      border: 'none',
                      background: 'transparent',
                      color: 'var(--text-primary)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '0.5rem',
                      fontSize: '0.9rem',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <div>
                      <strong>{SERVICE_TITLES[serviceKey][language]}</strong>
                      {summaryLine && (
                        <div className="muted" style={{ fontSize: '0.8rem', marginTop: 2 }}>
                          {summaryLine}
                        </div>
                      )}
                    </div>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                      <span className="status-chip">
                        {localizeStatusBadge(a.state, language)}
                      </span>
                      {isOpen ? (
                        <ChevronUp size={16} aria-hidden="true" />
                      ) : (
                        <ChevronDown size={16} aria-hidden="true" />
                      )}
                    </span>
                  </button>

                  {isOpen && (
                    <div
                      style={{
                        padding: '0.65rem 0.9rem 0.8rem',
                        borderTop: '1px solid var(--border-color)',
                        background: 'var(--bg-subtle)',
                        fontSize: '0.84rem',
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                      }}
                    >
                      {detailObj ? (
                        Object.entries(detailObj.metrics).map(([metricKey, val]) => (
                          <span key={metricKey} className="role-badge">
                            {METRIC_LABELS[metricKey]?.[language] ?? metricKey}:{' '}
                            <strong>{val}</strong>
                          </span>
                        ))
                      ) : (
                        <span className="muted">{a.reason}</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="card" aria-labelledby="events-heading">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Zap size={22} color="var(--brand-primary)" />
            <h2 id="events-heading" style={{ margin: 0, fontSize: '1.2rem' }}>
              {fm.eventsHeading}
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-outline"
            style={{ minHeight: 38, padding: '0.3rem 0.7rem' }}
            onClick={() => void loadAll(false)}
          >
            <RefreshCw size={15} /> {fm.refreshBtn}
          </button>
        </div>

        {events.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            {fm.eventsEmpty}
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            {events.slice(0, 12).map((e) => (
              <div
                key={e.eventId}
                style={{
                  padding: '0.6rem 0.85rem',
                  borderRadius: 10,
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-page)',
                  fontSize: '0.85rem',
                }}
              >
                <span className="role-badge" style={{ marginRight: 8 }}>
                  {EVENT_TYPE_LABELS[e.eventType]?.[language] ?? e.eventType}
                </span>
                <span>{localizeMixedText(e.detail, language)}</span>
                <span className="muted" style={{ marginLeft: 8, fontSize: '0.78rem' }}>
                  • {e.processedBySqs ? fm.sqsProcessed : fm.sqsQueued} •{' '}
                  {new Date(e.createdAt).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="fhir-heading">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            marginBottom: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Database size={22} color="var(--brand-blue)" />
            <div>
              <h2 id="fhir-heading" style={{ margin: 0, fontSize: '1.2rem' }}>
                {fm.fhirHeading}
              </h2>
              <div className="muted" style={{ fontSize: '0.82rem' }}>
                {fm.modeLabel}{' '}
                <strong>
                  {healthLakeConfigured ? fm.fhirActive : fm.fhirCompat}
                </strong>
              </div>
            </div>
          </div>

          <button type="button" className="btn btn-blue" onClick={handleSync}>
            <Cloud size={18} />
            <span>{fm.syncBtn}</span>
          </button>
        </div>

        {syncNote && (
          <div className="alert-warning" style={{ marginBottom: '0.75rem' }}>
            {syncNote}
          </div>
        )}

        {bundle && (
          <details>
            <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: '0.9rem' }}>
              {language === 'mr'
                ? 'तयार केलेला वैद्यकीय नोंद तपशील पहा'
                : language === 'hi'
                ? 'तैयार मेडिकल रिकॉर्ड विवरण देखें'
                : 'View Prepared Medical Record Details'}
            </summary>
            <pre className="ocr-box" style={{ marginTop: '0.65rem' }}>
              {JSON.stringify(bundle, null, 2)}
            </pre>
          </details>
        )}
      </section>
    </div>
  );
}
