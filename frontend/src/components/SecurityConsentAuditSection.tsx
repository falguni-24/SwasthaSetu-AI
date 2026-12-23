import { useEffect, useState } from 'react';
import { FileCheck2, KeyRound, Shield, ShieldCheck } from 'lucide-react';
import { localizeRole } from '../i18n/localizeEntities';
import { TRANSLATIONS } from '../i18n/translations';
import {
  getConsent,
  listAuditLogs,
  requestPasswordResetCognito,
  updateConsent,
  updateMyProfile,
  type ActiveSession,
} from '../services/apiClient';
import type {
  AuditLogRecord,
  LanguageCode,
  PatientConsentRecord,
  UserProfile,
  UserRole,
} from '../types';
import { useToast } from './ToastAndModal';

export function SecurityConsentAuditSection({
  session,
  role,
  language,
  profile,
  onProfileUpdated,
}: {
  session: ActiveSession;
  role: UserRole;
  language: LanguageCode;
  profile: UserProfile | null;
  onProfileUpdated: (p: UserProfile) => void;
}) {
  const t = TRANSLATIONS[language];
  const sc = t.securityConsentSection;
  const { pushToast } = useToast();
  const [consent, setConsent] = useState<PatientConsentRecord | null>(null);
  const [audits, setAudits] = useState<AuditLogRecord[]>([]);

  const load = async () => {
    try {
      if (role === 'patient' || role === 'caregiver') {
        setConsent(await getConsent(session));
      }
      if (role === 'patient' || role === 'admin' || role === 'clinic') {
        setAudits(await listAuditLogs(session));
      }
    } catch {
      // ignore if restricted
    }
  };

  useEffect(() => {
    void load();
  }, [session, role]);

  const toggleConsent = async (key: keyof Omit<PatientConsentRecord, 'patientId' | 'updatedAt'>) => {
    if (!consent || role !== 'patient') return;
    try {
      const updated = await updateConsent(session, { [key]: !consent[key] });
      setConsent(updated);
      pushToast('Patient sharing consent updated & audit logged', 'success');
      await load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Consent update failed', 'error');
    }
  };

  const toggleMfa = async () => {
    if (!profile) return;
    try {
      const updated = await updateMyProfile(session, {
        mfaEnabled: !profile.mfaEnabled,
      });
      onProfileUpdated(updated);
      pushToast(
        updated.mfaEnabled
          ? 'Two-step verification enabled'
          : 'Two-step verification disabled',
        'info'
      );
    } catch {
      pushToast('Could not update MFA setting', 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      <section className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
          <Shield size={22} color="var(--brand-primary)" />
          <h2 style={{ margin: 0, fontSize: '1.2rem' }}>
            {sc.securityHeading}
          </h2>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <span className="status-chip">
            <ShieldCheck size={16} /> {sc.kmsBadge}
          </span>

          <button type="button" className="btn btn-outline" onClick={toggleMfa}>
            <KeyRound size={17} />
            <span>
              {profile?.mfaEnabled ? sc.disableMfaBtn : sc.enableMfaBtn}
            </span>
          </button>

          <button
            type="button"
            className="btn btn-outline"
            onClick={async () => {
              try {
                const res = await requestPasswordResetCognito(profile?.email ?? '');
                pushToast(
                  session.mode === 'cognito'
                    ? 'Password reset code sent to your email'
                    : res.demoResetCode
                    ? `Verification code generated: ${res.demoResetCode}`
                    : 'Password reset instructions prepared for your email',
                  'info'
                );
              } catch (err) {
                pushToast(
                  err instanceof Error ? err.message : 'Could not initiate password reset',
                  'error'
                );
              }
            }}
          >
            {sc.resetPasswordBtn}
          </button>
        </div>
      </section>

      {consent && (
        <section className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.65rem' }}>
            <FileCheck2 size={22} color="var(--brand-blue)" />
            <h3 style={{ margin: 0, fontSize: '1.15rem' }}>
              {sc.consentHeading}
            </h3>
          </div>
          <p className="muted" style={{ marginTop: 0 }}>
            {sc.consentSubtitle}
          </p>

          <div className="grid-2">
            {(
              [
                ['sharePlanWithCaregiver', sc.sharePlan],
                ['shareMissedDoseAlerts', sc.shareMissed],
                ['shareAppointmentsWithCaregiver', sc.shareAppts],
                ['allowAnonymizedAnalytics', sc.allowAnalytics],
              ] as const
            ).map(([field, label]) => (
              <label
                key={field}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.65rem',
                  padding: '0.75rem',
                  borderRadius: 10,
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-page)',
                  cursor: role === 'patient' ? 'pointer' : 'default',
                  fontWeight: 600,
                }}
              >
                <input
                  type="checkbox"
                  checked={Boolean(consent[field])}
                  disabled={role !== 'patient'}
                  onChange={() => void toggleConsent(field)}
                  style={{ width: 20, height: 20 }}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </section>
      )}

      {audits.length > 0 && (
        <section className="card">
          <h3 style={{ marginTop: 0, fontSize: '1.15rem' }}>
            {sc.auditHeading} ({audits.length})
          </h3>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 560 }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--border-color)', textAlign: 'left' }}>
                  <th style={{ padding: '0.5rem' }}>{sc.timeCol}</th>
                  <th style={{ padding: '0.5rem' }}>{sc.actorRoleCol}</th>
                  <th style={{ padding: '0.5rem' }}>{sc.actionCol}</th>
                  <th style={{ padding: '0.5rem' }}>{sc.summaryCol}</th>
                </tr>
              </thead>
              <tbody>
                {audits.slice(0, 20).map((a) => (
                  <tr key={a.auditId} style={{ borderBottom: '1px solid var(--border-color)', fontSize: '0.85rem' }}>
                    <td style={{ padding: '0.5rem' }}>
                      {new Date(a.createdAt).toLocaleString()}
                    </td>
                    <td style={{ padding: '0.5rem' }}>
                      <span className="role-badge">{localizeRole(a.actorRole, language)}</span>
                    </td>
                    <td style={{ padding: '0.5rem', fontWeight: 700 }}>{a.action}</td>
                    <td style={{ padding: '0.5rem' }}>{a.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

