import { useEffect, useState, type FormEvent } from 'react';
import {
  MessageCircleQuestion,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  ShieldOff,
  Volume2,
} from 'lucide-react';
import { localizeMixedText } from '../i18n/localizeEntities';
import { TRANSLATIONS } from '../i18n/translations';
import {
  listChatMessages,
  sendChatQuestion,
  type ActiveSession,
} from '../services/apiClient';
import type { ChatMessageRecord, LanguageCode } from '../types';
import {
  speakMultilingualText,
  warmUpSpeechVoices,
} from '../utils/speechUtils';
import { useToast } from './ToastAndModal';

interface AskChatSectionProps {
  session: ActiveSession;
  summaryId: string;
  language: LanguageCode;
}

export function AskChatSection({
  session,
  summaryId,
  language,
}: AskChatSectionProps) {
  const t = TRANSLATIONS[language];
  const { pushToast } = useToast();
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);

  useEffect(() => {
    warmUpSpeechVoices();
  }, []);

  useEffect(() => {
    let active = true;
    listChatMessages(session, summaryId)
      .then((list) => {
        if (active) setMessages(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [session, summaryId]);

  const speakAnswer = (text: string) => {
    const localized = localizeMixedText(text, language);
    speakMultilingualText(localized, language, {
      onError: (reason) => pushToast(reason, 'info'),
    });
  };

  const submitQuestion = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setBusy(true);
    try {
      const msg = await sendChatQuestion(session, summaryId, trimmed, language);
      setMessages((prev) => [...prev, msg]);
      setQuestion('');
      if (autoSpeak) {
        speakAnswer(msg.answer);
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Chat error', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await submitQuestion(question);
  };

  const handleVoiceQuestion = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onstart: () => void;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: (ev: { error?: string }) => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onstart: () => void;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: (ev: { error?: string }) => void;
        onend: () => void;
        start: () => void;
      };
    };
    const SpeechRec = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!SpeechRec) {
      pushToast(t.voiceAssistant.micUnavailable, 'info');
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = language === 'mr' ? 'mr-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
      rec.interimResults = false;
      rec.onstart = () => {
        setListening(true);
        pushToast(t.voiceAssistant.listeningStatus, 'info');
      };
      rec.onresult = (ev) => {
        setListening(false);
        const spoken = ev.results?.[0]?.[0]?.transcript ?? '';
        if (spoken.trim()) {
          setQuestion(spoken.trim());
          void submitQuestion(spoken.trim());
        }
      };
      rec.onerror = (ev) => {
        setListening(false);
        const code = ev?.error ? ` (${ev.error})` : '';
        pushToast(`${t.voiceAssistant.micUnavailable}${code}`, 'info');
      };
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
      pushToast(t.voiceAssistant.micUnavailable, 'info');
    }
  };

  return (
    <section className="card" aria-labelledby="chat-heading">
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <MessageCircleQuestion size={24} color="var(--brand-primary)" aria-hidden="true" />
          <h2 id="chat-heading" style={{ margin: 0, fontSize: '1.25rem' }}>
            {t.chatSection.heading}
          </h2>
        </div>

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.86rem', fontWeight: 600, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={autoSpeak}
            onChange={(e) => setAutoSpeak(e.target.checked)}
            style={{ width: 17, height: 17 }}
          />
          <span>{t.chatSection.autoSpeakLabel}</span>
        </label>
      </div>
      <p className="muted" style={{ marginTop: '0.35rem' }}>
        {t.chatSection.subtitle}
      </p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.85rem' }}>
        {[
          t.chatSection.suggestionMorning,
          t.chatSection.suggestionDiet,
          t.chatSection.suggestionUnsafe,
        ].map((q) => (
          <button
            key={q}
            type="button"
            className="btn btn-outline"
            style={{ minHeight: 40, padding: '0.35rem 0.8rem', fontSize: '0.86rem' }}
            disabled={busy}
            onClick={() => void submitQuestion(q)}
          >
            {q}
          </button>
        ))}
      </div>

      <form
        onSubmit={handleSubmit}
        style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '1rem' }}
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={t.chatSection.placeholder}
          aria-label={t.chatSection.placeholder}
          style={{
            flex: '1 1 240px',
            minHeight: 48,
            padding: '0.6rem 0.85rem',
            borderRadius: 10,
            border: '2px solid var(--border-color)',
            background: 'var(--bg-input)',
          }}
        />
        <button
          type="button"
          className="btn btn-outline"
          aria-label={t.chatSection.voiceInputAria}
          onClick={handleVoiceQuestion}
          title={t.chatSection.voiceInputAria}
        >
          {listening ? (
            <MicOff size={18} color="#b91c1c" aria-hidden="true" />
          ) : (
            <Mic size={18} color="var(--brand-blue)" aria-hidden="true" />
          )}
          {listening && <span style={{ fontSize: '0.82rem' }}>{t.chatSection.listeningLabel}</span>}
        </button>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          <Send size={18} aria-hidden="true" />
          <span>{t.chatSection.askBtn}</span>
        </button>
      </form>

      {messages.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {messages.map((m) => (
            <div
              key={m.messageId}
              style={{
                padding: '0.9rem',
                borderRadius: 12,
                border: m.refusedOutsideScope
                  ? '2px solid var(--warning-border)'
                  : '1px solid var(--border-color)',
                background: m.refusedOutsideScope ? 'var(--warning-bg)' : 'var(--bg-page)',
              }}
            >
              <div style={{ fontWeight: 700, marginBottom: '0.35rem' }}>
                Q: {m.question}
              </div>
              <div style={{ marginBottom: '0.45rem' }}>
                {localizeMixedText(m.answer, language)}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                {m.refusedOutsideScope ? (
                  <span
                    className="status-chip"
                    style={{ background: 'var(--warning-bg)', color: 'var(--warning-text)' }}
                  >
                    <ShieldOff size={15} aria-hidden="true" />
                    <span>{t.chatSection.refusalBadge}</span>
                  </span>
                ) : (
                  <span className="status-chip">
                    <ShieldCheck size={15} aria-hidden="true" />
                    <span>
                      {t.chatSection.citationLabel}: {m.groundedCitation}
                    </span>
                  </span>
                )}

                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ minHeight: 34, padding: '0.2rem 0.6rem', fontSize: '0.78rem' }}
                  onClick={() => speakAnswer(m.answer)}
                >
                  <Volume2 size={14} /> {t.chatSection.listenAnswerBtn}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
