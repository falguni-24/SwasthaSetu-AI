import { Award, CheckCircle2, Flame, HeartPulse, Sparkles } from 'lucide-react';
import type { LanguageCode } from '../types';
import { useDesignMotion } from './MotionContext';

/**
 * Lightweight CSS confetti burst shown gently when a user finishes 100% of daily medicines.
 */
export function ConfettiBurst({ active }: { active: boolean }) {
  const { animationsEnabled } = useDesignMotion();
  if (!active || !animationsEnabled) return null;

  return (
    <div className="confetti-burst" aria-hidden="true">
      {Array.from({ length: 14 }).map((_, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={{
            left: `${6 + ((i * 7) % 88)}%`,
            animationDelay: `${(i % 5) * 70}ms`,
            background:
              i % 3 === 0 ? '#0f766e' : i % 3 === 1 ? '#f59e0b' : '#38bdf8',
          }}
        />
      ))}
    </div>
  );
}

/**
 * Apple-Watch-style SVG daily adherence ring + warm streak badges.
 */
export function AdherenceRingCard({
  takenCount,
  totalCount,
  streakDays,
  language,
  allCompletedToday,
}: {
  takenCount: number;
  totalCount: number;
  streakDays: number;
  language: LanguageCode;
  allCompletedToday: boolean;
}) {
  const pct = totalCount > 0 ? Math.round((takenCount / totalCount) * 100) : 0;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  const copy =
    language === 'mr'
      ? {
          title: 'आजची औषध प्रगती',
          takenOf: `${takenCount} पैकी ${totalCount} डोस पूर्ण`,
          streak: `${streakDays}-दिवसांची सलग प्रगती`,
          weekBadge: 'या आठवड्यात नियमित',
          dayDoneBadge: 'आजचे सर्व डोस पूर्ण!',
          warmMsg:
            allCompletedToday && totalCount > 0
              ? 'शाब्बास! तुम्ही आजची सर्व औषधे वेळेवर घेतली.'
              : 'तुमची काळजी उत्तम सुरू आहे — पुढील डोस झाल्यावर "घेतले" वर टॅप करा.',
        }
      : language === 'hi'
      ? {
          title: 'आज की दवा प्रगति',
          takenOf: `${totalCount} में से ${takenCount} खुराक ली गई`,
          streak: `${streakDays}-दिन की लगातार स्ट्रीक`,
          weekBadge: 'इस सप्ताह की सभी खुराक',
          dayDoneBadge: 'आज के सभी डोस पूरे!',
          warmMsg:
            allCompletedToday && totalCount > 0
              ? 'शाबाश! आपने आज की सभी दवाइयाँ समय पर ले लीं।'
              : 'आप बहुत अच्छा कर रहे हैं — अगली दवा लेने के बाद "ली गई" दबाएँ।',
        }
      : {
          title: 'Today’s Adherence Ring',
          takenOf: `${takenCount} of ${totalCount} doses taken`,
          streak: `${streakDays}-day streak`,
          weekBadge: 'All doses this week',
          dayDoneBadge: 'Day Completed!',
          warmMsg:
            allCompletedToday && totalCount > 0
              ? 'Wonderful job! Every medicine for today is complete.'
              : 'You are doing great — tap "Taken" gently as you finish each dose.',
        };

  return (
    <div
      className="glass-panel"
      style={{
        position: 'relative',
        overflow: 'hidden',
        padding: '1rem 1.15rem',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '1.1rem',
      }}
    >
      <ConfettiBurst active={allCompletedToday && totalCount > 0} />

      <div style={{ position: 'relative', width: 108, height: 108, flexShrink: 0 }}>
        <svg width="108" height="108" viewBox="0 0 108 108" aria-label={copy.title}>
          <circle
            cx="54"
            cy="54"
            r={radius}
            fill="none"
            stroke="var(--border-color)"
            strokeWidth="10"
            opacity="0.35"
          />
          <circle
            cx="54"
            cy="54"
            r={radius}
            fill="none"
            stroke={pct >= 100 ? '#16a34a' : 'url(#ringGrad)'}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            transform="rotate(-90 54 54)"
            style={{ transition: 'stroke-dashoffset 0.55s ease' }}
          />
          <defs>
            <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0f766e" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 700,
          }}
        >
          <span style={{ fontSize: '1.22rem' }}>{pct}%</span>
        </div>
      </div>

      <div style={{ flex: 1, minWidth: 210 }}>
        <div style={{ fontWeight: 700, fontSize: '1.08rem' }}>{copy.title}</div>
        <div className="muted" style={{ fontSize: '0.9rem', marginTop: 2 }}>
          {copy.takenOf} — {copy.warmMsg}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginTop: '0.6rem' }}>
          <span className="saffron-pill">
            <Flame size={15} aria-hidden="true" />
            <span>{copy.streak}</span>
          </span>
          <span className="role-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Award size={14} aria-hidden="true" />
            <span>{copy.weekBadge}</span>
          </span>
          {allCompletedToday && totalCount > 0 && (
            <span className="status-chip">
              <Sparkles size={14} aria-hidden="true" />
              <span>{copy.dayDoneBadge}</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Caregiver live heartbeat indicator: green when on track, soft amber when a dose was missed.
 */
export function CaregiverHeartbeatStatus({
  missedCount,
  takenCount,
  totalCount,
  language,
}: {
  missedCount: number;
  takenCount: number;
  totalCount: number;
  language: LanguageCode;
}) {
  const { animationsEnabled } = useDesignMotion();
  const isOnTrack = missedCount === 0;

  const text =
    language === 'mr'
      ? {
          heading: 'कुटुंब थेट काळजी स्थिती',
          onTrack: 'सर्व व्यवस्थित सुरू आहे — आजची औषधे वेळेवर आहेत',
          checkIn: `${missedCount} डोस बाकी आहे — प्रेमळ आठवण करून द्या`,
          progress: `${takenCount}/${totalCount} डोस पूर्ण`,
        }
      : language === 'hi'
      ? {
          heading: 'परिवार लाइव देखभाल स्थिति',
          onTrack: 'सब ठीक चल रहा है — आज की दवाइयाँ समय पर हैं',
          checkIn: `${missedCount} खुराक छूट गई — प्यार से याद दिलाएँ`,
          progress: `${takenCount}/${totalCount} खुराक ली गईं`,
        }
      : {
          heading: 'Family Live Heartbeat',
          onTrack: 'On track — medicines are following schedule smoothly',
          checkIn: `${missedCount} dose missed — gentle check-in suggested`,
          progress: `${takenCount}/${totalCount} taken today`,
        };

  return (
    <div
      className="glass-panel"
      style={{
        padding: '0.9rem 1.05rem',
        borderColor: isOnTrack ? '#16a34a' : '#f59e0b',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.75rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <span
          className={`heartbeat-dot ${isOnTrack ? 'green' : 'amber'} ${
            animationsEnabled ? 'pulsing' : ''
          }`}
          aria-hidden="true"
        >
          <HeartPulse size={20} />
        </span>
        <div>
          <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>{text.heading}</div>
          <div className="muted" style={{ fontSize: '0.86rem' }}>
            {isOnTrack ? text.onTrack : text.checkIn}
          </div>
        </div>
      </div>

      <span
        className="status-chip"
        style={
          isOnTrack
            ? undefined
            : { background: 'var(--warning-bg)', color: 'var(--warning-text)' }
        }
      >
        {text.progress}
      </span>
    </div>
  );
}

/**
 * Animated Recovery Progress Path from Discharge Day to Follow-up Day.
 */
export function RecoveryProgressPath({
  dischargeDate,
  followUpDate,
  checkInCount,
  language,
}: {
  dischargeDate?: string;
  followUpDate?: string;
  checkInCount: number;
  language: LanguageCode;
}) {
  const milestones =
    language === 'mr'
      ? [
          { title: 'डिस्चार्ज दिवस', sub: dischargeDate || 'सुरुवात' },
          { title: 'घरगुती काळजी', sub: `${checkInCount} नोंदी पूर्ण` },
          { title: 'आजचा दिवस', sub: 'नियमित औषधे सुरू' },
          { title: 'फॉलो-अप भेट', sub: followUpDate || 'नियोजित' },
        ]
      : language === 'hi'
      ? [
          { title: 'डिस्चार्ज दिन', sub: dischargeDate || 'शुरुआत' },
          { title: 'घर पर देखभाल', sub: `${checkInCount} चेक-इन पूर्ण` },
          { title: 'आज की प्रगति', sub: 'नियमित दवा जारी' },
          { title: 'डॉक्टर फॉलो-अप', sub: followUpDate || 'निर्धारित' },
        ]
      : [
          { title: 'Discharge Day', sub: dischargeDate || 'Completed' },
          { title: 'Home Recovery', sub: `${checkInCount} check-ins logged` },
          { title: 'Today', sub: 'Steady progress' },
          { title: 'Follow-Up Visit', sub: followUpDate || 'Scheduled' },
        ];

  const activeIndex = checkInCount > 0 ? 2 : 1;

  return (
    <div className="glass-panel" style={{ padding: '0.95rem 1.05rem' }}>
      <div className="recovery-path-grid">
        {milestones.map((step, i) => {
          const done = i <= activeIndex;
          return (
            <div
              key={step.title}
              className={`recovery-path-node ${done ? 'done' : ''}`}
            >
              <div className="recovery-node-badge">
                <CheckCircle2 size={16} aria-hidden="true" />
              </div>
              <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{step.title}</div>
              <div className="muted" style={{ fontSize: '0.78rem' }}>
                {step.sub}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

