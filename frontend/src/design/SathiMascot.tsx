import * as m from 'framer-motion/m';
import type { LanguageCode } from '../types';
import { useDesignMotion } from './MotionContext';

function formatGreetingName(
  userName: string | undefined,
  language: LanguageCode
): string {
  const clean = (userName ?? '').trim();
  if (language === 'mr') {
    return clean ? `नमस्कार ${clean}जी!` : 'नमस्कार! मी साथी, तुमचा आरोग्य मित्र.';
  }
  if (language === 'hi') {
    return clean ? `नमस्कार ${clean} जी!` : 'नमस्कार! मैं साथी, आपका स्वास्थ्य मित्र।';
  }
  return clean ? `Namaskar ${clean}-ji!` : 'Namaskar! I am Sathi, your recovery buddy.';
}

function getSubMessage(language: LanguageCode): string {
  if (language === 'mr') {
    return 'मी तुमची औषधे, आहार आणि तपासणी सोप्या भाषेत समजावून सांगतो.';
  }
  if (language === 'hi') {
    return 'मैं आपकी दवाइयाँ, भोजन और जाँच को आसान भाषा में समझाऊँगा।';
  }
  return 'I help explain your discharge plan, medicines, and warning signs gently step by step.';
}

/**
 * Friendly illustrated SVG doctor-buddy mascot "Sathi" who greets users warmly in
 * Marathi, Hindi, or English with gentle 60fps floating motion.
 */
export function SathiMascot({
  userName,
  language,
  compact = false,
}: {
  userName?: string;
  language: LanguageCode;
  compact?: boolean;
}) {
  const { animationsEnabled } = useDesignMotion();
  const greeting = formatGreetingName(userName, language);
  const sub = getSubMessage(language);
  const size = compact ? 64 : 84;

  return (
    <div className="sathi-mascot-wrap">
      <m.div
        animate={animationsEnabled ? { y: [0, -4, 0] } : { y: 0 }}
        transition={
          animationsEnabled
            ? { duration: 3.4, repeat: Infinity, ease: 'easeInOut' }
            : { duration: 0 }
        }
        style={{ flexShrink: 0 }}
      >
        <svg
          width={size}
          height={size}
          viewBox="0 0 96 96"
          role="img"
          aria-label="Sathi doctor buddy mascot"
        >
          <defs>
            <linearGradient id="sathiCoat" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0f766e" />
              <stop offset="100%" stopColor="#14b8a6" />
            </linearGradient>
          </defs>
          {/* Soft mint aura halo */}
          <circle cx="48" cy="48" r="45" fill="#ccfbf1" stroke="#99f6e4" strokeWidth="2" />
          {/* Doctor coat body */}
          <path d="M24 84c2-16 12-24 24-24s22 8 24 24z" fill="url(#sathiCoat)" />
          {/* White shirt & stethoscope */}
          <path d="M40 60l8 14 8-14z" fill="#ffffff" />
          <path
            d="M34 64c0 9 7 14 14 14s14-5 14-14"
            fill="none"
            stroke="#fef3c7"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="62" cy="72" r="4" fill="#f59e0b" />
          {/* Head */}
          <circle cx="48" cy="39" r="18" fill="#fde68a" stroke="#0f766e" strokeWidth="2" />
          {/* Hair cap */}
          <path d="M31 35c2-11 10-16 17-16s15 5 17 16c-5-4-11-5-17-5s-12 1-17 5z" fill="#0f172a" />
          {/* Eyes & warm smile */}
          <circle cx="42" cy="38" r="2.3" fill="#0f172a" />
          <circle cx="54" cy="38" r="2.3" fill="#0f172a" />
          <path
            d="M42 45c2 3 10 3 12 0"
            fill="none"
            stroke="#0f766e"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* Saffron heart badge on lapel */}
          <circle cx="62" cy="82" r="6" fill="#fef3c7" stroke="#f59e0b" strokeWidth="1.5" />
          <path d="M62 85l-2.8-2.6a1.8 1.8 0 012.8-2.2 1.8 1.8 0 012.8 2.2z" fill="#d97706" />
        </svg>
      </m.div>

      <div className="sathi-speech-bubble">
        <m.div
          key={`${language}-${userName ?? 'guest'}`}
          initial={animationsEnabled ? { opacity: 0, y: 4 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          style={{ fontWeight: 700, fontSize: compact ? '1rem' : '1.12rem', color: 'var(--brand-primary)' }}
        >
          {greeting}
        </m.div>
        <div className="muted" style={{ fontSize: '0.88rem', marginTop: 2 }}>
          {sub}
        </div>
      </div>
    </div>
  );
}

