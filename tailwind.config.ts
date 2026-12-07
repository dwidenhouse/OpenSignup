import type { Config } from 'tailwindcss';

export default {
  content: ['./src/**/*.{ts,tsx}'],
  // No element uses Tailwind's `container`; pages size themselves with
  // `container-tight` (globals.css). Off, so test code that names a
  // `container` variable doesn't put an unused rule in the stylesheet.
  corePlugins: { container: false },
  theme: {
    extend: {
      // Every color is a theme variable (globals.css), as space-separated RGB
      // channels so opacity modifiers like `bg-danger/10` keep working.
      colors: {
        ink: {
          DEFAULT: 'rgb(var(--c-ink) / <alpha-value>)',
          muted: 'rgb(var(--c-ink-muted) / <alpha-value>)',
          soft: 'rgb(var(--c-ink-soft) / <alpha-value>)',
        },
        brand: {
          DEFAULT: 'rgb(var(--c-brand) / <alpha-value>)',
          hover: 'rgb(var(--c-brand-hover) / <alpha-value>)',
          soft: 'rgb(var(--c-brand-soft) / <alpha-value>)',
        },
        surface: {
          DEFAULT: 'rgb(var(--c-surface) / <alpha-value>)',
          raised: 'rgb(var(--c-surface-raised) / <alpha-value>)',
          sunk: 'rgb(var(--c-surface-sunk) / <alpha-value>)',
        },
        success: 'rgb(var(--c-success) / <alpha-value>)',
        warn: 'rgb(var(--c-warn) / <alpha-value>)',
        danger: 'rgb(var(--c-danger) / <alpha-value>)',
      },
      fontFamily: {
        sans: [
          'var(--font-body)',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
        display: [
          'var(--font-display)',
          'ui-serif',
          'Georgia',
          'Cambria',
          'Times New Roman',
          'serif',
        ],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      borderRadius: {
        lg: '14px',
        xl: '18px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(11,18,32,0.04), 0 4px 16px rgba(11,18,32,0.06)',
      },
      transitionDuration: {
        180: '180ms',
      },
      transitionTimingFunction: {
        emphasized: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
      },
      keyframes: {
        'check-draw': {
          from: { strokeDashoffset: '24' },
          to: { strokeDashoffset: '0' },
        },
        rise: {
          from: { opacity: '0', transform: 'translateY(10px)' },
          to: { opacity: '1', transform: 'none' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'grow-in': {
          from: { opacity: '0', maxHeight: '0' },
          // In rem, so the cap grows with the text and never clips the row mid-animation.
          to: { opacity: '1', maxHeight: '3.5rem' },
        },
      },
      animation: {
        'spin-720': 'spin 720ms linear infinite',
        'check-draw': 'check-draw 360ms cubic-bezier(0.2, 0.7, 0.2, 1) forwards',
        // Magic Compose's questions arriving in the drafting frame.
        rise: 'rise 320ms cubic-bezier(0.2, 0.7, 0.2, 1) both',
        'fade-in': 'fade-in 240ms ease-out both',
        // backwards, not both: the row's height cap goes once it has grown in.
        'grow-in': 'grow-in 280ms ease-out backwards',
      },
    },
  },
} satisfies Config;
