import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Clock,
  GitPullRequest,
  Plus,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  HOSPITAL_DEPARTMENTS,
  localizeDepartment,
  localizePersonName,
  localizeRole,
  localizeStatusBadge,
  localizeWorkflowStage,
} from '../i18n/localizeEntities';
import { TRANSLATIONS } from '../i18n/translations';
import {
  advanceWorkflow,
  createWorkflow,
  type ActiveSession,
} from '../services/apiClient';
import type { DischargeWorkflowCase, LanguageCode, UserRole } from '../types';
import { useToast } from './ToastAndModal';

interface WorkflowTrackerSectionProps {
  session: ActiveSession;
  role: UserRole;
  language: LanguageCode;
  workflows: DischargeWorkflowCase[];
  onRefresh: () => Promise<void>;
}

export function WorkflowTrackerSection({
  session,
  role,
  language,
  workflows,
  onRefresh,
}: WorkflowTrackerSectionProps) {
  const t = TRANSLATIONS[language];
  const wfText = t.workflowSection;
  const { pushToast } = useToast();
  const [department, setDepartment] = useState('Cardiology');
  const [patientNameInput, setPatientNameInput] = useState('Ramesh Kulkarni');
  const [note, setNote] = useState('');
  const [actionNote, setActionNote] = useState('');
  const [busy, setBusy] = useState(false);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await createWorkflow(session, {
        patientId: 'patient-ramesh',
        patientName: patientNameInput.trim() || 'Ramesh Kulkarni',
        department,
        note: note || 'Submitted via clinical portal',
      });
      setNote('');
      pushToast('8-stage discharge workflow started', 'success');
      await onRefresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAdvance = async (
    workflowId: string,
    action: 'APPROVE' | 'REJECT' | 'RESUBMIT'
  ) => {
    setBusy(true);
    try {
      const updated = await advanceWorkflow(
        session,
        workflowId,
        action,
        actionNote || undefined
      );
      setActionNote('');
      pushToast(
        `Workflow ${action.toLowerCase()}d (Status: ${updated.overallStatus})`,
        action === 'REJECT' ? 'info' : 'success'
      );
      await onRefresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Action denied', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      className="card"
      style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}
      aria-labelledby="workflow-heading"
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <GitPullRequest size={24} color="var(--brand-blue)" />
        <div>
          <h2 id="workflow-heading" style={{ margin: 0, fontSize: '1.25rem' }}>
            {wfText.heading}
          </h2>
          <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
            {wfText.subtitle}
          </p>
        </div>
      </div>

      {(role === 'clinic' || role === 'admin') && (
        <form
          onSubmit={handleCreate}
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.65rem',
            alignItems: 'end',
            padding: '0.85rem',
            borderRadius: 12,
            background: 'var(--bg-subtle)',
          }}
        >
          <div className="form-field" style={{ margin: 0, minWidth: 170 }}>
            <label htmlFor="wf-patient">{wfText.patientLabel}</label>
            <input
              id="wf-patient"
              value={patientNameInput}
              onChange={(e) => setPatientNameInput(e.target.value)}
              placeholder="Ramesh Kulkarni"
            />
          </div>
          <div className="form-field" style={{ margin: 0, minWidth: 180 }}>
            <label htmlFor="wf-dept">{wfText.deptLabel}</label>
            <select
              id="wf-dept"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
            >
              {HOSPITAL_DEPARTMENTS.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {localizeDepartment(dept.id, language)}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field" style={{ margin: 0, flex: '1 1 220px' }}>
            <label htmlFor="wf-note">{wfText.noteLabel}</label>
            <input
              id="wf-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={wfText.notePlaceholder}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            <Plus size={18} />
            <span>{wfText.submitBtn}</span>
          </button>
        </form>
      )}

      {workflows.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>
          {wfText.emptyText}
        </p>
      ) : (
        workflows.map((wf) => {
          const currentStage = wf.stages[wf.currentStageIndex];
          const canAct =
            (role === 'clinic' || role === 'admin') &&
            wf.overallStatus !== 'COMPLETED' &&
            currentStage?.requiredRole !== 'system';

          const statusChipStyle =
            wf.overallStatus === 'COMPLETED'
              ? { background: 'var(--success-bg)', color: 'var(--success-text)' }
              : wf.overallStatus === 'REJECTED'
              ? { background: 'var(--danger-bg)', color: 'var(--danger-text)' }
              : { background: 'var(--warning-bg)', color: 'var(--warning-text)' };

          return (
            <div
              key={wf.workflowId}
              className="card"
              style={{ border: '2px solid var(--border-color)' }}
            >
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.65rem',
                  marginBottom: '0.9rem',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1.08rem' }}>
                    {localizePersonName(wf.patientName, language)} —{' '}
                    {localizeDepartment(wf.department, language)}
                  </div>
                  <div className="muted" style={{ fontSize: '0.82rem' }}>
                    {wfText.workflowIdLabel} {wf.workflowId}
                  </div>
                </div>
                <span className="status-chip" style={statusChipStyle}>
                  {localizeStatusBadge(wf.overallStatus, language)}
                </span>
              </div>

              <div className="workflow-grid">
                {wf.stages.map((stage, idx) => {
                  const cardClass =
                    stage.status === 'REJECTED'
                      ? 'stage-card rejected'
                      : stage.status === 'COMPLETED' || stage.status === 'APPROVED'
                      ? 'stage-card done'
                      : idx === wf.currentStageIndex
                      ? 'stage-card active'
                      : 'stage-card';

                  return (
                    <div key={stage.stageId} className={cardClass}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: '0.35rem',
                          alignItems: 'center',
                          fontWeight: 700,
                          fontSize: '0.86rem',
                        }}
                      >
                        <span>
                          {localizeWorkflowStage(stage.stageId, stage.label, language)}
                        </span>
                        {stage.status === 'COMPLETED' ||
                        stage.status === 'APPROVED' ? (
                          <CheckCircle2 size={16} color="var(--brand-primary)" />
                        ) : stage.status === 'REJECTED' ? (
                          <XCircle size={16} color="#b91c1c" />
                        ) : (
                          <Clock size={16} color="#d97706" />
                        )}
                      </div>
                      <div className="muted" style={{ fontSize: '0.76rem', marginTop: 4 }}>
                        {wfText.rolePrefix} {localizeRole(stage.requiredRole, language)} •{' '}
                        <strong>{localizeStatusBadge(stage.status, language)}</strong>
                      </div>
                      {stage.updatedAt && (
                        <div className="muted" style={{ fontSize: '0.72rem', marginTop: 2 }}>
                          {new Date(stage.updatedAt).toLocaleString()}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {canAct && currentStage && (
                <div
                  style={{
                    marginTop: '0.95rem',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.6rem',
                    alignItems: 'center',
                  }}
                >
                  <input
                    type="text"
                    value={actionNote}
                    onChange={(e) => setActionNote(e.target.value)}
                    placeholder={`${wfText.actionNotePlaceholderPrefix} ${localizeWorkflowStage(
                      currentStage.stageId,
                      currentStage.label,
                      language
                    )}...`}
                    style={{
                      flex: '1 1 200px',
                      minHeight: 44,
                      padding: '0.45rem 0.75rem',
                      borderRadius: 10,
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-input)',
                    }}
                  />
                  {currentStage.status === 'REJECTED' ? (
                    <button
                      type="button"
                      className="btn btn-blue"
                      disabled={busy}
                      onClick={() => handleAdvance(wf.workflowId, 'RESUBMIT')}
                    >
                      <RotateCcw size={16} />
                      <span>{wfText.resubmitBtn}</span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={busy}
                        onClick={() => handleAdvance(wf.workflowId, 'APPROVE')}
                      >
                        <CheckCircle2 size={16} />
                        <span>
                          {wfText.approveBtnPrefix} ({localizeRole(currentStage.requiredRole, language)})
                        </span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline"
                        style={{ borderColor: '#b91c1c', color: '#b91c1c' }}
                        disabled={busy}
                        onClick={() => handleAdvance(wf.workflowId, 'REJECT')}
                      >
                        <XCircle size={16} />
                        <span>{wfText.rejectBtn}</span>
                      </button>
                    </>
                  )}
                </div>
              )}

              {wf.history.length > 0 && (
                <details style={{ marginTop: '0.85rem' }}>
                  <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: '0.88rem' }}>
                    {wfText.auditSummary} ({wf.history.length})
                  </summary>
                  <div className="timeline-list" style={{ marginTop: '0.65rem' }}>
                    {wf.history.map((h, i) => (
                      <div key={i} className="timeline-item" style={{ fontSize: '0.84rem' }}>
                        <strong>
                          {localizeWorkflowStage(h.stageId, h.stageId, language)} —{' '}
                          {localizeStatusBadge(h.status, language)}
                        </strong>{' '}
                        {wfText.byLabel} {localizePersonName(h.actorName, language)} (
                        {localizeRole(h.actorRole, language)})
                        <div className="muted">
                          {h.note} • {new Date(h.timestamp).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>
          );
        })
      )}
    </section>
  );
}

