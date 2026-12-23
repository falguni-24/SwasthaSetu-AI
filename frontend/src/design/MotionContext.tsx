import { createContext, useContext, type ReactNode } from 'react';
import { domAnimation, LazyMotion, MotionConfig } from 'framer-motion';

interface MotionPreferenceContextValue {
  animationsEnabled: boolean;
  prefersReducedMotion: boolean;
}

const MotionPreferenceContext = createContext<MotionPreferenceContextValue>({
  animationsEnabled: true,
  prefersReducedMotion: false,
});

export function detectReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function DesignMotionProvider({
  animationsEnabled,
  prefersReducedMotion,
  children,
}: {
  animationsEnabled: boolean;
  prefersReducedMotion: boolean;
  children: ReactNode;
}) {
  const effectiveReduced = !animationsEnabled || prefersReducedMotion;

  return (
    <MotionPreferenceContext.Provider
      value={{ animationsEnabled: !effectiveReduced, prefersReducedMotion }}
    >
      <LazyMotion features={domAnimation}>
        <MotionConfig reducedMotion={effectiveReduced ? 'always' : 'never'}>
          {children}
        </MotionConfig>
      </LazyMotion>
    </MotionPreferenceContext.Provider>
  );
}

export function useDesignMotion(): MotionPreferenceContextValue {
  return useContext(MotionPreferenceContext);
}

