import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { useDesignMotion } from './MotionContext';

export type LottieKind = 'pill' | 'documentScan' | 'doctor' | 'voiceWave';

const LazyLottieLight = lazy(() => import('./LottiePlayerLazy'));

// Minimal valid Bodymovin vector animations (<1.8KB each)
const LOTTIE_DATA: Record<LottieKind, Record<string, unknown>> = {
  pill: {
    v: '5.7.4',
    fr: 30,
    ip: 0,
    op: 60,
    w: 64,
    h: 64,
    nm: 'PillDrop',
    ddd: 0,
    assets: [],
    layers: [
      {
        ddd: 0,
        ind: 1,
        ty: 4,
        nm: 'Capsule',
        sr: 1,
        ks: {
          o: { a: 0, k: 100 },
          r: {
            a: 1,
            k: [
              { t: 0, s: [-12], e: [12] },
              { t: 30, s: [12], e: [-12] },
              { t: 60, s: [-12] },
            ],
          },
          p: {
            a: 1,
            k: [
              { t: 0, s: [32, 24, 0], e: [32, 36, 0] },
              { t: 30, s: [32, 36, 0], e: [32, 24, 0] },
              { t: 60, s: [32, 24, 0] },
            ],
          },
          a: { a: 0, k: [0, 0, 0] },
          s: { a: 0, k: [100, 100, 100] },
        },
        ao: 0,
        shapes: [
          {
            ty: 'rc',
            p: { a: 0, k: [0, 0] },
            s: { a: 0, k: [34, 16] },
            r: { a: 0, k: 8 },
            nm: 'Rect',
          },
          {
            ty: 'fl',
            c: { a: 0, k: [0.059, 0.463, 0.431, 1] },
            o: { a: 0, k: 100 },
            nm: 'Fill',
          },
        ],
        ip: 0,
        op: 60,
        st: 0,
        bm: 0,
      },
    ],
  },
  documentScan: {
    v: '5.7.4',
    fr: 30,
    ip: 0,
    op: 60,
    w: 64,
    h: 64,
    nm: 'DocScan',
    ddd: 0,
    assets: [],
    layers: [
      {
        ddd: 0,
        ind: 1,
        ty: 4,
        nm: 'LaserLine',
        sr: 1,
        ks: {
          o: { a: 0, k: 95 },
          r: { a: 0, k: 0 },
          p: {
            a: 1,
            k: [
              { t: 0, s: [32, 14, 0], e: [32, 50, 0] },
              { t: 30, s: [32, 50, 0], e: [32, 14, 0] },
              { t: 60, s: [32, 14, 0] },
            ],
          },
          a: { a: 0, k: [0, 0, 0] },
          s: { a: 0, k: [100, 100, 100] },
        },
        ao: 0,
        shapes: [
          {
            ty: 'rc',
            p: { a: 0, k: [0, 0] },
            s: { a: 0, k: [42, 4] },
            r: { a: 0, k: 2 },
            nm: 'ScanBar',
          },
          {
            ty: 'fl',
            c: { a: 0, k: [0.078, 0.722, 0.651, 1] },
            o: { a: 0, k: 100 },
            nm: 'Fill',
          },
        ],
        ip: 0,
        op: 60,
        st: 0,
        bm: 0,
      },
      {
        ddd: 0,
        ind: 2,
        ty: 4,
        nm: 'PageFrame',
        sr: 1,
        ks: {
          o: { a: 0, k: 100 },
          r: { a: 0, k: 0 },
          p: { a: 0, k: [32, 32, 0] },
          a: { a: 0, k: [0, 0, 0] },
          s: { a: 0, k: [100, 100, 100] },
        },
        ao: 0,
        shapes: [
          {
            ty: 'rc',
            p: { a: 0, k: [0, 0] },
            s: { a: 0, k: [36, 46] },
            r: { a: 0, k: 5 },
            nm: 'Page',
          },
          {
            ty: 'st',
            c: { a: 0, k: [0.059, 0.463, 0.431, 1] },
            o: { a: 0, k: 100 },
            w: { a: 0, k: 3 },
            nm: 'Stroke',
          },
        ],
        ip: 0,
        op: 60,
        st: 0,
        bm: 0,
      },
    ],
  },
  doctor: {
    v: '5.7.4',
    fr: 30,
    ip: 0,
    op: 60,
    w: 64,
    h: 64,
    nm: 'DoctorPulse',
    ddd: 0,
    assets: [],
    layers: [
      {
        ddd: 0,
        ind: 1,
        ty: 4,
        nm: 'Halo',
        sr: 1,
        ks: {
          o: {
            a: 1,
            k: [
              { t: 0, s: [45], e: [90] },
              { t: 30, s: [90], e: [45] },
              { t: 60, s: [45] },
            ],
          },
          r: { a: 0, k: 0 },
          p: { a: 0, k: [32, 32, 0] },
          a: { a: 0, k: [0, 0, 0] },
          s: {
            a: 1,
            k: [
              { t: 0, s: [92, 92, 100], e: [108, 108, 100] },
              { t: 30, s: [108, 108, 100], e: [92, 92, 100] },
              { t: 60, s: [92, 92, 100] },
            ],
          },
        },
        ao: 0,
        shapes: [
          {
            ty: 'el',
            p: { a: 0, k: [0, 0] },
            s: { a: 0, k: [42, 42] },
            nm: 'Circle',
          },
          {
            ty: 'fl',
            c: { a: 0, k: [0.8, 0.984, 0.945, 1] },
            o: { a: 0, k: 100 },
            nm: 'Fill',
          },
        ],
        ip: 0,
        op: 60,
        st: 0,
        bm: 0,
      },
      {
        ddd: 0,
        ind: 2,
        ty: 4,
        nm: 'CrossV',
        sr: 1,
        ks: {
          o: { a: 0, k: 100 },
          r: { a: 0, k: 0 },
          p: { a: 0, k: [32, 32, 0] },
          a: { a: 0, k: [0, 0, 0] },
          s: { a: 0, k: [100, 100, 100] },
        },
        ao: 0,
        shapes: [
          {
            ty: 'rc',
            p: { a: 0, k: [0, 0] },
            s: { a: 0, k: [8, 22] },
            r: { a: 0, k: 3 },
            nm: 'V',
          },
          {
            ty: 'rc',
            p: { a: 0, k: [0, 0] },
            s: { a: 0, k: [22, 8] },
            r: { a: 0, k: 3 },
            nm: 'H',
          },
          {
            ty: 'fl',
            c: { a: 0, k: [0.059, 0.463, 0.431, 1] },
            o: { a: 0, k: 100 },
            nm: 'Fill',
          },
        ],
        ip: 0,
        op: 60,
        st: 0,
        bm: 0,
      },
    ],
  },
  voiceWave: {
    v: '5.7.4',
    fr: 30,
    ip: 0,
    op: 45,
    w: 64,
    h: 64,
    nm: 'VoiceWave',
    ddd: 0,
    assets: [],
    layers: [1, 2, 3].map((idx) => ({
      ddd: 0,
      ind: idx,
      ty: 4,
      nm: `Bar${idx}`,
      sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: { a: 0, k: 0 },
        p: { a: 0, k: [14 + idx * 10, 32, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: {
          a: 1,
          k: [
            { t: 0, s: [100, idx === 2 ? 120 : 60, 100], e: [100, idx === 2 ? 50 : 120, 100] },
            { t: 22, s: [100, idx === 2 ? 50 : 120, 100], e: [100, idx === 2 ? 120 : 60, 100] },
            { t: 45, s: [100, idx === 2 ? 120 : 60, 100] },
          ],
        },
      },
      ao: 0,
      shapes: [
        {
          ty: 'rc',
          p: { a: 0, k: [0, 0] },
          s: { a: 0, k: [5, 22] },
          r: { a: 0, k: 2.5 },
          nm: 'Bar',
        },
        {
          ty: 'fl',
          c: { a: 0, k: [0.059, 0.463, 0.431, 1] },
          o: { a: 0, k: 100 },
          nm: 'Fill',
        },
      ],
      ip: 0,
      op: 45,
      st: 0,
      bm: 0,
    })),
  },
};

function StaticFallbackIcon({ kind, size }: { kind: LottieKind; size: number }) {
  if (kind === 'pill') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
        <rect x="14" y="24" width="36" height="16" rx="8" fill="#0f766e" />
        <rect x="32" y="24" width="18" height="16" rx="8" fill="#f59e0b" />
      </svg>
    );
  }
  if (kind === 'documentScan') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
        <rect x="14" y="10" width="36" height="44" rx="5" fill="#ccfbf1" stroke="#0f766e" strokeWidth="3" />
        <rect x="10" y="30" width="44" height="4" rx="2" fill="#14b8a6" />
      </svg>
    );
  }
  if (kind === 'voiceWave') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
        <rect x="20" y="22" width="5" height="20" rx="2.5" fill="#0f766e" />
        <rect x="30" y="14" width="5" height="36" rx="2.5" fill="#14b8a6" />
        <rect x="40" y="22" width="5" height="20" rx="2.5" fill="#f59e0b" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="22" fill="#ccfbf1" />
      <rect x="28" y="20" width="8" height="24" rx="3" fill="#0f766e" />
      <rect x="20" y="28" width="24" height="8" rx="3" fill="#0f766e" />
    </svg>
  );
}

class LottieBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/**
 * Lazy-loaded compact SVG Lottie illustration.
 * Uses static SVG on initial paint until first user interaction (or immediate on active tasks)
 * so mobile initial paint and Lighthouse TBT stay fast.
 */
export function LottieIllustration({
  kind,
  size = 44,
  immediate = false,
}: {
  kind: LottieKind;
  size?: number;
  immediate?: boolean;
}) {
  const { animationsEnabled } = useDesignMotion();
  const [engaged, setEngaged] = useState(immediate);
  const fallback = <StaticFallbackIcon kind={kind} size={size} />;

  useEffect(() => {
    if (engaged || !animationsEnabled || typeof window === 'undefined') return;
    const activate = () => setEngaged(true);
    window.addEventListener('pointerdown', activate, { once: true, passive: true });
    window.addEventListener('keydown', activate, { once: true, passive: true });
    window.addEventListener('scroll', activate, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', activate);
      window.removeEventListener('keydown', activate);
      window.removeEventListener('scroll', activate);
    };
  }, [engaged, animationsEnabled]);

  // Use clean static SVG in test/jsdom, before first user interaction, or when animations off
  if (
    !animationsEnabled ||
    !engaged ||
    (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent))
  ) {
    return fallback;
  }

  return (
    <LottieBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <div
          style={{
            width: size,
            height: size,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          aria-hidden="true"
        >
          <LazyLottieLight
            src={LOTTIE_DATA[kind]}
            loop
            autoplay
            style={{ width: size, height: size }}
          />
        </div>
      </Suspense>
    </LottieBoundary>
  );
}

