import { useState, type FormEvent } from 'react';
import {
  Activity,
  Calendar,
  Check,
  MessageSquarePlus,
  PhoneCall,
  Star,
  XCircle,
} from 'lucide-react';
import {
  HOSPITAL_DEPARTMENTS,
  localizeDepartment,
  localizeMixedText,
  localizePersonName,
  localizeStatusBadge,
} from '../i18n/localizeEntities';
import { TRANSLATIONS } from '../i18n/translations';
import {
  createAppointment,
  createConsultation,
  submitFeedback,
  submitRecoveryUpdate,
  updateAppointmentState,
  updateConsultation,
  type ActiveSession,
} from '../services/apiClient';
import type {
  AppointmentRecord,
  ConsultationRequestRecord,
  LanguageCode,
  PatientFeedbackRecord,
  RecoveryUpdateRecord,
  UserProfile,
  UserRole,
} from '../types';
import { useToast } from './ToastAndModal';

interface Props {
  session: ActiveSession;
  role: UserRole;
  language: LanguageCode;
  profile: UserProfile | null;
  appointments: AppointmentRecord[];
  consultations: ConsultationRequestRecord[];
  updates: RecoveryUpdateRecord[];
  feedbackList: PatientFeedbackRecord[];
  onRefresh: () => Promise<void>;
}

