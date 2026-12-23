import { useEffect, useState } from 'react';
import * as m from 'framer-motion/m';
import { HeartPulse } from 'lucide-react';
import { useDesignMotion } from './MotionContext';

/**
 * Looping SVG ECG heartbeat strip + word-by-word animated hero headline with subtle
 * scroll parallax that degrades gracefully when animations are disabled.
 */
export function EcgHeartbeatHero({
  headline,
  subtitle,
}: {
  headline: string;
  subtitle: string;
}) {
  const { animationsEnabled } = useDesignMotion();
  const [parallaxOffset, setParallaxOffset] = useState(0);

  useEffect(() => {
    if (!animationsEnabled || typeof window === 'undefined') {
      setParallaxOffset(0);
      return;
    }
    const onScroll = () => {
      const y = Math.min(window.scrollY || 0, 120);
      setParallaxOffset(Math.round(y * 0.14));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [animationsEnabled]);

  const words = headline.split(/\s+/).filter(Boolean);

  return (
    <div
      className="glass-panel hero-banner"
      style={{
        transform: animationsEnabled ? `translateY(${parallaxOffset}px)` : undefined,
        transition: 'transform 0.15s ease-out',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.6rem',
          marginBottom: '0.45rem',
        }}
      >
        <HeartPulse
          size={26}
          color="var(--brand-primary)"
          className={animationsEnabled ? 'pulse-heart-icon' : ''}
          aria-hidden="true"
        />
        <h1 className="hero-headline" style={{ margin: 0, fontSize: '1.85rem' }}>
          {words.map((word, idx) => (
            <m.span
              key={`${headline}-${idx}`}
              initial={animationsEnabled ? { opacity: 0, y: 8 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: animationsEnabled ? 0.28 : 0,
                delay: animationsEnabled ? idx * 0.045 : 0,
              }}
              style={{ display: 'inline-block', marginRight: '0.32em' }}
            >
              {word}
            </m.span>
          ))}
        </h1>
      </div>

      <m.p
        key={subtitle}
        initial={animationsEnabled ? { opacity: 0 } : false}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.35 }}
        className="muted"
        style={{ margin: '0 0 0.85rem', maxWidth: 680 }}
      >
        {subtitle}
      </m.p>

      {/* Looping SVG ECG Heartbeat Line */}
      <div className="ecg-strip" aria-hidden="true">
        <svg viewBox="0 0 600 44" preserveAspectRatio="none" className="ecg-svg">
          <path
            d="M0 24 L95 24 L112 24 L120 14 L128 34 L138 6 L148 39 L157 20 L166 24 L270 24 L286 24 L294 14 L302 34 L312 6 L322 39 L331 20 L340 24 L455 24 L471 24 L479 14 L487 34 L497 6 L507 39 L516 20 L525 24 L600 24"
            fill="none"
            stroke="url(#ecgGrad)"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={animationsEnabled ? 'ecg-path-animated' : ''}
          />
          <defs>
            <linearGradient id="ecgGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#0f766e" stopOpacity="0.25" />
              <stop offset="50%" stopColor="#14b8a6" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.7" />
            </linearGradient>
          </defs>
        </svg>
      </div>
    </div>
  );
}

