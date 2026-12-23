import { useState, type FormEvent } from 'react';
import {
  Building2,
  Lock,
  Stethoscope,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  EcgHeartbeatHero,
  LottieIllustration,
  SathiMascot,
} from '../design';
import { localizePersonName } from '../i18n/localizeEntities';
import { TRANSLATIONS } from '../i18n/translations';
import {
  AuthApiError,
  confirmPasswordResetCognito,
  DEMO_PERSONAS,
  HAS_COGNITO_CONFIG,
  IS_DEMO_ENABLED,
  requestPasswordResetCognito,
  signInWithCognito,
  signUpWithCognito,
  type ActiveSession,
} from '../services/apiClient';
import type { DemoPersona, LanguageCode, UserRole } from '../types';

interface LoginPageProps {
  language: LanguageCode;
  onAuthenticated: (session: ActiveSession) => void;
}

type AuthViewMode = 'signIn' | 'signUp' | 'forgotPassword';

export function LoginPage({ language, onAuthenticated }: LoginPageProps) {
  const t = TRANSLATIONS[language];
  const [authMode, setAuthMode] = useState<AuthViewMode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [signUpRole, setSignUpRole] = useState<UserRole>('patient');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetCodeRequested, setResetCodeRequested] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isSignUp = authMode === 'signUp';
  const isForgot = authMode === 'forgotPassword';

  const resetMessages = () => {
    setErrorMsg(null);
    setErrorCode(null);
    setInfoMsg(null);
  };

  const handleCognitoSubmit = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      if (authMode === 'signUp') {
        const result = await signUpWithCognito(
          email,
          password,
          fullName,
          signUpRole,
          language
        );
        if (result.session) {
          onAuthenticated(result.session);
          return;
        }
        setInfoMsg(t.authFlow.accountCreatedVerify);
        setAuthMode('signIn');
      } else if (authMode === 'forgotPassword') {
        if (!resetCodeRequested) {
          const res = await requestPasswordResetCognito(email);
          setResetCodeRequested(true);
          if (res.demoResetCode) {
            setResetCode(res.demoResetCode);
            setInfoMsg(`${t.authFlow.resetCodeSentLocal} ${res.demoResetCode}`);
          } else {
            setInfoMsg(t.authFlow.resetCodeSentCognito);
          }
        } else {
          await confirmPasswordResetCognito(email, resetCode, newPassword);
          setResetCode('');
          setNewPassword('');
          setResetCodeRequested(false);
          setAuthMode('signIn');
          setInfoMsg(t.authFlow.passwordResetSuccess);
        }
      } else {
        const session = await signInWithCognito(email, password);
        onAuthenticated(session);
      }
    } catch (err) {
      if (err instanceof AuthApiError) {
        setErrorCode(err.code ?? null);
        setErrorMsg(
          err.code === 'ACCOUNT_NOT_FOUND'
            ? t.authFlow.accountNotFoundMsg
            : err.message
        );
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Authentication failed');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleStartPasswordReset = async () => {
    resetMessages();
    setAuthMode('forgotPassword');
    if (!email.trim()) {
      setResetCodeRequested(false);
      setInfoMsg(t.authFlow.enterEmailForReset);
      return;
    }

    setBusy(true);
    try {
      const res = await requestPasswordResetCognito(email);
      setResetCodeRequested(true);
      if (res.demoResetCode) {
        setResetCode(res.demoResetCode);
        setInfoMsg(`${t.authFlow.resetCodeSentLocal} ${res.demoResetCode}`);
      } else if (res.sent) {
        setInfoMsg(t.authFlow.resetCodeSentCognito);
      }
    } catch (err) {
      setResetCodeRequested(false);
      if (err instanceof AuthApiError && err.code === 'ACCOUNT_NOT_FOUND') {
        setErrorCode('ACCOUNT_NOT_FOUND');
        setErrorMsg(t.authFlow.accountNotFoundMsg);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Could not start password reset');
      }
    } finally {
      setBusy(false);
    }
  };

  const renderRoleIcon = (role: DemoPersona['role']) => {
    if (role === 'patient')
      return <UserCheck size={24} color="var(--brand-primary)" aria-hidden="true" />;
    if (role === 'caregiver')
      return <Users size={24} color="var(--brand-primary)" aria-hidden="true" />;
    if (role === 'admin')
      return <Building2 size={24} color="var(--brand-blue)" aria-hidden="true" />;
    return <Stethoscope size={24} color="var(--brand-primary)" aria-hidden="true" />;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <EcgHeartbeatHero
        headline={t.loginTitle}
        subtitle={t.loginSubtitle}
      />

      <SathiMascot language={language} />

      {IS_DEMO_ENABLED && (
        <section className="glass-panel" style={{ padding: '1.15rem' }} aria-labelledby="demo-heading">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '0.35rem' }}>
            <LottieIllustration kind="doctor" size={38} />
            <h2 id="demo-heading" style={{ margin: 0, fontSize: '1.2rem' }}>
              {t.demoModeHeading}
            </h2>
          </div>
          <p className="muted" style={{ marginTop: 0 }}>
            {t.demoModeSub}
          </p>
          <div className="grid-4">
            {DEMO_PERSONAS.map((persona) => (
              <button
                key={persona.userId}
                type="button"
                className="persona-card"
                onClick={() => onAuthenticated({ mode: 'demo', persona })}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  {renderRoleIcon(persona.role)}
                  <span className="role-badge">{t.roles[persona.role]}</span>
                </div>
                <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                  {localizePersonName(persona.fullName, language)}
                </div>
                <div className="muted" style={{ fontSize: '0.86rem' }}>
                  {t.personaDescriptions[persona.role]}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="card" aria-labelledby="cognito-heading">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
          <Lock size={20} color="var(--brand-primary)" aria-hidden="true" />
          <h2 id="cognito-heading" style={{ margin: 0, fontSize: '1.15rem' }}>
            {t.cognitoHeading}
          </h2>
        </div>

        {!HAS_COGNITO_CONFIG && (
          <p className="muted" style={{ marginTop: 0, marginBottom: '0.85rem', fontSize: '0.9rem' }}>
            {t.authFlow.localHint}
          </p>
        )}

        <form onSubmit={handleCognitoSubmit} style={{ maxWidth: 480 }}>
          {isSignUp && (
            <>
              <div className="form-field">
                <label htmlFor="full-name">{t.fullNameLabel}</label>
                <input
                  id="full-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              {!HAS_COGNITO_CONFIG && (
                <div className="form-field">
                  <label htmlFor="signup-role">{t.authFlow.roleLabel}</label>
                  <select
                    id="signup-role"
                    value={signUpRole}
                    onChange={(e) => setSignUpRole(e.target.value as UserRole)}
                  >
                    <option value="patient">{t.roles.patient}</option>
                    <option value="caregiver">{t.roles.caregiver}</option>
                    <option value="clinic">{t.roles.clinic}</option>
                    <option value="admin">{t.roles.admin}</option>
                  </select>
                </div>
              )}
            </>
          )}

          <div className="form-field">
            <label htmlFor="email-input">{t.emailLabel}</label>
            <input
              id="email-input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          {!isForgot && (
            <div className="form-field">
              <label htmlFor="password-input">{t.passwordLabel}</label>
              <input
                id="password-input"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          )}

          {isForgot && resetCodeRequested && (
            <>
              <div className="form-field">
                <label htmlFor="reset-code-input">{t.authFlow.verificationCodeLabel}</label>
                <input
                  id="reset-code-input"
                  type="text"
                  required
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="new-password-input">{t.authFlow.newPasswordLabel}</label>
                <input
                  id="new-password-input"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
            </>
          )}

          {errorMsg && (
            <div style={{ marginBottom: '0.75rem' }}>
              <p role="alert" style={{ color: '#b91c1c', fontWeight: 700, marginBottom: '0.5rem' }}>
                {errorMsg}
              </p>
              {errorCode === 'ACCOUNT_NOT_FOUND' && (
                <button
                  type="button"
                  className="btn btn-blue"
                  onClick={() => {
                    resetMessages();
                    setAuthMode('signUp');
                  }}
                >
                  {t.authFlow.createAccountWithEmailBtn}
                </button>
              )}
            </div>
          )}

          {infoMsg && (
            <p role="status" style={{ color: 'var(--brand-primary)', fontWeight: 700 }}>
              {infoMsg}
            </p>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', alignItems: 'center' }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {isSignUp
                ? t.signUpBtn
                : isForgot
                ? resetCodeRequested
                  ? t.authFlow.confirmResetBtn
                  : t.authFlow.sendResetCodeBtn
                : t.signInBtn}
            </button>

            {isForgot ? (
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  resetMessages();
                  setResetCodeRequested(false);
                  setAuthMode('signIn');
                }}
              >
                {t.authFlow.backToSignInBtn}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    resetMessages();
                    setAuthMode(isSignUp ? 'signIn' : 'signUp');
                  }}
                >
                  {isSignUp ? t.switchToSignIn : t.switchToSignUp}
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={handleStartPasswordReset}
                >
                  {t.forgotPasswordBtn}
                </button>
              </>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}
