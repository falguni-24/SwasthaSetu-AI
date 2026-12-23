import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Edit3,
  FilePlus2,
  FileText,
  Plus,
  QrCode,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  FriendlyEmptyState,
  LottieIllustration,
  RetryErrorState,
} from '../design';
import { TRANSLATIONS } from '../i18n/translations';
import {
  HOSPITAL_DEPARTMENTS,
  localizeDepartment,
  localizePersonName,
} from '../i18n/localizeEntities';
import {
  deleteSummaryData,
  IS_DEMO_ENABLED,
  processSummaryOcr,
  requestSummaryUploadUrl,
  updateExtractedSummary,
  uploadFileToPresignedUrl,
  type ActiveSession,
} from '../services/apiClient';
import type {
  DischargeSummaryRecord,
  DocumentCategory,
  LanguageCode,
} from '../types';
import { Modal, useToast } from './ToastAndModal';

interface UploadSummarySectionProps {
  session: ActiveSession;
  language: LanguageCode;
  summaries: DischargeSummaryRecord[];
  activeSummary: DischargeSummaryRecord | null;
  onSummaryProcessed: (summary: DischargeSummaryRecord) => void;
  onSelectSummary: (summary: DischargeSummaryRecord) => void;
  onSummaryDeleted: (summaryId: string) => void;
  onOpenDischargeCard?: (summary: DischargeSummaryRecord) => void;
}

