import { useEffect, useState } from 'react';
import { BarChart3, Filter, ShieldCheck } from 'lucide-react';
import {
  HOSPITAL_DEPARTMENTS,
  localizeDepartment,
} from '../i18n/localizeEntities';
import { TRANSLATIONS } from '../i18n/translations';
import { fetchAnalytics, type ActiveSession } from '../services/apiClient';
import type { AnalyticsData, LanguageCode } from '../types';
import { InteractiveBarChart, RecoveryTrendChart } from './SvgCharts';

export function AnalyticsDashboardSection({
  session,
  language,
}: {
  session: ActiveSession;
  language: LanguageCode;
}) {
  const t = TRANSLATIONS[language];
  const an = t.analyticsSection;
  const [department, setDepartment] = useState('all');
  const [range, setRange] = useState('30d');
  const [data, setData] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    fetchAnalytics(session, department, range)
      .then(setData)
      .catch(() => {});
  }, [session, department, range]);

  return (
    <section
      className="card"
      style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}
      aria-labelledby="analytics-heading"
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <BarChart3 size={24} color="var(--brand-blue)" />
          <div>
            <h2 id="analytics-heading" style={{ margin: 0, fontSize: '1.25rem' }}>
              {an.heading}
            </h2>
            <div className="muted" style={{ fontSize: '0.82rem' }}>
              {an.sourceLabel}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <Filter size={16} color="var(--text-secondary)" />
          <select
            aria-label="Filter by department"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            style={{
              minHeight: 40,
              padding: '0.3rem 0.65rem',
              borderRadius: 10,
              border: '1px solid var(--border-color)',
              background: 'var(--bg-input)',
            }}
          >
            <option value="all">{an.allDepartments}</option>
            {HOSPITAL_DEPARTMENTS.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {localizeDepartment(dept.id, language)}
              </option>
            ))}
          </select>

          <select
            aria-label="Select date range"
            value={range}
            onChange={(e) => setRange(e.target.value)}
            style={{
              minHeight: 40,
              padding: '0.3rem 0.65rem',
              borderRadius: 10,
              border: '1px solid var(--border-color)',
              background: 'var(--bg-input)',
            }}
          >
            <option value="7d">{an.last7Days}</option>
            <option value="30d">{an.last30Days}</option>
            <option value="90d">{an.last90Days}</option>
            <option value="all">{an.allTime}</option>
          </select>
        </div>
      </div>

      <div className="status-chip" style={{ width: 'fit-content' }}>
        <ShieldCheck size={16} />
        <span>{an.privacyBanner}</span>
      </div>

      {data && (
        <>
          <div className="grid-4">
            <div className="card" style={{ background: 'var(--bg-subtle)' }}>
              <div className="muted" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                {an.totalDischarged}
              </div>
              <div style={{ fontSize: '1.8rem', fontWeight: 700, color: 'var(--brand-primary)' }}>
                {data.summaryStats.totalDischargedPatients}
              </div>
            </div>

            <div className="card" style={{ background: 'var(--bg-subtle)' }}>
              <div className="muted" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                {an.followUpCompletion}
              </div>
              <div style={{ fontSize: '1.8rem', fontWeight: 700, color: 'var(--brand-blue)' }}>
                {data.summaryStats.followUpCompletionPercent}%
              </div>
            </div>

            <div className="card" style={{ background: 'var(--bg-subtle)' }}>
              <div className="muted" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                {an.pendingApprovals}
              </div>
              <div style={{ fontSize: '1.8rem', fontWeight: 700, color: '#d97706' }}>
                {data.summaryStats.pendingDischargeApprovals}
              </div>
            </div>

            <div className="card" style={{ background: 'var(--bg-subtle)' }}>
              <div className="muted" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                {an.patientSatisfaction} ({data.summaryStats.feedbackCount})
              </div>
              <div style={{ fontSize: '1.8rem', fontWeight: 700, color: 'var(--brand-primary)' }}>
                {data.summaryStats.averageSatisfactionRating} / 5
              </div>
            </div>
          </div>

          <div className="grid-2">
            <InteractiveBarChart
              title={an.deptDischargesTitle}
              items={data.departmentStats.map((d) => ({
                label: localizeDepartment(d.department, language),
                value: d.dischargedCount,
              }))}
              color="#0284c7"
            />
            <InteractiveBarChart
              title={an.dailyActivityTitle}
              items={data.dailyDischarges.map((d) => ({
                label: d.date,
                value: d.count,
              }))}
              color="#0f766e"
            />
          </div>

          <RecoveryTrendChart
            title={an.painTrendTitle}
            caption={an.painTrendCaption}
            points={data.recoveryTrend}
          />
        </>
      )}
    </section>
  );
}

