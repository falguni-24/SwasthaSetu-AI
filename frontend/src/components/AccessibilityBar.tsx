import { HeartPulse, LogOut, Mic, Moon, Sun } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import type { LanguageCode, ThemeMode } from '../types';

interface AccessibilityBarProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  isAuthenticated: boolean;
  onSignOut: () => void;
  onOpenVoiceAssistant: () => void;
}

export function AccessibilityBar({
  language,
  onLanguageChange,
  themeMode,
  onToggleTheme,
  isAuthenticated,
  onSignOut,
  onOpenVoiceAssistant,
}: AccessibilityBarProps) {
  const t = TRANSLATIONS[language];

  return (
    <header className="top-bar">
      <div className="top-bar-inner">
        <div className="brand-lockup">
          <HeartPulse size={28} aria-hidden="true" />
          <div>
            <div>{t.appName}</div>
            <div className="muted" style={{ fontSize: '0.78rem', fontWeight: 500 }}>
              {t.tagline}
            </div>
          </div>
        </div>

        <div className="controls-row">
          <div className="pill-group" role="group" aria-label="Language selector">
            {(
              [
                { code: 'en', label: 'English' },
                { code: 'hi', label: 'हिंदी' },
                { code: 'mr', label: 'मराठी' },
              ] as const
            ).map((item) => (
              <button
                key={item.code}
                type="button"
                className={`pill-btn ${language === item.code ? 'active' : ''}`}
                aria-pressed={language === item.code}
                onClick={() => onLanguageChange(item.code)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn btn-outline"
            style={{ minHeight: 48, minWidth: 48, padding: '0.35rem 0.75rem' }}
            aria-label={t.nav.darkModeAria}
            onClick={onToggleTheme}
          >
            {themeMode === 'dark' ? (
              <Sun size={20} aria-hidden="true" />
            ) : (
              <Moon size={20} aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            className="btn btn-outline"
            style={{ minHeight: 48, minWidth: 48, padding: '0.35rem 0.75rem' }}
            aria-label="Voice navigation"
            onClick={onOpenVoiceAssistant}
            title={t.voiceAssistant.btnLabel}
          >
            <Mic size={20} color="var(--brand-blue)" aria-hidden="true" />
          </button>

          {isAuthenticated && (
            <button type="button" className="btn btn-outline" onClick={onSignOut}>
              <LogOut size={18} aria-hidden="true" />
              <span>{t.signOut}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