export function AppointmentsAndConsultsSection({
  session,
  role,
  language,
  profile,
  appointments,
  consultations,
  updates,
  feedbackList,
  onRefresh,
}: Props) {
  const t = TRANSLATIONS[language];
  const cs = t.careSection;
  const { pushToast } = useToast();
  const [apptDoctor, setApptDoctor] = useState('Dr. Anjali Deshmukh');
  const [apptDept, setApptDept] = useState('Cardiology');
  const [apptDate, setApptDate] = useState('2026-12-28');

  const [consultDept, setConsultDept] = useState('Cardiology');
  const [consultReason, setConsultReason] = useState('');
  const [consultUrgency, setConsultUrgency] = useState<'routine' | 'priority'>('routine');

  const [painLevel, setPainLevel] = useState(2);
  const [symptomStatus, setSymptomStatus] =
    useState<RecoveryUpdateRecord['symptomStatus']>('improving');
  const [bpReading, setBpReading] = useState('122/78');
  const [updateNotes, setUpdateNotes] = useState('');

  const [rating, setRating] = useState(5);
  const [fbComments, setFbComments] = useState('');

  const handleScheduleAppt = async (e: FormEvent) => {
    e.preventDefault();
    await createAppointment(session, {
      doctorName: apptDoctor,
      department: apptDept,
      scheduledAt: `${apptDate}T10:30:00.000Z`,
    });
    pushToast('Follow-up appointment scheduled and reminder set', 'success');
    await onRefresh();
  };

  const handleConsult = async (e: FormEvent) => {
    e.preventDefault();
    if (!consultReason.trim()) return;
    await createConsultation(session, {
      department: consultDept,
      reason: consultReason,
      urgency: consultUrgency,
      preferredSlot: 'Next available OPD slot',
    });
    setConsultReason('');
    pushToast('Doctor consultation request sent', 'success');
    await onRefresh();
  };

  const handleRecoverySubmit = async (e: FormEvent) => {
    e.preventDefault();
    await submitRecoveryUpdate(session, {
      painLevel,
      symptomStatus,
      bpReading,
      notes: updateNotes || 'Feeling comfortable today.',
    });
    setUpdateNotes('');
    pushToast('Daily recovery check-in recorded', 'success');
    await onRefresh();
  };

  const handleFeedbackSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await submitFeedback(session, {
      department: apptDept,
      rating,
      clarityScore: rating,
      comments: fbComments || 'Clear recovery plan and reminders.',
    });
    setFbComments('');
    pushToast('Thank you for your feedback!', 'success');
    await onRefresh();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      <section className="card" style={{ background: 'var(--bg-subtle)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}>
          <PhoneCall size={20} color="#b91c1c" />
          <span>{cs.emergencyTitle}</span>
        </div>
        <p style={{ margin: '0.35rem 0 0' }}>
          {cs.familyContactPrefix}{' '}
          <strong>
            {localizePersonName(
              profile?.emergencyContactName ?? 'Priya Kulkarni',
              language
            )}
          </strong>{' '}
          ({profile?.emergencyContactPhone ?? profile?.caregiverPhone ?? '+919800000002'}) •{' '}
          <strong>{cs.helplineText}</strong>
        </p>
      </section>

      <div className="grid-2">
        <section className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.65rem' }}>
            <Calendar size={22} color="var(--brand-blue)" />
            <h3 style={{ margin: 0, fontSize: '1.12rem' }}>{cs.appointmentsTitle}</h3>
          </div>

          {(role === 'patient' || role === 'clinic' || role === 'admin') && (
            <form onSubmit={handleScheduleAppt} style={{ marginBottom: '0.85rem' }}>
              <div className="grid-2">
                <div className="form-field">
                  <label htmlFor="appt-doc">{cs.doctorLabel}</label>
                  <input
                    id="appt-doc"
                    value={apptDoctor}
                    onChange={(e) => setApptDoctor(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="appt-dept">{cs.deptLabel}</label>
                  <select
                    id="appt-dept"
                    value={apptDept}
                    onChange={(e) => setApptDept(e.target.value)}
                  >
                    {HOSPITAL_DEPARTMENTS.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {localizeDepartment(dept.id, language)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="appt-date">{cs.dateLabel}</label>
                  <input
                    id="appt-date"
                    type="date"
                    value={apptDate}
                    onChange={(e) => setApptDate(e.target.value)}
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-primary">
                {cs.scheduleApptBtn}
              </button>
            </form>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            {appointments.map((a) => (
              <div
                key={a.appointmentId}
                style={{
                  padding: '0.7rem',
                  borderRadius: 10,
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-page)',
                }}
              >
                <div style={{ fontWeight: 700 }}>
                  {localizePersonName(a.doctorName, language)} (
                  {localizeDepartment(a.department, language)})
                </div>
                <div className="muted" style={{ fontSize: '0.84rem' }}>
                  {a.scheduledAt.slice(0, 10)} • {localizeMixedText(a.location, language)} •{' '}
                  <strong>{localizeStatusBadge(a.status, language)}</strong>
                </div>
                {a.status === 'SCHEDULED' && (
                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.45rem' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ minHeight: 36, padding: '0.25rem 0.65rem', fontSize: '0.8rem' }}
                      onClick={async () => {
                        await updateAppointmentState(session, a.appointmentId, 'complete');
                        pushToast('Appointment marked completed', 'success');
                        await onRefresh();
                      }}
                    >
                      <Check size={14} /> {cs.completeBtn}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ minHeight: 36, padding: '0.25rem 0.65rem', fontSize: '0.8rem', borderColor: '#b91c1c', color: '#b91c1c' }}
                      onClick={async () => {
                        await updateAppointmentState(session, a.appointmentId, 'miss');
                        pushToast('Missed appointment alert sent to caregiver & doctor', 'info');
                        await onRefresh();
                      }}
                    >
                      <XCircle size={14} /> {cs.testMissedBtn}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.65rem' }}>
            <MessageSquarePlus size={22} color="var(--brand-primary)" />
            <h3 style={{ margin: 0, fontSize: '1.12rem' }}>{cs.consultTitle}</h3>
          </div>

          {(role === 'patient' || role === 'caregiver') && (
            <form onSubmit={handleConsult} style={{ marginBottom: '0.85rem' }}>
              <div className="form-field">
                <label htmlFor="consult-dept">{cs.deptLabel}</label>
                <select
                  id="consult-dept"
                  value={consultDept}
                  onChange={(e) => setConsultDept(e.target.value)}
                >
                  {HOSPITAL_DEPARTMENTS.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {localizeDepartment(dept.id, language)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="consult-reason">{cs.reasonLabel}</label>
                <input
                  id="consult-reason"
                  value={consultReason}
                  onChange={(e) => setConsultReason(e.target.value)}
                  placeholder={cs.reasonPlaceholder}
                />
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <select
                  aria-label="Urgency"
                  value={consultUrgency}
                  onChange={(e) =>
                    setConsultUrgency(e.target.value as 'routine' | 'priority')
                  }
                  style={{
                    minHeight: 44,
                    padding: '0.35rem 0.7rem',
                    borderRadius: 10,
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-input)',
                  }}
                >
                  <option value="routine">{cs.routineOption}</option>
                  <option value="priority">{cs.priorityOption}</option>
                </select>
                <button type="submit" className="btn btn-blue">
                  {cs.requestConsultBtn}
                </button>
              </div>
            </form>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            {consultations.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>
                {cs.noConsultsText}
              </p>
            ) : (
              consultations.map((c) => (
                <div
                  key={c.consultationId}
                  style={{
                    padding: '0.7rem',
                    borderRadius: 10,
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-page)',
                  }}
                >
                  <div style={{ fontWeight: 700 }}>
                    {localizePersonName(c.patientName, language)} —{' '}
                    {localizeDepartment(c.department, language)} (
                    {localizeStatusBadge(c.urgency, language)})
                  </div>
                  <div className="muted" style={{ fontSize: '0.85rem' }}>
                    {c.reason} • {cs.statusLabel}{' '}
                    <strong>{localizeStatusBadge(c.status, language)}</strong>
                  </div>
                  {(role === 'clinic' || role === 'admin') && c.status === 'PENDING' && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ marginTop: 6, minHeight: 36, padding: '0.25rem 0.7rem', fontSize: '0.8rem' }}
                      onClick={async () => {
                        await updateConsultation(session, c.consultationId, 'CONFIRMED');
                        pushToast('Consultation confirmed', 'success');
                        await onRefresh();
                      }}
                    >
                      {cs.confirmSlotBtn}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <div className="grid-2">
        <section className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.65rem' }}>
            <Activity size={22} color="var(--brand-primary)" />
            <h3 style={{ margin: 0, fontSize: '1.12rem' }}>{cs.recoveryTitle}</h3>
          </div>

          {(role === 'patient' || role === 'caregiver') && (
            <form onSubmit={handleRecoverySubmit} style={{ marginBottom: '0.9rem' }}>
              <div className="form-field">
                <label htmlFor="pain-range">
                  {cs.painLevelLabel} {painLevel}
                </label>
                <input
                  id="pain-range"
                  type="range"
                  min={1}
                  max={10}
                  value={painLevel}
                  onChange={(e) => setPainLevel(Number(e.target.value))}
                />
              </div>
              <div className="grid-2">
                <div className="form-field">
                  <label htmlFor="symp-status">{cs.feelLabel}</label>
                  <select
                    id="symp-status"
                    value={symptomStatus}
                    onChange={(e) =>
                      setSymptomStatus(
                        e.target.value as RecoveryUpdateRecord['symptomStatus']
                      )
                    }
                  >
                    <option value="improving">{localizeStatusBadge('improving', language)}</option>
                    <option value="stable">{localizeStatusBadge('stable', language)}</option>
                    <option value="needs_attention">{localizeStatusBadge('needs_attention', language)}</option>
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="bp-read">{cs.bpLabel}</label>
                  <input
                    id="bp-read"
                    value={bpReading}
                    onChange={(e) => setBpReading(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-field">
                <label htmlFor="rec-notes">{cs.notesLabel}</label>
                <input
                  id="rec-notes"
                  value={updateNotes}
                  onChange={(e) => setUpdateNotes(e.target.value)}
                  placeholder={cs.notesPlaceholder}
                />
              </div>
              <button type="submit" className="btn btn-primary">
                {cs.submitCheckinBtn}
              </button>
            </form>
          )}

          <div className="timeline-list">
            {updates.map((u) => (
              <div key={u.updateId} className="timeline-item">
                <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                  {localizeStatusBadge(u.symptomStatus, language)} • {cs.painWord} {u.painLevel}/10{' '}
                  {u.bpReading ? `• ${cs.bpWord} ${u.bpReading}` : ''}
                </div>
                <div className="muted" style={{ fontSize: '0.84rem' }}>
                  {u.notes} ({new Date(u.createdAt).toLocaleDateString()})
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.65rem' }}>
            <Star size={22} color="#d97706" />
            <h3 style={{ margin: 0, fontSize: '1.12rem' }}>{cs.feedbackTitle}</h3>
          </div>

          {(role === 'patient' || role === 'caregiver') && (
            <form onSubmit={handleFeedbackSubmit} style={{ marginBottom: '0.9rem' }}>
              <div className="form-field">
                <label htmlFor="fb-rating">
                  {cs.ratingLabel} {rating} ★
                </label>
                <select
                  id="fb-rating"
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                >
                  <option value={5}>{cs.stars5}</option>
                  <option value={4}>{cs.stars4}</option>
                  <option value={3}>{cs.stars3}</option>
                  <option value={2}>{cs.stars2}</option>
                  <option value={1}>{cs.stars1}</option>
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="fb-comments">{cs.commentsLabel}</label>
                <input
                  id="fb-comments"
                  value={fbComments}
                  onChange={(e) => setFbComments(e.target.value)}
                  placeholder={cs.commentsPlaceholder}
                />
              </div>
              <button type="submit" className="btn btn-blue">
                {cs.submitFeedbackBtn}
              </button>
            </form>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {feedbackList.map((f) => (
              <div
                key={f.feedbackId}
                style={{
                  padding: '0.65rem',
                  borderRadius: 10,
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-page)',
                  fontSize: '0.86rem',
                }}
              >
                <strong>
                  {f.rating} ★ ({localizeDepartment(f.department, language)})
                </strong>{' '}
                — {f.comments}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
