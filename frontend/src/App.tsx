import { lazy, Suspense, useEffect, useState } from 'react';
import * as m from 'framer-motion/m';
import { AccessibilityBar } from './components/AccessibilityBar';
import { ToastProvider } from './components/ToastAndModal';
import {
  AuroraBackground,
  DesignMotionProvider,
  detectReducedMotion,
  SkeletonLoader,
} from './design';
import { TRANSLATIONS } from './i18n/translations';
import type { NavTab } from './pages/HomeShellPage';
import { LoginPage } from './pages/LoginPage';
import {
  fetchAnalytics,
  fetchClinicDashboard,
  fetchMyProfile,
  listAppointments,
  listDoses,
  listNotifications,
  listRecoveryUpdates,
  listSummaries,
  listWorkflows,
  sendChatQuestion,
  type ActiveSession,
} from './services/apiClient';
import type { LanguageCode, ThemeMode } from './types';
import type { VoiceTargetSection } from './utils/voiceReader';

const LazyHomeShellPage = lazy(async () => {
  const mod = await import('./pages/HomeShellPage');
  return { default: mod.HomeShellPage };
});

const LazyVoiceAssistantModal = lazy(async () => {
  const mod = await import('./components/VoiceAssistantModal');
  return { default: mod.VoiceAssistantModal };
});

