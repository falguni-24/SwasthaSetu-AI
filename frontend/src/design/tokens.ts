/**
 * SwasthaSetu AI Design System Tokens
 * Calm healthcare teal/mint palette with soft saffron accent, warm white ground,
 * 24px rounded surfaces, glassmorphism presets, and elderly-friendly tap scales.
 */

export const DESIGN_TOKENS = {
  colors: {
    brandTeal: '#0f766e',
    brandTealLight: '#14b8a6',
    mintSurface: '#ccfbf1',
    mintGlow: '#99f6e4',
    saffronAccent: '#d97706',
    saffronSoft: '#fef3c7',
    warmWhite: '#fafaf7',
    darkGround: '#0b1120',
    glassLight: 'rgba(255, 255, 255, 0.82)',
    glassDark: 'rgba(17, 24, 39, 0.82)',
    borderLight: '#cbd5e1',
    borderDark: '#334155',
    inkPrimary: '#0f172a',
    inkSecondary: '#475569',
    success: '#166534',
    amber: '#b45309',
  },
  radii: {
    card: '24px',
    button: '14px',
    pill: '999px',
  },
  spacing: {
    xs: '0.35rem',
    sm: '0.65rem',
    md: '1rem',
    lg: '1.35rem',
    xl: '1.75rem',
  },
  typography: {
    bodyMinPx: 18,
    minTapTargetPx: 48,
    fontStack:
      "'Inter', 'Poppins', 'Noto Sans Devanagari', system-ui, -apple-system, sans-serif",
  },
  shadows: {
    softCard: '0 8px 28px rgba(15, 118, 110, 0.08)',
    elevatedGlass: '0 14px 36px rgba(15, 23, 42, 0.1)',
  },
} as const;

