import { useState } from 'react';
import {
  AlertOctagon,
  AlarmClock,
  BellRing,
  Check,
  CheckCheck,
  Clock,
  MailWarning,
  PhoneCall,
} from 'lucide-react';
import {
  AdherenceRingCard,
  CaregiverHeartbeatStatus,
  FriendlyEmptyState,
} from '../design';
import { localizeMixedText, localizeRole, localizeStatusBadge } from '../i18n/localizeEntities';
import { TRANSLATIONS } from '../i18n/translations';
import type {
  DoseLogRecord,
  LanguageCode,
  NotificationLogRecord,
  NotificationPreferences,
  UserRole,
} from '../types';
import { useToast } from './ToastAndModal';

interface RemindersSectionProps {
  role: UserRole;
  language: LanguageCode;
  doses: DoseLogRecord[];
  notifications: NotificationLogRecord[];
  prefs?: NotificationPreferences;
  onMarkTaken: (doseId: string) => void;
  onSimulateMissed: (doseId: string) => void;
  onMarkNotificationRead?: (notificationId: string) => void;
  onMarkAllRead?: () => void;
  onUpdatePrefs?: (prefs: NotificationPreferences) => void;
  onCallDoctor?: () => void;
}

export function RemindersSection({
  role,
  language,
  doses,
  notifications,
  prefs,
  onMarkTaken,
  onSimulateMissed,
  onMarkNotificationRead,
  onMarkAllRead,
  onUpdatePrefs,
  onCallDoctor,
}: RemindersSectionProps) {
  const t = TRANSLATIONS[language];
  const { pushToast } = useToast();
  const [snoozedIds, setSnoozedIds] = useState<string[]>([]);

  const missedDoses = doses.filter((d) => d.status === 'MISSED');
  const takenDoses = doses.filter((d) => d.status === 'TAKEN');
  const unreadCount = notifications.filter((n) => !n.read).length;
  const allDoneToday = doses.length > 0 && takenDoses.length === doses.length;
  const streakDays = allDoneToday ? 4 : 3;

  const actionLabels =
    language === 'mr'
      ? {
          snooze: '३० मिनिटे पुढे ढकला',
          snoozedMsg: '३० मिनिटांनंतर पुन्हा आठवण करून दिली जाईल',
          callDoctor: 'डॉक्टरांना कॉल करा',
          callToast: 'तुमच्या डॉक्टरांच्या अपॉइंटमेंट व सल्ला विभागात जात आहोत',
          warmEmptyTitle: 'आजसाठी कोणतेही डोस बाकी नाहीत',
          warmEmptyDesc:
            'वरील "कागदपत्रे / समरी" मधून तुमची औषधांची यादी जोडल्यावर रोजचे वेळापत्रक येथे दिसेल.',
        }
      : language === 'hi'
      ? {
          snooze: '30 मिनट टालें',
          snoozedMsg: '30 मिनट बाद फिर याद दिलाया जाएगा',
          callDoctor: 'डॉक्टर को कॉल करें',
          callToast: 'डॉक्टर संपर्क व अपॉइंटमेंट अनुभाग खोल रहे हैं',
          warmEmptyTitle: 'आज के लिए कोई दवा अभी सूचीबद्ध नहीं है',
          warmEmptyDesc:
            'अपनी डिस्चार्ज समरी अपलोड करते ही रोज़ की दवाइयों का समय यहाँ दिखने लगेगा।',
        }
      : {
          snooze: 'Snooze',
          snoozedMsg: 'Reminder gently snoozed by 30 minutes',
          callDoctor: 'Call Doctor',
          callToast: 'Opening doctor contact & appointment options',
          warmEmptyTitle: 'No Medicine Schedule Yet',
          warmEmptyDesc:
            'Once you upload or enter a summary, your morning, afternoon, and night reminders appear right here.',
        };

  return (
    <section
      className="card"
      style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
      aria-labelledby="reminders-heading"
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.5rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <BellRing size={24} color="var(--brand-primary)" aria-hidden="true" />
          <h2 id="reminders-heading" style={{ margin: 0, fontSize: '1.25rem' }}>
            {role === 'caregiver'
              ? t.remindersSection.caregiverHeading
              : t.remindersSection.heading}
          </h2>
          {unreadCount > 0 && (
            <span className="unread-dot">
              {unreadCount} {t.remindersSection.unreadSuffix}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <button
            type="button"
            className="btn btn-outline"
            style={{ minHeight: 48, padding: '0.35rem 0.85rem' }}
            onClick={() => {
              pushToast(actionLabels.callToast, 'info');
              onCallDoctor?.();
            }}
          >
            <PhoneCall size={17} color="var(--brand-primary)" aria-hidden="true" />
            <span>{actionLabels.callDoctor}</span>
          </button>

          {unreadCount > 0 && onMarkAllRead && (
            <button
              type="button"
              className="btn btn-outline"
              style={{ minHeight: 48, padding: '0.35rem 0.85rem', fontSize: '0.86rem' }}
              onClick={onMarkAllRead}
            >
              <CheckCheck size={16} /> {t.remindersSection.markAllReadBtn}
            </button>
          )}
        </div>
      </div>

      {doses.length > 0 && (
        <AdherenceRingCard
          takenCount={takenDoses.length}
          totalCount={doses.length}
          streakDays={streakDays}
          language={language}
          allCompletedToday={allDoneToday}
        />
      )}

      {role === 'caregiver' && doses.length > 0 && (
        <CaregiverHeartbeatStatus
          missedCount={missedDoses.length}
          takenCount={takenDoses.length}
          totalCount={doses.length}
          language={language}
        />
      )}

      {missedDoses.length > 0 && (
        <div className="alert-warning" role="alert">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}>
            <AlertOctagon size={20} aria-hidden="true" />
            <span>{t.remindersSection.missedBannerTitle}</span>
          </div>
          <p style={{ margin: '0.35rem 0 0' }}>{t.remindersSection.missedBannerBody}</p>
        </div>
      )}

      {doses.length === 0 ? (
        <FriendlyEmptyState
          title={actionLabels.warmEmptyTitle}
          description={actionLabels.warmEmptyDesc}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
          {doses.map((dose) => {
            const isSnoozed = snoozedIds.includes(dose.doseId);
            const chipStyle =
              dose.status === 'TAKEN'
                ? { background: 'var(--success-bg)', color: 'var(--success-text)' }
                : dose.status === 'MISSED'
                ? { background: 'var(--danger-bg)', color: 'var(--danger-text)' }
                : { background: 'var(--warning-bg)', color: 'var(--warning-text)' };

            const statusLabel =
              dose.status === 'TAKEN'
                ? t.remindersSection.statusTaken
                : dose.status === 'MISSED'
                ? t.remindersSection.statusMissed
                : t.remindersSection.statusPending;

            return (
              <div
                key={dose.doseId}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  padding: '0.9rem 1rem',
                  borderRadius: 18,
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-page)',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                    {dose.medicationName}{' '}
                    <span className="role-badge">{dose.dosage}</span>
                  </div>
                  <div
                    className="muted"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      fontSize: '0.88rem',
                      marginTop: '0.2rem',
                    }}
                  >
                    <Clock size={15} aria-hidden="true" />
                    <span>
                      {isSnoozed ? `${dose.scheduledTime} +30m` : dose.scheduledTime} (
                      {localizeStatusBadge(dose.slot, language)})
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                  <span className="status-chip" style={chipStyle}>
                    {statusLabel}
                  </span>

                  {dose.status === 'PENDING' && (
                    <>
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ minHeight: 48, padding: '0.45rem 0.95rem' }}
                        onClick={() => onMarkTaken(dose.doseId)}
                      >
                        <Check size={18} aria-hidden="true" />
                        <span>{t.remindersSection.markTakenBtn}</span>
                      </button>

                      {role === 'patient' && (
                        <>
                          <button
                            type="button"
                            className="btn btn-outline"
                            style={{ minHeight: 48, padding: '0.45rem 0.85rem' }}
                            onClick={() => {
                              setSnoozedIds((prev) =>
                                prev.includes(dose.doseId) ? prev : [...prev, dose.doseId]
                              );
                              pushToast(actionLabels.snoozedMsg, 'info');
                            }}
                          >
                            <AlarmClock size={17} aria-hidden="true" />
                            <span>{actionLabels.snooze}</span>
                          </button>

                          <button
                            type="button"
                            className="btn btn-outline"
                            style={{ minHeight: 48, padding: '0.45rem 0.85rem' }}
                            onClick={() => onSimulateMissed(dose.doseId)}
                          >
                            <MailWarning size={17} aria-hidden="true" />
                            <span>{t.remindersSection.simulateMissedBtn}</span>
                          </button>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {notifications.length > 0 && (
        <div>
          <h3 style={{ margin: '0.4rem 0 0.5rem', fontSize: '1rem' }}>
            {t.remindersSection.notificationsTitle}
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            {notifications.map((n) => (
              <div
                key={n.notificationId}
                style={{
                  padding: '0.65rem 0.85rem',
                  borderRadius: 14,
                  background:
                    n.type === 'MISSED_DOSE_ALERT' || n.type === 'MISSED_APPOINTMENT'
                      ? 'var(--warning-bg)'
                      : 'var(--bg-subtle)',
                  border: '1px solid var(--border-color)',
                  fontSize: '0.88rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.5rem',
                  flexWrap: 'wrap',
                  opacity: n.read ? 0.78 : 1,
                }}
              >
                <div>
                  {!n.read && (
                    <span className="unread-dot" style={{ marginRight: 6 }}>
                      {t.remindersSection.newBadge}
                    </span>
                  )}
                  <strong>
                    [{n.channel.toUpperCase()} → {localizeRole(n.recipientRole, language)}]
                  </strong>{' '}
                  {localizeMixedText(n.message, language)}
                </div>
                {!n.read && onMarkNotificationRead && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ minHeight: 38, padding: '0.25rem 0.65rem', fontSize: '0.8rem' }}
                    onClick={() => onMarkNotificationRead(n.notificationId)}
                  >
                    {t.remindersSection.markReadBtn}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {prefs && onUpdatePrefs && role === 'patient' && (
        <details>
          <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: '0.92rem' }}>
            {t.remindersSection.prefsHeading}
          </summary>
          <div className="grid-3" style={{ marginTop: '0.65rem' }}>
            {(
              [
                ['medicineReminders', t.remindersSection.prefMedicineReminders],
                ['followUpReminders', t.remindersSection.prefFollowUp],
                ['missedAppointmentAlerts', t.remindersSection.prefMissedAppt],
                ['caregiverAlerts', t.remindersSection.prefCaregiverAlerts],
                ['smsEnabled', t.remindersSection.prefSms],
                ['emailEnabled', t.remindersSection.prefEmail],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.88rem' }}
              >
                <input
                  type="checkbox"
                  checked={Boolean(prefs[key])}
                  onChange={() =>
                    onUpdatePrefs({ ...prefs, [key]: !prefs[key] })
                  }
                  style={{ width: 20, height: 20 }}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