function AppInner() {
  const prefersReducedMotion = detectReducedMotion();
  const animationsEnabled = !prefersReducedMotion;
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [themeMode, setThemeMode] = useState<ThemeMode>('light');
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [voiceOpen, setVoiceOpen] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = themeMode;
  }, [themeMode]);

  useEffect(() => {
    document.documentElement.dataset.animations = animationsEnabled ? 'on' : 'off';
  }, [animationsEnabled]);

  const handleAuthenticated = (newSession: ActiveSession) => {
    setSession(newSession);
    setActiveTab('overview');
    if (newSession.persona?.preferredLanguage) {
      setLanguage(newSession.persona.preferredLanguage);
    }
  };

  const fetchAndBuildVoiceScript = async (
    target: VoiceTargetSection,
    lang: LanguageCode
  ): Promise<string> => {
    if (!session) {
      const t = TRANSLATIONS[lang];
      return `${t.loginTitle}. ${t.loginSubtitle}`;
    }
    const [
      profile,
      summaries,
      doses,
      notifications,
      workflows,
      appointments,
      updates,
    ] = await Promise.all([
      fetchMyProfile(session).catch(() => null),
      listSummaries(session).catch(() => []),
      listDoses(session).catch(() => []),
      listNotifications(session).catch(() => []),
      listWorkflows(session).catch(() => []),
      listAppointments(session).catch(() => []),
      listRecoveryUpdates(session).catch(() => []),
    ]);

    const role = profile?.role ?? session.persona?.role ?? 'patient';
    const [{ buildVoiceScriptForSection }, roleAnalytics] = await Promise.all([
      import('./utils/voiceReader'),
      role === 'clinic' || role === 'admin'
        ? Promise.all([
            fetchClinicDashboard(session).catch(() => null),
            fetchAnalytics(session).catch(() => null),
          ])
        : Promise.resolve([null, null] as const),
    ]);
    const [clinicDashboard, analytics] = roleAnalytics;

    return buildVoiceScriptForSection(target, {
      language: lang,
      profile,
      summaries,
      doses,
      notifications,
      workflows,
      appointments,
      updates,
      clinicDashboard,
      analytics,
    });
  };

  const handleVoiceCommand = async (
    spoken: string
  ): Promise<{ text: string; lang?: LanguageCode }> => {
    const lower = spoken.toLowerCase();

    if (lower.includes('marathi') || lower.includes('मराठी')) {
      setLanguage('mr');
      return {
        text: session
          ? await fetchAndBuildVoiceScript('all', 'mr')
          : `${TRANSLATIONS.mr.loginTitle}. ${TRANSLATIONS.mr.loginSubtitle}`,
        lang: 'mr',
      };
    }
    if (lower.includes('hindi') || lower.includes('हिंदी')) {
      setLanguage('hi');
      return {
        text: session
          ? await fetchAndBuildVoiceScript('all', 'hi')
          : `${TRANSLATIONS.hi.loginTitle}. ${TRANSLATIONS.hi.loginSubtitle}`,
        lang: 'hi',
      };
    }
    if (lower.includes('english') || lower.includes('अंग्रेजी') || lower.includes('इंग्रजी')) {
      setLanguage('en');
      return {
        text: session
          ? await fetchAndBuildVoiceScript('all', 'en')
          : `${TRANSLATIONS.en.loginTitle}. ${TRANSLATIONS.en.loginSubtitle}`,
        lang: 'en',
      };
    }

    if (spoken === '__READ_ALL__' || lower.includes('everything') || lower.includes('संपूर्ण') || lower.includes('सारी')) {
      return {
        text: await fetchAndBuildVoiceScript('all', language),
        lang: language,
      };
    }

    if (
      spoken === '__READ_PLAN__' ||
      lower.includes('read') ||
      lower.includes('listen') ||
      lower.includes('plan') ||
      lower.includes('योजना') ||
      lower.includes('सुन') ||
      lower.includes('ऐक')
    ) {
      if (session) setActiveTab('plan');
      return {
        text: await fetchAndBuildVoiceScript('plan', language),
        lang: language,
      };
    }

    if (lower.includes('reminder') || lower.includes('medicine') || lower.includes('दवा') || lower.includes('औषध') || lower.includes('स्मरण')) {
      if (session) setActiveTab('reminders');
      return {
        text: await fetchAndBuildVoiceScript('reminders', language),
        lang: language,
      };
    }

    if (lower.includes('workflow') || lower.includes('stage') || lower.includes('प्रक्रिया') || lower.includes('कार्यप्रवाह')) {
      if (session) setActiveTab('workflow');
      return {
        text: await fetchAndBuildVoiceScript('workflow', language),
        lang: language,
      };
    }

    if (lower.includes('analytics') || lower.includes('chart') || lower.includes('एनालिटिक्स') || lower.includes('विश्लेषण') || lower.includes('clinic')) {
      if (session) setActiveTab('analytics');
      return {
        text: await fetchAndBuildVoiceScript('analytics', language),
        lang: language,
      };
    }

    if (lower.includes('appointment') || lower.includes('care') || lower.includes('अपॉइंटमेंट') || lower.includes('भेट')) {
      if (session) setActiveTab('care');
      return {
        text: await fetchAndBuildVoiceScript('care', language),
        lang: language,
      };
    }

    if (lower.includes('document') || lower.includes('upload') || lower.includes('अपलोड')) {
      if (session) setActiveTab('documents');
      return {
        text: await fetchAndBuildVoiceScript('documents', language),
        lang: language,
      };
    }

    // Ask AI grounded Q&A directly on active document if user spoke/typed any custom medical question
    if (session) {
      const summaries = await listSummaries(session).catch(() => []);
      const active = summaries[0];
      if (active) {
        try {
          const [msg, { localizeMixedText }] = await Promise.all([
            sendChatQuestion(session, active.summaryId, spoken, language),
            import('./i18n/localizeEntities'),
          ]);
          return {
            text: localizeMixedText(msg.answer, language),
            lang: language,
          };
        } catch {
          // fallback to full screen readout below
        }
      }
    }

    return {
      text: await fetchAndBuildVoiceScript('all', language),
      lang: language,
    };
  };

  return (
    <DesignMotionProvider
      animationsEnabled={animationsEnabled}
      prefersReducedMotion={prefersReducedMotion}
    >
      <div className="app-shell">
        <AuroraBackground variant={session === null ? 'hero' : 'dashboard'} />
        <AccessibilityBar
          language={language}
          onLanguageChange={setLanguage}
          themeMode={themeMode}
          onToggleTheme={() =>
            setThemeMode((m) => (m === 'light' ? 'dark' : 'light'))
          }
          isAuthenticated={session !== null}
          onSignOut={() => {
            setSession(null);
            setActiveTab('overview');
          }}
          onOpenVoiceAssistant={() => setVoiceOpen(true)}
        />
        {session === null ? (
          <m.main
            key="login-view"
            className="container"
            initial={animationsEnabled ? { opacity: 0, y: 6 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: animationsEnabled ? 0.2 : 0 }}
          >
            <LoginPage language={language} onAuthenticated={handleAuthenticated} />
          </m.main>
        ) : (
          <m.div
            key={`dash-${session.persona?.userId ?? 'cognito'}`}
            initial={animationsEnabled ? { opacity: 0, y: 6 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: animationsEnabled ? 0.2 : 0 }}
            style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
          >
            <Suspense
              fallback={
                <div className="container">
                  <SkeletonLoader rows={4} />
                </div>
              }
            >
              <LazyHomeShellPage
                session={session}
                language={language}
                onLanguageSynced={setLanguage}
                activeTab={activeTab}
                onTabChange={setActiveTab}
              />
            </Suspense>
          </m.div>
        )}
        {voiceOpen && (
          <Suspense fallback={null}>
            <LazyVoiceAssistantModal
              open={voiceOpen}
              onClose={() => setVoiceOpen(false)}
              language={language}
              isAuthenticated={session !== null}
              onExecuteCommand={handleVoiceCommand}
            />
          </Suspense>
        )}
      </div>
    </DesignMotionProvider>
  );
}

export function App() {
  return (
    <ToastProvider>
      <AppInner />
    </ToastProvider>
  );
}