export function UploadSummarySection({
  session,
  language,
  summaries,
  activeSummary,
  onSummaryProcessed,
  onSelectSummary,
  onSummaryDeleted,
  onOpenDischargeCard,
}: UploadSummarySectionProps) {
  const t = TRANSLATIONS[language];
  const { pushToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [scanStep, setScanStep] = useState(0);
  const [lastUploadRetry, setLastUploadRetry] = useState<(() => void) | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [category, setCategory] = useState<DocumentCategory>('discharge_summary');
  const [searchQuery, setSearchQuery] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [editDoctor, setEditDoctor] = useState('');
  const [editDept, setEditDept] = useState('');
  const [editDiagnosis, setEditDiagnosis] = useState('');

  const [customOpen, setCustomOpen] = useState(false);
  const [useRawPaste, setUseRawPaste] = useState(false);
  const [rawPasteText, setRawPasteText] = useState('');
  const [customPatient, setCustomPatient] = useState('');
  const [customDoctor, setCustomDoctor] = useState('Dr. Anjali Deshmukh');
  const [customDept, setCustomDept] = useState('General Medicine');
  const [customDiag, setCustomDiag] = useState('');
  const [customDiet, setCustomDiet] = useState('');
  const [customActivity, setCustomActivity] = useState('');
  const [customWarnings, setCustomWarnings] = useState('');
  const [customFollowUp, setCustomFollowUp] = useState('2026-12-30');
  const [customMeds, setCustomMeds] = useState<
    Array<{ name: string; dosage: string; timing: string }>
  >([{ name: 'Paracetamol', dosage: '500 mg', timing: '1 tablet after meal (Morning)' }]);

  useEffect(() => {
    if (!busy) {
      setScanStep(0);
      return;
    }
    const timer = window.setInterval(() => {
      setScanStep((prev) => (prev < 4 ? prev + 1 : 4));
    }, 150);
    return () => window.clearInterval(timer);
  }, [busy]);

  const runUploadPipeline = async (
    fileName: string,
    contentType: string,
    blob: Blob
  ) => {
    setBusy(true);
    setScanStep(0);
    setErrorMsg(null);
    setLastUploadRetry(() => () => void runUploadPipeline(fileName, contentType, blob));
    try {
      const { summaryId, uploadUrl } = await requestSummaryUploadUrl(
        session,
        fileName,
        contentType,
        category
      );
      await uploadFileToPresignedUrl(uploadUrl, blob, contentType);
      const processed = await processSummaryOcr(session, summaryId);
      onSummaryProcessed(processed);
      pushToast(
        processed.needsHumanReview
          ? 'Summary saved — unclear lines flagged for doctor review'
          : 'Discharge summary processed and ready',
        processed.needsHumanReview ? 'info' : 'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      setErrorMsg(msg);
      pushToast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await runUploadPipeline(file.name, file.type || 'application/pdf', file);
    e.target.value = '';
  };

  const handleDemoSample = async (kind: 'clean' | 'blurry') => {
    const fileName =
      kind === 'clean'
        ? 'cardiac_discharge_summary.pdf'
        : 'blurry_handwritten_scan.png';
    const contentType = kind === 'clean' ? 'application/pdf' : 'image/png';
    const blob = new Blob([`Synthetic sample: ${fileName}`], { type: contentType });
    await runUploadPipeline(fileName, contentType, blob);
  };

  const handleCustomSubmit = async (e: FormEvent) => {
    e.preventDefault();
    let structuredText = rawPasteText.trim();
    if (!useRawPaste) {
      const medLines = customMeds
        .filter((m) => m.name.trim())
        .map(
          (m, i) =>
            `${i + 1}. Tab ${m.name.trim()} ${m.dosage.trim() || '1 tablet'} - ${m.timing}`
        );
      const patientLine = customPatient.trim() || 'Patient';
      const docLine = customDoctor.trim() || 'Dr. Anjali Deshmukh';
      structuredText = [
        'CITY CARE HOSPITAL - DISCHARGE SUMMARY',
        `Patient Name: ${patientLine}`,
        `Department: ${customDept}`,
        `Doctor: ${docLine}`,
        `Diagnosis: ${customDiag.trim() || 'Post-hospital recovery care'}`,
        'Medications on Discharge:',
        ...(medLines.length > 0
          ? medLines
          : ['1. Tab Paracetamol 500 mg - Morning after breakfast']),
        `Diet: ${customDiet.trim() || t.uploadSection.customDietPlaceholder}`,
        `Activity: ${customActivity.trim() || t.uploadSection.customActivityPlaceholder}`,
        `Warning Signs: ${customWarnings.trim() || t.uploadSection.customWarningPlaceholder} - call doctor immediately.`,
        `Follow-up: ${customDept} OPD on ${customFollowUp || '2026-12-30'} at 10:30 AM with ${docLine}.`,
      ].join('\n');
    }
    if (!structuredText) return;

    const slug = (customPatient || 'custom')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .slice(0, 24);
    const fileName = `${slug || 'custom'}_${category}.txt`;
    const blob = new Blob([structuredText], { type: 'text/plain' });
    await runUploadPipeline(fileName, 'text/plain', blob);
    setCustomOpen(false);
  };

  const openEditor = () => {
    if (!activeSummary) return;
    setEditDoctor(
      activeSummary.extractedPatientDetails?.attendingDoctor ??
        'Dr. Anjali Deshmukh'
    );
    setEditDept(
      activeSummary.extractedPatientDetails?.department ??
        activeSummary.department ??
        'Cardiology'
    );
    setEditDiagnosis(activeSummary.plans?.en?.diagnosisSummary ?? '');
    setEditOpen(true);
  };

  const saveEdits = async () => {
    if (!activeSummary) return;
    const updated = await updateExtractedSummary(
      session,
      activeSummary.summaryId,
      { attendingDoctor: editDoctor, department: editDept },
      { diagnosisSummary: editDiagnosis }
    );
    onSummaryProcessed(updated);
    setEditOpen(false);
    pushToast('Extracted medical details saved & re-verified', 'success');
  };

  const filteredSummaries = summaries.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.fileName.toLowerCase().includes(q) ||
      (item.department ?? '').toLowerCase().includes(q) ||
      (item.documentCategory ?? '').toLowerCase().includes(q)
    );
  });

  return (
    <section className="card" aria-labelledby="upload-heading">
      <h2 id="upload-heading" style={{ marginTop: 0, fontSize: '1.25rem' }}>
        {t.uploadSection.heading}
      </h2>
      <p className="muted" style={{ marginTop: 0 }}>
        {t.uploadSection.instructions}
      </p>

      <div className="upload-zone">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,application/pdf,.txt"
          capture="environment"
          style={{ display: 'none' }}
          onChange={handleFileChange}
          aria-label={t.uploadSection.chooseFileBtn}
        />

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', alignItems: 'center' }}>
          <select
            aria-label="Document type"
            value={category}
            onChange={(e) => setCategory(e.target.value as DocumentCategory)}
            style={{
              minHeight: 46,
              padding: '0.45rem 0.75rem',
              borderRadius: 10,
              border: '2px solid var(--border-color)',
              background: 'var(--bg-input)',
            }}
          >
            <option value="discharge_summary">{t.uploadSection.docTypeDischarge}</option>
            <option value="prescription">{t.uploadSection.docTypePrescription}</option>
            <option value="medical_report">{t.uploadSection.docTypeReport}</option>
          </select>

          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
          >
            <Camera size={20} aria-hidden="true" />
            <span>
              {busy
                ? t.uploadSection.processingBtn
                : t.uploadSection.chooseFileBtn}
            </span>
          </button>

          <button
            type="button"
            className="btn btn-blue"
            disabled={busy}
            onClick={() => setCustomOpen((v) => !v)}
          >
            <FilePlus2 size={18} aria-hidden="true" />
            <span>{t.uploadSection.enterCustomBtn}</span>
          </button>

          {IS_DEMO_ENABLED && (
            <>
              <button
                type="button"
                className="btn btn-outline"
                disabled={busy}
                onClick={() => handleDemoSample('clean')}
              >
                <Sparkles size={18} aria-hidden="true" />
                <span>{t.uploadSection.demoCleanBtn}</span>
              </button>
              <button
                type="button"
                className="btn btn-outline"
                disabled={busy}
                onClick={() => handleDemoSample('blurry')}
              >
                <AlertTriangle size={18} color="#b45309" aria-hidden="true" />
                <span>{t.uploadSection.demoBlurryBtn}</span>
              </button>
            </>
          )}
        </div>

        {busy && (
          <div className="scan-laser-panel" role="status" aria-live="polite">
            <div className="scan-doc-preview" aria-hidden="true">
              <div className="scan-doc-line" style={{ width: '80%' }} />
              <div className="scan-doc-line" style={{ width: '62%' }} />
              <div className="scan-doc-line" style={{ width: '90%' }} />
              <div className="scan-doc-line" style={{ width: '74%' }} />
              <div className="scan-doc-line" style={{ width: '55%' }} />
              <div className="scan-laser-beam" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontWeight: 700, marginBottom: '0.45rem' }}>
                <LottieIllustration kind="documentScan" size={34} immediate />
                <span>
                  {language === 'mr'
                    ? `तुमची समरी वाचत आहे (${Math.round(((scanStep + 1) / 5) * 100)}%)`
                    : language === 'hi'
                    ? `आपकी समरी पढ़ रहे हैं (${Math.round(((scanStep + 1) / 5) * 100)}%)`
                    : `Preparing Your Care Plan (${Math.round(((scanStep + 1) / 5) * 100)}%)`}
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.28rem', fontSize: '0.88rem' }}>
                {(language === 'mr'
                  ? [
                      'कागद वाचत आहे...',
                      'औषधे आणि डोस शोधत आहे...',
                      'सोप्या भाषेत समजावून सांगत आहे...',
                      'मराठीत भाषांतर करत आहे...',
                      'आवाज मार्गदर्शन तयार करत आहे...',
                    ]
                  : language === 'hi'
                  ? [
                      'दस्तावेज़ पढ़ रहे हैं...',
                      'दवाइयाँ और खुराक पहचान रहे हैं...',
                      'आसान भाषा में समझा रहे हैं...',
                      'हिंदी/मराठी में अनुवाद कर रहे हैं...',
                      'आवाज़ मार्गदर्शन तैयार कर रहे हैं...',
                    ]
                  : [
                      'Reading document...',
                      'Finding medicines & doses...',
                      'Explaining in simple words...',
                      'Translating to your language...',
                      'Recording voice guide...',
                    ]
                ).map((stepText, i) => (
                  <div
                    key={stepText}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      fontWeight: i === scanStep ? 700 : 500,
                      color: i <= scanStep ? 'var(--brand-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    <CheckCircle2
                      size={15}
                      style={{ opacity: i <= scanStep ? 1 : 0.35 }}
                      aria-hidden="true"
                    />
                    <span>{stepText}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {errorMsg && (
          <RetryErrorState
            message={errorMsg}
            retryLabel={
              language === 'mr' ? 'पुन्हा प्रयत्न करा' : language === 'hi' ? 'फिर से प्रयास करें' : 'Try Again'
            }
            onRetry={lastUploadRetry ?? undefined}
          />
        )}

        {summaries.length === 0 && !busy && !customOpen && (
          <FriendlyEmptyState
            title={
              language === 'mr'
                ? 'आजची समरी अपलोड करून सुरुवात करा'
                : language === 'hi'
                ? 'अपनी पहली डिस्चार्ज समरी से शुरुआत करें'
                : 'Start with Your Discharge Summary'
            }
            description={
              language === 'mr'
                ? 'वरील बटणावरून फोटो किंवा PDF निवडा, किंवा डेमो नमुना पहा.'
                : language === 'hi'
                ? 'ऊपर दिए बटन से फोटो या PDF चुनें, या नीचे दिए सैंपल का उपयोग करें।'
                : 'Tap Choose Photo or PDF above, enter your medicines directly, or try a sample summary.'
            }
          />
        )}

        {customOpen && (
          <form
            onSubmit={handleCustomSubmit}
            className="card"
            style={{ background: 'var(--bg-card)', marginTop: '0.25rem' }}
          >
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.5rem',
                marginBottom: '0.75rem',
              }}
            >
              <h3 style={{ margin: 0, fontSize: '1.08rem' }}>
                {t.uploadSection.customFormTitle}
              </h3>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.84rem', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={useRawPaste}
                  onChange={(e) => setUseRawPaste(e.target.checked)}
                  style={{ width: 17, height: 17 }}
                />
                <span>{t.uploadSection.rawTextToggleLabel}</span>
              </label>
            </div>

            {useRawPaste ? (
              <div className="form-field">
                <textarea
                  rows={6}
                  value={rawPasteText}
                  onChange={(e) => setRawPasteText(e.target.value)}
                  placeholder={t.uploadSection.rawTextPlaceholder}
                />
              </div>
            ) : (
              <>
                <div className="grid-3">
                  <div className="form-field">
                    <label htmlFor="custom-pat">{t.uploadSection.customPatientLabel}</label>
                    <input
                      id="custom-pat"
                      required
                      value={customPatient}
                      onChange={(e) => setCustomPatient(e.target.value)}
                      placeholder="e.g. Suresh Patil"
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="custom-doc">{t.careSection.doctorLabel}</label>
                    <input
                      id="custom-doc"
                      value={customDoctor}
                      onChange={(e) => setCustomDoctor(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="custom-dept">{t.workflowSection.deptLabel}</label>
                    <select
                      id="custom-dept"
                      value={customDept}
                      onChange={(e) => setCustomDept(e.target.value)}
                    >
                      {HOSPITAL_DEPARTMENTS.map((dept) => (
                        <option key={dept.id} value={dept.id}>
                          {localizeDepartment(dept.id, language)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-field">
                  <label htmlFor="custom-diag">{t.uploadSection.diagSummaryLabel}</label>
                  <input
                    id="custom-diag"
                    required
                    value={customDiag}
                    onChange={(e) => setCustomDiag(e.target.value)}
                    placeholder={t.uploadSection.customDiagPlaceholder}
                  />
                </div>

                <div style={{ marginBottom: '0.85rem' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '0.45rem',
                    }}
                  >
                    <strong>{t.uploadSection.customMedsHeading}</strong>
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ minHeight: 36, padding: '0.25rem 0.65rem', fontSize: '0.82rem' }}
                      onClick={() =>
                        setCustomMeds((prev) => [
                          ...prev,
                          { name: '', dosage: '500 mg', timing: '1 tablet at bedtime (Night)' },
                        ])
                      }
                    >
                      <Plus size={14} /> {t.uploadSection.addMedBtn}
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {customMeds.map((med, idx) => (
                      <div
                        key={idx}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                          gap: '0.45rem',
                          alignItems: 'center',
                        }}
                      >
                        <input
                          value={med.name}
                          onChange={(e) =>
                            setCustomMeds((prev) =>
                              prev.map((m, i) =>
                                i === idx ? { ...m, name: e.target.value } : m
                              )
                            )
                          }
                          placeholder={t.uploadSection.medNamePlaceholder}
                          style={{
                            minHeight: 42,
                            padding: '0.4rem 0.65rem',
                            borderRadius: 8,
                            border: '1px solid var(--border-color)',
                            background: 'var(--bg-input)',
                          }}
                        />
                        <input
                          value={med.dosage}
                          onChange={(e) =>
                            setCustomMeds((prev) =>
                              prev.map((m, i) =>
                                i === idx ? { ...m, dosage: e.target.value } : m
                              )
                            )
                          }
                          placeholder={t.uploadSection.medDosePlaceholder}
                          style={{
                            minHeight: 42,
                            padding: '0.4rem 0.65rem',
                            borderRadius: 8,
                            border: '1px solid var(--border-color)',
                            background: 'var(--bg-input)',
                          }}
                        />
                        <select
                          value={med.timing}
                          onChange={(e) =>
                            setCustomMeds((prev) =>
                              prev.map((m, i) =>
                                i === idx ? { ...m, timing: e.target.value } : m
                              )
                            )
                          }
                          style={{
                            minHeight: 42,
                            padding: '0.4rem 0.65rem',
                            borderRadius: 8,
                            border: '1px solid var(--border-color)',
                            background: 'var(--bg-input)',
                          }}
                        >
                          <option value="1 tablet after breakfast (Morning)">
                            {t.planSection.morning}
                          </option>
                          <option value="1 tablet after lunch (Afternoon)">
                            {t.planSection.afternoon}
                          </option>
                          <option value="1 tablet at bedtime (Night)">
                            {t.planSection.night}
                          </option>
                          <option value="1-0-1 Morning and Night">
                            {t.planSection.morning} + {t.planSection.night} (1-0-1)
                          </option>
                        </select>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid-2">
                  <div className="form-field">
                    <label htmlFor="custom-diet">{t.planSection.dietTitle}</label>
                    <input
                      id="custom-diet"
                      value={customDiet}
                      onChange={(e) => setCustomDiet(e.target.value)}
                      placeholder={t.uploadSection.customDietPlaceholder}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="custom-act">{t.planSection.activityTitle}</label>
                    <input
                      id="custom-act"
                      value={customActivity}
                      onChange={(e) => setCustomActivity(e.target.value)}
                      placeholder={t.uploadSection.customActivityPlaceholder}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="custom-warn">{t.planSection.warningTitle}</label>
                    <input
                      id="custom-warn"
                      value={customWarnings}
                      onChange={(e) => setCustomWarnings(e.target.value)}
                      placeholder={t.uploadSection.customWarningPlaceholder}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="custom-fu">{t.planSection.followUpTitle}</label>
                    <input
                      id="custom-fu"
                      type="date"
                      value={customFollowUp}
                      onChange={(e) => setCustomFollowUp(e.target.value)}
                    />
                  </div>
                </div>
              </>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                <CheckCircle2 size={18} />
                <span>{t.uploadSection.saveAndProcessBtn}</span>
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setCustomOpen(false)}
              >
                {t.uploadSection.cancelBtn}
              </button>
            </div>
          </form>
        )}
      </div>

      {summaries.length > 0 && (
        <div style={{ marginTop: '1rem' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.5rem',
              marginBottom: '0.55rem',
            }}
          >
            <h3 style={{ margin: 0, fontSize: '1rem' }}>
              {t.uploadSection.historyTitle} ({filteredSummaries.length})
            </h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Search size={16} color="var(--text-secondary)" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.uploadSection.searchReportsPlaceholder}
                aria-label="Search uploaded reports"
                style={{
                  minHeight: 38,
                  padding: '0.3rem 0.65rem',
                  borderRadius: 8,
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-input)',
                }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {filteredSummaries.map((item) => (
              <button
                key={item.summaryId}
                type="button"
                className={`btn ${
                  activeSummary?.summaryId === item.summaryId
                    ? 'btn-primary'
                    : 'btn-outline'
                }`}
                style={{ minHeight: 42, padding: '0.4rem 0.85rem', fontSize: '0.88rem' }}
                onClick={() => onSelectSummary(item)}
              >
                <FileText size={16} aria-hidden="true" />
                <span>{item.fileName}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {activeSummary && (
        <div
          style={{
            marginTop: '1.1rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.9rem',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
            <span
              className="status-chip"
              style={
                activeSummary.needsHumanReview
                  ? { background: 'var(--warning-bg)', color: 'var(--warning-text)' }
                  : undefined
              }
            >
              {activeSummary.needsHumanReview ? (
                <AlertTriangle size={18} aria-hidden="true" />
              ) : (
                <CheckCircle2 size={18} aria-hidden="true" />
              )}
              <span>
                {activeSummary.needsHumanReview
                  ? t.uploadSection.reviewAlertTitle
                  : t.uploadSection.ocrVerifiedBadge}
              </span>
            </span>

            {activeSummary.ocrConfidenceAvg !== undefined && (
              <span className="role-badge">
                {t.uploadSection.avgConfidence}: {activeSummary.ocrConfidenceAvg}%
              </span>
            )}

            <button
              type="button"
              className="btn btn-outline"
              style={{ minHeight: 40, padding: '0.35rem 0.75rem', fontSize: '0.85rem' }}
              onClick={openEditor}
            >
              <Edit3 size={15} />
              <span>{t.uploadSection.editExtractedBtn}</span>
            </button>

            {onOpenDischargeCard && (
              <button
                type="button"
                className="btn btn-blue"
                style={{ minHeight: 40, padding: '0.35rem 0.75rem', fontSize: '0.85rem' }}
                onClick={() => onOpenDischargeCard(activeSummary)}
              >
                <QrCode size={15} />
                <span>{t.uploadSection.qrCardPdfBtn}</span>
              </button>
            )}

            <button
              type="button"
              className="btn btn-outline"
              style={{ minHeight: 40, padding: '0.35rem 0.75rem', fontSize: '0.85rem' }}
              onClick={async () => {
                await deleteSummaryData(session, activeSummary.summaryId);
                onSummaryDeleted(activeSummary.summaryId);
                pushToast('Summary & associated schedules deleted', 'info');
              }}
            >
              <Trash2 size={16} aria-hidden="true" />
              <span>{t.privacySection.deleteSummaryBtn}</span>
            </button>
          </div>

          {activeSummary.extractedPatientDetails && (
            <div
              className="card"
              style={{ background: 'var(--bg-subtle)', padding: '0.8rem 1rem', fontSize: '0.88rem' }}
            >
              <strong>{t.uploadSection.extractedMetadataLabel}</strong>{' '}
              {t.uploadSection.deptShortLabel}{' '}
              {localizeDepartment(
                activeSummary.extractedPatientDetails.department ?? activeSummary.department,
                language
              )}{' '}
              • {t.uploadSection.doctorShortLabel}{' '}
              {localizePersonName(
                activeSummary.extractedPatientDetails.attendingDoctor ?? 'Dr. Anjali Deshmukh',
                language
              )}
              {activeSummary.extractedPatientDetails.mrn
                ? ` • MRN: ${activeSummary.extractedPatientDetails.mrn}`
                : ''}
            </div>
          )}

          {activeSummary.needsHumanReview && (
            <div className="alert-warning" role="alert">
              <div style={{ fontWeight: 700, marginBottom: '0.35rem' }}>
                {t.uploadSection.reviewAlertTitle}
              </div>
              <p style={{ margin: '0 0 0.6rem' }}>{t.uploadSection.reviewAlertBody}</p>
              <ul style={{ margin: 0, paddingLeft: '1.25rem' }}>
                {activeSummary.lowConfidenceFlags.map((flag) => (
                  <li key={`${flag.lineNumber}-${flag.confidence}`}>
                    <strong>
                      Line {flag.lineNumber} ({flag.confidence}%):
                    </strong>{' '}
                    {flag.text}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {activeSummary.ocrText && (
            <div>
              <h3 style={{ margin: '0 0 0.4rem', fontSize: '1rem' }}>
                {t.uploadSection.extractedTextTitle}
              </h3>
              <pre className="ocr-box">{activeSummary.ocrText}</pre>
            </div>
          )}
        </div>
      )}

      <Modal
        open={editOpen}
        title={t.uploadSection.editModalTitle}
        onClose={() => setEditOpen(false)}
      >
        <div className="form-field">
          <label htmlFor="edit-dept">{t.workflowSection.deptLabel}</label>
          <select
            id="edit-dept"
            value={editDept}
            onChange={(e) => setEditDept(e.target.value)}
          >
            {!HOSPITAL_DEPARTMENTS.some((d) => d.id === editDept) && editDept && (
              <option value={editDept}>{editDept}</option>
            )}
            {HOSPITAL_DEPARTMENTS.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {localizeDepartment(dept.id, language)}
              </option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="edit-doc">{t.careSection.doctorLabel}</label>
          <input
            id="edit-doc"
            value={editDoctor}
            onChange={(e) => setEditDoctor(e.target.value)}
          />
        </div>
        <div className="form-field">
          <label htmlFor="edit-diag">{t.uploadSection.diagSummaryLabel}</label>
          <textarea
            id="edit-diag"
            rows={3}
            value={editDiagnosis}
            onChange={(e) => setEditDiagnosis(e.target.value)}
          />
        </div>
        <div style={{ display: 'flex', gap: '0.65rem' }}>
          <button type="button" className="btn btn-primary" onClick={saveEdits}>
            {t.uploadSection.saveChangesBtn}
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setEditOpen(false)}
          >
            {t.uploadSection.cancelBtn}
          </button>
        </div>
      </Modal>
    </section>
  );
}
