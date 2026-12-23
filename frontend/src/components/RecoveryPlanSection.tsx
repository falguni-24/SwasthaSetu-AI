import { useEffect, useState } from 'react';
import * as m from 'framer-motion/m';
import {
  Activity,
  AlertOctagon,
  CalendarClock,
  CheckCircle2,
  Moon,
  Sun,
  Sunrise,
  Utensils,
} from 'lucide-react';
import {
  AudioWaveformPlayer,
  LottieIllustration,
  useDesignMotion,
} from '../design';
import { localizeMixedText } from '../i18n/localizeEntities';
import { TRANSLATIONS } from '../i18n/translations';
import type { DischargeSummaryRecord, DoseSlot, LanguageCode } from '../types';
import {
  speakMultilingualText,
  stopSpeech,
  warmUpSpeechVoices,
} from '../utils/speechUtils';
import { useToast } from './ToastAndModal';

interface RecoveryPlanSectionProps {
  summary: DischargeSummaryRecord;
  language: LanguageCode;
  audioUrl?: string;
}

export function RecoveryPlanSection({
  summary,
  language,
  audioUrl,
}: RecoveryPlanSectionProps) {
  const t = TRANSLATIONS[language];
  const { animationsEnabled } = useDesignMotion();
  const { pushToast } = useToast();
  const plan = summary.plans?.[language] ?? summary.plans?.en;
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    warmUpSpeechVoices();
    return () => stopSpeech();
  }, []);

  if (!plan) return null;

  const buildSpeechText = () => {
    const meds = plan.medications
      .map((mItem) => `${mItem.name} ${mItem.dosage} — ${mItem.timingNote}`)
      .join('. ');
    return `${localizeMixedText(plan.diagnosisSummary, language)}. ${meds}. ${t.planSection.warningTitle}: ${plan.warningSigns.join(', ')}.`;
  };

  const handleToggleSpeech = () => {
    if (speaking) {
      stopSpeech();
      setSpeaking(false);
      return;
    }
    speakMultilingualText(buildSpeechText(), language, {
      onStart: (voiceInfo) => {
        setSpeaking(true);
        pushToast(`${t.planSection.listenBtn} (${voiceInfo})`, 'info');
      },
      onEnd: () => setSpeaking(false),
      onError: (reason) => {
        setSpeaking(false);
        pushToast(reason, 'info');
      },
    });
  };

  const slots: Array<{ key: DoseSlot; label: string; icon: JSX.Element }> = [
    { key: 'morning', label: t.planSection.morning, icon: <Sunrise size={22} color="#d97706" aria-hidden="true" /> },
    { key: 'afternoon', label: t.planSection.afternoon, icon: <Sun size={22} color="#ea580c" aria-hidden="true" /> },
    { key: 'night', label: t.planSection.night, icon: <Moon size={22} color="#1e3a8a" aria-hidden="true" /> },
  ];

  return (
    <section
      className="card"
      style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}
      aria-labelledby="recovery-plan-heading"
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
          <LottieIllustration kind="voiceWave" size={34} />
          <m.h2
            key={`heading-${language}`}
            initial={animationsEnabled ? { opacity: 0, y: 4 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
            id="recovery-plan-heading"
            style={{ margin: 0, fontSize: '1.3rem' }}
          >
            {t.planSection.heading}
          </m.h2>
        </div>

        <AudioWaveformPlayer
          speaking={speaking}
          labelListen={t.planSection.listenBtn}
          labelStop={t.planSection.stopBtn}
          audioUrl={audioUrl}
          onToggleSpeak={handleToggleSpeech}
          statusText={
            speaking
              ? language === 'mr'
                ? 'आवाज सुरू आहे...'
                : language === 'hi'
                ? 'आवाज़ चल रही है...'
                : 'Speaking...'
              : undefined
          }
        />
      </div>

      {language === 'mr' && (
        <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>
          {t.planSection.marathiVoiceNote}
        </p>
      )}

      <m.div
        key={`diag-${language}-${summary.summaryId}`}
        initial={animationsEnabled ? { opacity: 0, y: 4 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24 }}
        className="card"
        style={{ background: 'var(--bg-subtle)' }}
      >
        <h3 style={{ margin: '0 0 0.35rem', fontSize: '1.08rem' }}>
          {t.planSection.diagnosisTitle}
        </h3>
        <p style={{ margin: 0 }}>{localizeMixedText(plan.diagnosisSummary, language)}</p>
      </m.div>

      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.65rem' }}>
          <LottieIllustration kind="pill" size={28} />
          <h3 style={{ margin: 0, fontSize: '1.12rem' }}>
            {t.planSection.medicinesTitle}
          </h3>
        </div>
        <div className="grid-3">
          {slots.map((slot, slotIdx) => {
            const items = plan.medications.filter((medItem) => medItem.slot === slot.key);
            return (
              <m.div
                key={`${slot.key}-${summary.summaryId}`}
                initial={animationsEnabled ? { opacity: 0, y: 10 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: animationsEnabled ? 0.26 : 0,
                  delay: animationsEnabled ? slotIdx * 0.08 : 0,
                }}
                className="card"
                style={{ padding: '1rem' }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    fontWeight: 700,
                    fontSize: '1.05rem',
                    marginBottom: '0.75rem',
                  }}
                >
                  {slot.icon}
                  <span>{slot.label}</span>
                </div>

                {items.length === 0 ? (
                  <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
                    {t.planSection.noMedsInSlot}
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {items.map((med, idx) => (
                      <m.div
                        key={`${med.name}-${idx}`}
                        initial={animationsEnabled ? { opacity: 0, y: -12, scale: 0.96 } : false}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{
                          type: 'spring',
                          stiffness: 280,
                          damping: 22,
                          delay: animationsEnabled ? idx * 0.07 : 0,
                        }}
                        style={{
                          padding: '0.7rem',
                          borderRadius: 14,
                          border: '1px solid var(--border-color)',
                          background: 'var(--bg-page)',
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: '1.02rem' }}>
                          {med.name}{' '}
                          <span className="role-badge" style={{ marginLeft: '0.25rem' }}>
                            {med.dosage}
                          </span>
                        </div>
                        <div className="muted" style={{ fontSize: '0.9rem', marginTop: '0.25rem' }}>
                          {med.timingNote}
                        </div>
                        <div
                          style={{
                            marginTop: '0.35rem',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            color: med.confidenceVerified ? '#166534' : '#b45309',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                          }}
                        >
                          <CheckCircle2 size={14} aria-hidden="true" />
                          <span>
                            {med.confidenceVerified
                              ? t.planSection.verifiedDose
                              : t.planSection.unverifiedDose}
                          </span>
                        </div>
                      </m.div>
                    ))}
                  </div>
                )}
              </m.div>
            );
          })}
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <Utensils size={20} color="#0f766e" aria-hidden="true" />
            <h3 style={{ margin: 0, fontSize: '1.05rem' }}>{t.planSection.dietTitle}</h3>
          </div>
          <ul style={{ margin: 0, paddingLeft: '1.25rem' }}>
            {plan.dietInstructions.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <Activity size={20} color="#0f766e" aria-hidden="true" />
            <h3 style={{ margin: 0, fontSize: '1.05rem' }}>{t.planSection.activityTitle}</h3>
          </div>
          <ul style={{ margin: 0, paddingLeft: '1.25rem' }}>
            {plan.activityInstructions.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="alert-danger" role="region" aria-label={t.planSection.warningTitle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, marginBottom: '0.45rem' }}>
          <AlertOctagon size={22} aria-hidden="true" />
          <span>{t.planSection.warningTitle}</span>
        </div>
        <ul style={{ margin: 0, paddingLeft: '1.25rem', fontWeight: 600 }}>
          {plan.warningSigns.map((sign, idx) => (
            <li key={idx}>{sign}</li>
          ))}
        </ul>
      </div>

      {(plan.followUpDate || plan.followUpInstructions) && (
        <div className="card" style={{ background: 'var(--bg-page)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}>
            <CalendarClock size={20} color="#0f766e" aria-hidden="true" />
            <span>{t.planSection.followUpTitle}</span>
          </div>
          <p style={{ margin: '0.35rem 0 0' }}>
            {plan.followUpDate ? <strong>{plan.followUpDate}: </strong> : null}
            {localizeMixedText(plan.followUpInstructions, language)}
          </p>
        </div>
      )}
    </section>
  );
}
