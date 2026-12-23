import { Download, PhoneCall, QrCode, ShieldCheck } from 'lucide-react';
import { localizeDepartment, localizePersonName } from '../i18n/localizeEntities';
import { TRANSLATIONS } from '../i18n/translations';
import type { DischargeSummaryRecord, LanguageCode, UserProfile } from '../types';
import { buildQrMatrix, downloadSummaryPdf } from '../utils/qrAndPdf';
import { Modal } from './ToastAndModal';

interface DischargeCardModalProps {
  open: boolean;
  onClose: () => void;
  summary: DischargeSummaryRecord | null;
  profile: UserProfile | null;
  language: LanguageCode;
}

export function DischargeCardModal({
  open,
  onClose,
  summary,
  profile,
  language,
}: DischargeCardModalProps) {
  if (!summary) return null;

  const t = TRANSLATIONS[language];
  const rawPatientName =
    summary.extractedPatientDetails?.patientDisplayName ??
    profile?.fullName ??
    'Patient';
  const patientName = localizePersonName(rawPatientName, language);
  const deptLabel = localizeDepartment(
    summary.department ?? summary.extractedPatientDetails?.department,
    language
  );
  const qrPayload = JSON.stringify({
    app: 'SwasthaSetu AI',
    summaryId: summary.summaryId,
    patientId: summary.patientId,
    verified: summary.doctorVerified,
    status: summary.status,
    followUp: summary.plans?.en?.followUpDate ?? 'TBD',
  });
  const matrix = buildQrMatrix(qrPayload);

  return (
    <Modal open={open} title={t.qrModal.modalTitle} onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div
          className="card"
          style={{
            background: 'linear-gradient(135deg, #0f766e 0%, #0284c7 100%)',
            color: '#ffffff',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              gap: '1rem',
              alignItems: 'center',
            }}
          >
            <div>
              <div style={{ fontSize: '0.82rem', opacity: 0.9, fontWeight: 700 }}>
                {t.qrModal.hospitalBadge}
              </div>
              <h4 style={{ margin: '0.3rem 0', fontSize: '1.35rem' }}>
                {patientName}
              </h4>
              <div style={{ fontSize: '0.9rem', opacity: 0.95 }}>
                {t.qrModal.summaryIdLabel} <strong>{summary.summaryId}</strong>
              </div>
              <div style={{ fontSize: '0.9rem', opacity: 0.95 }}>
                {t.qrModal.deptLabel} {deptLabel}
              </div>
              <div
                style={{
                  marginTop: '0.5rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  background: 'rgba(255,255,255,0.2)',
                  padding: '0.25rem 0.65rem',
                  borderRadius: 999,
                  fontSize: '0.82rem',
                  fontWeight: 700,
                }}
              >
                <ShieldCheck size={16} />
                <span>
                  {summary.doctorVerified
                    ? t.qrModal.verifiedDoctor
                    : summary.needsHumanReview
                    ? t.qrModal.pendingReview
                    : t.qrModal.ocrReady}
                </span>
              </div>
            </div>

            <div
              style={{
                background: '#ffffff',
                padding: '0.55rem',
                borderRadius: 12,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
              }}
            >
              <svg
                width="125"
                height="125"
                viewBox={`0 0 ${matrix.length} ${matrix.length}`}
                role="img"
                aria-label="Digital Discharge Verification QR Code"
              >
                <rect width={matrix.length} height={matrix.length} fill="#ffffff" />
                {matrix.map((row, r) =>
                  row.map((cell, c) =>
                    cell ? (
                      <rect
                        key={`${r}-${c}`}
                        x={c}
                        y={r}
                        width={1}
                        height={1}
                        fill="#0f172a"
                      />
                    ) : null
                  )
                )}
              </svg>
              <div
                style={{
                  color: '#0f172a',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  marginTop: 4,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 3,
                }}
              >
                <QrCode size={12} />
                <span>{summary.summaryId}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="card" style={{ background: 'var(--bg-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700 }}>
            <PhoneCall size={18} color="var(--brand-primary)" />
            <span>{t.qrModal.emergencyHeading}</span>
          </div>
          <p style={{ margin: '0.35rem 0 0' }}>
            {localizePersonName(profile?.emergencyContactName ?? 'Priya Kulkarni', language)}:{' '}
            <strong>{profile?.emergencyContactPhone ?? profile?.caregiverPhone ?? '+919800000002'}</strong>{' '}
            • {t.qrModal.hospitalHelpline}
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => downloadSummaryPdf(summary, language, rawPatientName)}
          >
            <Download size={18} />
            <span>{t.qrModal.downloadPdfBtn}</span>
          </button>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            {t.qrModal.closeBtn}
          </button>
        </div>
      </div>
    </Modal>
  );
}

