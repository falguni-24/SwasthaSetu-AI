import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, Square, Volume2 } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import type { LanguageCode } from '../types';
import { speakMultilingualText, stopSpeech, warmUpSpeechVoices } from '../utils/speechUtils';
import { Modal } from './ToastAndModal';

interface VoiceCommandResult {
  text: string;
  lang?: LanguageCode;
}

interface VoiceAssistantModalProps {
  open: boolean;
  onClose: () => void;
  language: LanguageCode;
  isAuthenticated: boolean;
  onExecuteCommand: (
    commandText: string
  ) => Promise<VoiceCommandResult | string> | VoiceCommandResult | string;
}

export function VoiceAssistantModal({
  open,
  onClose,
  language,
  isAuthenticated,
  onExecuteCommand,
}: VoiceAssistantModalProps) {
  const t = TRANSLATIONS[language];
  const va = t.voiceAssistant;

  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [manualText, setManualText] = useState('');
  const recRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    if (open) {
      warmUpSpeechVoices();
    } else {
      recRef.current?.stop();
      setListening(false);
    }
  }, [open]);

  const runAndSpeak = async (rawCommand: string) => {
    setTranscript(rawCommand);
    const res = await onExecuteCommand(rawCommand);
    const spokenReply = typeof res === 'string' ? res : res.text;
    const spokenLang = typeof res === 'string' ? language : res.lang ?? language;
    setStatusMsg(spokenReply);
    speakMultilingualText(spokenReply, spokenLang, {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  };

  const startMic = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onstart: () => void;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: (ev: { error?: string }) => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onstart: () => void;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: (ev: { error?: string }) => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };

    const SpeechRec = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setStatusMsg(va.micUnavailable);
      speakMultilingualText(va.micUnavailable, language, {
        onStart: () => setSpeaking(true),
        onEnd: () => setSpeaking(false),
      });
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = language === 'mr' ? 'mr-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onstart = () => {
        setListening(true);
        setStatusMsg(va.listeningStatus);
      };
      rec.onresult = (ev) => {
        const spoken = ev.results?.[0]?.[0]?.transcript ?? '';
        setListening(false);
        if (spoken.trim()) {
          void runAndSpeak(spoken.trim());
        }
      };
      rec.onerror = (ev) => {
        setListening(false);
        const code = ev?.error ? ` (${ev.error})` : '';
        setStatusMsg(`${va.micUnavailable}${code}`);
      };
      rec.onend = () => {
        setListening(false);
      };
      recRef.current = rec;
      rec.start();
    } catch {
      setListening(false);
      setStatusMsg(va.micUnavailable);
    }
  };

  const stopMic = () => {
    recRef.current?.stop();
    setListening(false);
  };

  const quickCommands = [
    ...(isAuthenticated
      ? [
          { label: va.cmdReadEverything, cmd: '__READ_ALL__', primary: true },
          { label: va.cmdReadPlan, cmd: '__READ_PLAN__', primary: false },
          { label: va.cmdOpenReminders, cmd: 'reminders', primary: false },
          { label: va.cmdOpenWorkflow, cmd: 'workflow', primary: false },
          { label: va.cmdOpenCare, cmd: 'appointments', primary: false },
          { label: va.cmdOpenAnalytics, cmd: 'analytics', primary: false },
        ]
      : []),
    { label: va.cmdSwitchEnglish, cmd: 'english', primary: false },
    { label: va.cmdSwitchHindi, cmd: 'hindi', primary: false },
    { label: va.cmdSwitchMarathi, cmd: 'marathi', primary: false },
  ];

  return (
    <Modal open={open} title={va.modalTitle} onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
        <p className="muted" style={{ margin: 0 }}>
          {va.subtitle}
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
          <button
            type="button"
            className={`btn ${listening ? 'btn-outline' : 'btn-primary'}`}
            onClick={listening ? stopMic : startMic}
          >
            {listening ? <MicOff size={18} /> : <Mic size={18} />}
            <span>{listening ? va.stopListeningBtn : va.startListeningBtn}</span>
          </button>

          {speaking && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                stopSpeech();
                setSpeaking(false);
              }}
            >
              <Square size={16} />
              <span>{t.planSection.stopBtn}</span>
            </button>
          )}
        </div>

        {transcript && (
          <div className="status-chip" style={{ width: 'fit-content' }}>
            <span>
              {va.heardPrefix} "{transcript}"
            </span>
          </div>
        )}

        {statusMsg && (
          <div
            role="status"
            style={{
              padding: '0.75rem 0.9rem',
              borderRadius: 10,
              border: '1px solid var(--border-color)',
              background: 'var(--bg-subtle)',
              fontSize: '0.9rem',
              fontWeight: 600,
              maxHeight: 200,
              overflowY: 'auto',
              lineHeight: 1.5,
            }}
          >
            <div className="muted" style={{ fontSize: '0.78rem', marginBottom: 4 }}>
              {va.spokenFeedbackPrefix}
            </div>
            {statusMsg}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!manualText.trim()) return;
            void runAndSpeak(manualText.trim());
            setManualText('');
          }}
          style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}
        >
          <input
            type="text"
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            placeholder={t.chatSection.placeholder}
            style={{
              flex: '1 1 200px',
              minHeight: 44,
              padding: '0.45rem 0.75rem',
              borderRadius: 10,
              border: '1px solid var(--border-color)',
              background: 'var(--bg-input)',
            }}
          />
          <button type="submit" className="btn btn-blue">
            <Send size={16} />
            <span>{t.chatSection.askBtn}</span>
          </button>
        </form>

        <div>
          <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: '0.5rem' }}>
            {va.quickCommandsTitle}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
            {quickCommands.map((item) => (
              <button
                key={item.cmd}
                type="button"
                className={`btn ${item.primary ? 'btn-primary' : 'btn-outline'}`}
                style={{ minHeight: 40, padding: '0.35rem 0.75rem', fontSize: '0.85rem' }}
                onClick={() => void runAndSpeak(item.cmd)}
              >
                <Volume2
                  size={15}
                  color={item.primary ? '#ffffff' : 'var(--brand-primary)'}
                />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
