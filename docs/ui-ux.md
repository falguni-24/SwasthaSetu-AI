# SwasthaSetu AI — UI/UX, Design System & Engagement Guide

SwasthaSetu AI is designed for elderly patients, family caregivers, doctors, and hospital administrators transitioning safely from inpatient discharge to home recovery. Every surface prioritizes warmth, clarity, high contrast, and effortless habit-building across **English**, **Hindi (`हिंदी`)**, and **Marathi (`मराठी`)**.

---

## 1. Reusable Design System (`/frontend/src/design`)

All design tokens and engagement primitives live under `frontend/src/design/`:

| Module | Purpose |
|---|---|
| `tokens.ts` | Calm healthcare Teal (`#0f766e` / `#14b8a6`), Mint (`#ccfbf1`), Soft Saffron (`#d97706` / `#fef3c7`), Warm White ground (`#fafaf7`), Dark Mode ground (`#0b1120`), `24px` rounded card tokens, soft shadows, glassmorphism surfaces, `18px` minimum body text, and `48px` tap target rules. |
| `MotionContext.tsx` | Wraps the application in Framer Motion `LazyMotion` (`domAnimation`) + `MotionConfig`, enabling fluid animations by default while automatically respecting OS `prefers-reduced-motion`. |
| `AuroraBackground.tsx` | GPU-accelerated SVG/CSS slow aurora mesh gradient with floating translucent bubbles on the landing page, automatically switching to a quiet low-motion tint inside dashboards. |
| `EcgHeartbeatHero.tsx` | Looping ECG heartbeat trace (`stroke-dashoffset` CSS animation), pulsing heart badge, word-by-word animated hero headline, and subtle scroll parallax. |
| `SathiMascot.tsx` | Illustrated doctor-buddy SVG mascot **Sathi** greeting users warmly by name in their preferred language (`"Namaskar Ramesh-ji!"`, `"नमस्कार रमेश जी!"`, `"नमस्कार रमेशजी!"`). |
| `LottieIllustrations.tsx` & `LottiePlayerLazy.tsx` | Compact inline Bodymovin vector animations (`pill`, `documentScan`, `doctor`, `voiceWave`) rendered via `LottieLight` (`svg`-only engine, no `eval`) with deferred interaction-triggered hydration so initial mobile load stays fast. |
| `AudioWaveformPlayer.tsx` | Animated multi-bar voice waveform synced with spoken voice guides and audio playback alongside large `48px` **Listen / Stop** buttons. |
| `AdherenceRingAndStreak.tsx` | Apple-Watch-style SVG daily adherence ring, streak counters & milestone badges (`3-day streak`, `All doses this week`), lightweight CSS confetti burst at 100% daily completion, Caregiver **Family Live Heartbeat** indicator (`green` on track / soft `amber` gentle check-in), and **Recovery Progress Path**. |
| `FeedbackStates.tsx` | Shimmer `SkeletonLoader`, warm `FriendlyEmptyState` guidance cards, and clear `RetryErrorState` banners with one-tap retry. |

---

## 2. Visual Identity, Fonts & Accessibility

- **Typography:** Loads `Inter`, `Poppins` (headings), and `Noto Sans Devanagari` (Marathi & Hindi scripts) cleanly in non-blocking `<link media="print" onload="this.media='all'">` tags so external fonts never block first paint.
- **Accessible Ergonomics:**
  - Elderly-friendly `18px` minimum base body copy for effortless readability.
  - `48px+` touch targets across primary controls, pills, medicine buttons (`Mark Taken`, `Snooze`, `Call Doctor`), and inputs.
  - Light mode (`#fafaf7` warm white) and Dark mode (`#0b1120`) meeting WCAG AA contrast.
  - Automatic fluid motion that respects OS `prefers-reduced-motion` preferences without cluttering the header bar.
- **Voice-First & PWA Offline Support:**
  - **Voice Assistant** and **Listen to Plan (Voice)** controls on every flow.
  - Installable PWA via `/manifest.webmanifest` + `/sw.js` with `offlineCache.ts` caching today's medicines and recovery instructions locally for offline reading.

---

## 3. Magic Moments & Habit-Building Visuals

### Landing Page: Aurora Gradient, ECG Trace & Sathi Mascot
![Landing hero with aurora gradient, ECG trace, Sathi mascot, and Animations toggle](./assets/uiux-hero-login.png)

### Patient Recovery Plan, Pill-Drop Schedule, Waveform Player & Daily Adherence Ring
![Patient view showing Sathi personal greeting, recovery timeline, pill cards, audio waveform, adherence ring, and streak badges](./assets/uiux-patient-plan-ring.png)

### Family Caregiver Live Heartbeat & Alerts
![Caregiver dashboard in dark mode displaying the green Family Live Heartbeat indicator alongside today's doses](./assets/uiux-caregiver-heartbeat.png)

### Hospital Admin Analytics & Responsive Mobile Dark Layout
![Hospital admin analytics, 8-stage discharge progress, and preferences in dark mode](./assets/uiux-admin-dark.png)
![Mobile dark layout demonstrating zero horizontal overflow and large touch targets](./assets/uiux-mobile-dark.png)

---

## 4. Mobile Lighthouse Performance Verification

Measured against the production build (`npm --workspace=frontend run build && vite preview`) using `scripts/audit-lighthouse.mjs` (Mobile throttling profile):

| Category / Metric | Observed Score |
|---|---|
| **Performance (Mobile)** | **99 / 100** |
| **Accessibility** | **100 / 100** |
| **Best Practices** | **100 / 100** |
| **SEO** | **91 / 100** |
| **First Contentful Paint (FCP)** | **1.7 s** |
| **Largest Contentful Paint (LCP)** | **1.7 s** |
| **Total Blocking Time (TBT)** | **80 ms** |
| **Cumulative Layout Shift (CLS)** | **0** |

