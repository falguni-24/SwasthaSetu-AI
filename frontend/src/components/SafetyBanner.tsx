import { ShieldAlert } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import type { LanguageCode } from '../types';

interface SafetyBannerProps {
  language: LanguageCode;
}

export function SafetyBanner({ language }: SafetyBannerProps) {
  const t = TRANSLATIONS[language];
  return (
    <div className="safety-banner" role="note" aria-label="Medical disclaimer">
      <ShieldAlert size={20} aria-hidden="true" />
      <span>{t.disclaimer}</span>
    </div>
  );
}

