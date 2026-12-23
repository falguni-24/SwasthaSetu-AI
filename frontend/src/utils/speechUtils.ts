import type { LanguageCode } from '../types';

export interface SpeechResultCallbacks {
  onStart?: (voiceInfo: string) => void;
  onEnd?: () => void;
  onError?: (reason: string) => void;
}

let cachedVoices: SpeechSynthesisVoice[] = [];
let voicesWarmed = false;
// Keep strong references to queued utterances so Chromium/Edge does not garbage-collect them mid-sentence
const activeUtterances: SpeechSynthesisUtterance[] = [];

export function warmUpSpeechVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  const load = () => {
    try {
      cachedVoices = window.speechSynthesis.getVoices();
    } catch {
      cachedVoices = [];
    }
  };
  load();
  if (!voicesWarmed && 'addEventListener' in window.speechSynthesis) {
    voicesWarmed = true;
    window.speechSynthesis.addEventListener('voiceschanged', load);
  }
  return cachedVoices;
}

export function pickBestVoice(language: LanguageCode): SpeechSynthesisVoice | null {
  const voices = warmUpSpeechVoices();
  if (voices.length === 0) return null;

  const langPrefs: Record<LanguageCode, string[]> = {
    mr: ['mr-in', 'mr', 'hi-in', 'hi', 'en-in', 'en'],
    hi: ['hi-in', 'hi', 'en-in', 'en'],
    en: ['en-in', 'en-gb', 'en-us', 'en'],
  };

  for (const tag of langPrefs[language]) {
    const exact = voices.find((v) => v.lang.toLowerCase() === tag);
    if (exact) return exact;
    const prefix = voices.find((v) => v.lang.toLowerCase().startsWith(tag));
    if (prefix) return prefix;
  }

  return voices.find((v) => v.default) ?? voices[0] ?? null;
}

function splitSpeechChunks(text: string): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= 150) return [clean];

  const sentences = clean.split(/(?<=[.!?।])\s+/);
  const chunks: string[] = [];
  let buf = '';
  for (const s of sentences) {
    if ((buf + ' ' + s).trim().length > 155) {
      if (buf) chunks.push(buf.trim());
      buf = s;
    } else {
      buf = (buf + ' ' + s).trim();
    }
  }
  if (buf) chunks.push(buf.trim());
  return chunks.length > 0 ? chunks : [clean];
}

export function playSoftFeedbackChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.23);
  } catch {
    // AudioContext optional in headless environments
  }
}

export function stopSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

/**
 * Reliable browser Text-to-Speech that avoids Chromium's cancel-same-tick bug,
 * handles 15s utterance stalls via sentence chunking, and selects Indian Devanagari/English voices.
 */
export function speakMultilingualText(
  text: string,
  language: LanguageCode,
  callbacks: SpeechResultCallbacks = {}
): void {
  if (
    typeof window === 'undefined' ||
    !('speechSynthesis' in window) ||
    typeof SpeechSynthesisUtterance === 'undefined'
  ) {
    playSoftFeedbackChime();
    callbacks.onError?.('Voice playback is unavailable in this browser.');
    return;
  }

  const chunks = splitSpeechChunks(text);
  if (chunks.length === 0) {
    callbacks.onEnd?.();
    return;
  }

  const selectedVoice = pickBestVoice(language);
  const voiceLabel = selectedVoice
    ? `${selectedVoice.name} (${selectedVoice.lang})`
    : language === 'mr'
    ? 'mr-IN / hi-IN'
    : language === 'hi'
    ? 'hi-IN'
    : 'en-IN';

  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }

  // Wait 50ms after cancel() so Chromium does not drop the newly queued utterance
  setTimeout(() => {
    try {
      if ('resume' in window.speechSynthesis) {
        window.speechSynthesis.resume();
      }
      callbacks.onStart?.(voiceLabel);

      let index = 0;
      const speakNext = () => {
        if (index >= chunks.length) {
          callbacks.onEnd?.();
          return;
        }
        const u = new SpeechSynthesisUtterance(chunks[index]);
        activeUtterances.push(u);
        if (selectedVoice) {
          u.voice = selectedVoice;
          u.lang = selectedVoice.lang;
        } else {
          u.lang =
            language === 'mr' ? 'hi-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
        }
        u.rate = 0.94;
        u.pitch = 1;
        u.volume = 1;

        u.onend = () => {
          const i = activeUtterances.indexOf(u);
          if (i >= 0) activeUtterances.splice(i, 1);
          index += 1;
          speakNext();
        };
        u.onerror = () => {
          const i = activeUtterances.indexOf(u);
          if (i >= 0) activeUtterances.splice(i, 1);
          callbacks.onError?.(
            `Audio output device or OS speech voice (${voiceLabel}) failed to play.`
          );
          callbacks.onEnd?.();
        };
        window.speechSynthesis.speak(u);
      };

      speakNext();
    } catch {
      playSoftFeedbackChime();
      callbacks.onError?.('Could not initialize speech output.');
      callbacks.onEnd?.();
    }
  }, 50);
}

