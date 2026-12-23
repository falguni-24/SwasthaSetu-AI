import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Search,
  Stethoscope,
} from 'lucide-react';
import {
  localizePersonName,
  localizeStatusBadge,
} from '../i18n/localizeEntities';
import { TRANSLATIONS } from '../i18n/translations';
import {
  fetchClinicDashboard,
  verifyClinicSummary,
  type ActiveSession,
} from '../services/apiClient';
import type { ClinicDashboardData, LanguageCode } from '../types';
import { useToast } from './ToastAndModal';

interface ClinicDashboardSectionProps {
  session: ActiveSession;
  language: LanguageCode;
}

export function ClinicDashboardSection({
  session,
  language,
}: ClinicDashboardSectionProps) {
  const t = TRANSLATIONS[language];
  const { pushToast } = useToast();
  const [data, setData] = useState<ClinicDashboardData | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const load = async () => {
    try {
      const dash = await fetchClinicDashboard(session);
      setData(dash);
    } catch {
      // Ignore if offline
    }
  };

  useEffect(() => {
    void load();
  }, [session]);

  const handleVerify = async (summaryId: string) => {
    setBusyId(summaryId);
    try {
      await verifyClinicSummary(session, summaryId);
      pushToast('Summary verified and approved by doctor', 'success');
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const filteredPatients = (data?.patients ?? []).filter((p) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      p.patientName.toLowerCase().includes(q) ||
      (p.latestFileName ?? '').toLowerCase().includes(q) ||
      (p.latestStatus ?? '').toLowerCase().includes(q)
    );
  });

  return (
    <section
      className="card"
      style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}
      aria-labelledby="clinic-dash-heading"
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.65rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Stethoscope size={24} color="var(--brand-primary)" aria-hidden="true" />
          <h2 id="clinic-dash-heading" style={{ margin: 0, fontSize: '1.25rem' }}>
            {t.clinicOverviewTitle}
          </h2>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <Search size={16} color="var(--text-secondary)" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.clinicSection.searchPlaceholder}
            aria-label="Filter patients or scans"
            style={{
              minHeight: 40,
              padding: '0.35rem 0.7rem',
              borderRadius: 10,
              border: '1px solid var(--border-color)',
              background: 'var(--bg-input)',
            }}
          />
        </div>
      </div>

      <p className="muted" style={{ margin: 0 }}>
        {t.clinicOverviewDesc}
      </p>

      {data && (
        <>
          <div className="grid-4">
            <div className="card" style={{ background: 'var(--bg-subtle)' }}>
              <div className="muted" style={{ fontSize: '0.85rem', fontWeight: 700 }}>
                {t.clinicSection.dischargedPatients}
              </div>
              <div style={{ fontSize: '1.9rem', fontWeight: 700, color: 'var(--brand-primary)' }}>
                {data.metrics.dischargedPatients}
              </div>
            </div>

            <div className="card" style={{ background: 'var(--bg-subtle)' }}>
              <div className="muted" style={{ fontSize: '0.85rem', fontWeight: 700 }}>
                {t.clinicSection.adherenceRate}
              </div>
              <div style={{ fontSize: '1.9rem', fontWeight: 700, color: 'var(--brand-primary)' }}>
                {data.metrics.overallAdherencePercent}%
              </div>
            </div>

            <div
              className="card"
              style={{
                background: data.metrics.totalMissed > 0 ? 'var(--danger-bg)' : 'var(--bg-page)',
              }}
            >
              <div className="muted" style={{ fontSize: '0.85rem', fontWeight: 700 }}>
                {t.clinicSection.missedDoses}
              </div>
              <div
                style={{
                  fontSize: '1.9rem',
                  fontWeight: 700,
                  color: data.metrics.totalMissed > 0 ? '#b91c1c' : 'var(--text-primary)',
                }}
              >
                {data.metrics.totalMissed}
              </div>
            </div>

            <div
              className="card"
              style={{
                background: data.metrics.needsReviewCount > 0 ? 'var(--warning-bg)' : 'var(--bg-page)',
              }}
            >
              <div className="muted" style={{ fontSize: '0.85rem', fontWeight: 700 }}>
                {t.clinicSection.pendingReviews}
              </div>
              <div
                style={{
                  fontSize: '1.9rem',
                  fontWeight: 700,
                  color: data.metrics.needsReviewCount > 0 ? '#d97706' : 'var(--text-primary)',
                }}
              >
                {data.metrics.needsReviewCount}
              </div>
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 620 }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--border-color)', textAlign: 'left' }}>
                  <th style={{ padding: '0.65rem' }}>{t.clinicSection.patientCol}</th>
                  <th style={{ padding: '0.65rem' }}>{t.clinicSection.statusCol}</th>
                  <th style={{ padding: '0.65rem' }}>{t.clinicSection.adherenceCol}</th>
                  <th style={{ padding: '0.65rem' }}>{t.clinicSection.missedCol}</th>
                  <th style={{ padding: '0.65rem' }}>{t.clinicSection.actionCol}</th>
                </tr>
              </thead>
              <tbody>
                {filteredPatients.map((row) => (
                  <tr
                    key={row.patientId}
                    style={{ borderBottom: '1px solid var(--border-color)' }}
                  >
                    <td style={{ padding: '0.75rem 0.65rem', fontWeight: 700 }}>
                      <div>{localizePersonName(row.patientName, language)}</div>
                      <div className="muted" style={{ fontSize: '0.8rem', fontWeight: 500 }}>
                        {row.latestFileName ?? t.clinicSection.noSummaryYet}
                      </div>
                    </td>

                    <td style={{ padding: '0.75rem 0.65rem' }}>
                      {row.needsHumanReview ? (
                        <span
                          className="status-chip"
                          style={{ background: 'var(--warning-bg)', color: 'var(--warning-text)' }}
                        >
                          <AlertTriangle size={15} aria-hidden="true" />
                          <span>
                            {localizeStatusBadge('NEEDS_REVIEW', language)} ({row.ocrConfidenceAvg ?? 0}%)
                          </span>
                        </span>
                      ) : row.latestSummaryId ? (
                        <span className="status-chip">
                          <CheckCircle2 size={15} aria-hidden="true" />
                          <span>
                            {localizeStatusBadge(row.latestStatus, language)} ({row.ocrConfidenceAvg ?? 100}%)
                          </span>
                        </span>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>

                    <td style={{ padding: '0.75rem 0.65rem', fontWeight: 700 }}>
                      {row.adherenceRatePercent}% ({row.takenCount}/{row.takenCount + row.missedCount + row.pendingCount})
                    </td>

                    <td
                      style={{
                        padding: '0.75rem 0.65rem',
                        fontWeight: 700,
                        color: row.missedCount > 0 ? '#b91c1c' : 'var(--text-primary)',
                      }}
                    >
                      {row.missedCount}
                    </td>

                    <td style={{ padding: '0.75rem 0.65rem' }}>
                      {row.latestSummaryId && row.needsHumanReview ? (
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ minHeight: 40, padding: '0.35rem 0.85rem', fontSize: '0.85rem' }}
                          disabled={busyId === row.latestSummaryId}
                          onClick={() => void handleVerify(row.latestSummaryId!)}
                        >
                          <ClipboardCheck size={16} aria-hidden="true" />
                          <span>{t.clinicSection.verifyBtn}</span>
                        </button>
                      ) : row.doctorVerified ? (
                        <span className="role-badge">{t.clinicSection.verifiedLabel}</span>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
