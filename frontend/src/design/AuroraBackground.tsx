import { useDesignMotion } from './MotionContext';

/**
 * Lightweight GPU-accelerated aurora/mesh backdrop with floating mint/teal/saffron
 * translucent bubbles. Automatically switches to a calm low-motion tint inside dashboards
 * and stops motion when reduced motion or "Animations: Off" is active.
 */
export function AuroraBackground({ variant }: { variant: 'hero' | 'dashboard' }) {
  const { animationsEnabled } = useDesignMotion();

  return (
    <div
      className={`aurora-layer aurora-${variant} ${
        animationsEnabled ? 'aurora-animated' : 'aurora-static'
      }`}
      aria-hidden="true"
    >
      <span className="aurora-blob aurora-blob-teal" />
      <span className="aurora-blob aurora-blob-mint" />
      <span className="aurora-blob aurora-blob-saffron" />
      {variant === 'hero' && (
        <>
          <span className="floating-bubble bubble-1" />
          <span className="floating-bubble bubble-2" />
          <span className="floating-bubble bubble-3" />
          <span className="floating-bubble bubble-4" />
        </>
      )}
    </div>
  );
}

