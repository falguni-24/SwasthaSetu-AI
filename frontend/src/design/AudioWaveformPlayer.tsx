import { useState, type RefObject } from 'react';
import { Square, Volume2 } from 'lucide-react';
import { useDesignMotion } from './MotionContext';

/**
 * Animated voice waveform + large 48px "Listen / Stop" audio control bar that
 * responds to both spoken voice playback and uploaded/synthesized audio files.
 */
export function AudioWaveformPlayer({
  speaking,
  labelListen,
  labelStop,
  statusText,
  onToggleSpeak,
  audioUrl,
  audioRef,
  onAudioPlayChange,
}: {
  speaking: boolean;
  labelListen: string;
  labelStop: string;
  statusText?: string;
  onToggleSpeak: () => void;
  audioUrl?: string;
  audioRef?: RefObject<HTMLAudioElement>;
  onAudioPlayChange?: (playing: boolean) => void;
}) {
  const { animationsEnabled } = useDesignMotion();
  const [audioPlaying, setAudioPlaying] = useState(false);
  const active = speaking || audioPlaying;

  return (
    <div className="waveform-player-bar" role="region" aria-label={labelListen}>
      <button
        type="button"
        className="btn btn-primary"
        onClick={onToggleSpeak}
        style={{ minHeight: 48 }}
      >
        {speaking ? (
          <Square size={18} aria-hidden="true" />
        ) : (
          <Volume2 size={20} aria-hidden="true" />
        )}
        <span>{speaking ? labelStop : labelListen}</span>
      </button>

      <div
        className={`voice-waveform ${active && animationsEnabled ? 'playing' : ''}`}
        aria-hidden="true"
      >
        {[1, 2, 3, 4, 5, 6, 7].map((bar) => (
          <span
            key={bar}
            className="wave-bar"
            style={{ animationDelay: `${bar * 90}ms` }}
          />
        ))}
      </div>

      {statusText && (
        <span className="muted" style={{ fontSize: '0.86rem', fontWeight: 600 }}>
          {statusText}
        </span>
      )}

      {audioUrl && (
        <audio
          ref={audioRef}
          controls
          src={audioUrl}
          aria-label="Recorded voice guide"
          onPlay={() => {
            setAudioPlaying(true);
            onAudioPlayChange?.(true);
          }}
          onPause={() => {
            setAudioPlaying(false);
            onAudioPlayChange?.(false);
          }}
          onEnded={() => {
            setAudioPlaying(false);
            onAudioPlayChange?.(false);
          }}
        />
      )}
    </div>
  );
}

