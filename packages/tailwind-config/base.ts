import type { Config } from 'tailwindcss';

/**
 * HERMES base Tailwind configuration — sBitx canonical viewport.
 *
 * Defines design tokens for the sBitx 7-inch 800×480 touchscreen
 * as the canonical target (ADR-008). All apps extend this config.
 *
 * Imported as a Tailwind preset: `presets: [baseConfig]`
 *
 * Key constraints:
 * - Viewport: 800×480 (WVGA), touch-first, no hover
 * - Chromium kiosk mode: single tab, no beforeunload, no window.open()
 * - Touch targets: minimum 44px (WCAG 2.2 AAA)
 * - Fonts: self-hosted, 16px minimum, 18px body
 */
/** Resolve a semantic CSS variable, with Tailwind opacity support. */
const token = (name: string) => `rgb(var(--${name}-rgb) / <alpha-value>)`;

const baseConfig: Omit<Config, 'content'> = {
  darkMode: 'class',
  theme: {
    extend: {
      // ------------------------------------------------------------------
      // Semantic color tokens — the only colours components may use.
      //
      // Each value resolves through a CSS variable defined once in
      // packages/tailwind-config/theme.css, so the light and dark palettes
      // share one component implementation. The `-rgb` twins enable Tailwind
      // opacity modifiers (`bg-card/70`, `border-border/60`, ...).
      //
      // Naming follows the role, not the pigment: use `bg-card` for a card in
      // either theme, never `bg-white dark:bg-gray-800`.
      // ------------------------------------------------------------------
      colors: {
        background: token('background'),
        foreground: token('foreground'),

        card: token('card'),
        elevated: token('elevated'),

        muted: {
          DEFAULT: token('elevated'),
          foreground: token('muted-foreground'),
        },
        disabled: token('disabled'),

        border: token('border'),
        input: token('input'),
        ring: token('ring'),

        brand: {
          DEFAULT: token('brand'),
          foreground: token('brand-foreground'),
          soft: token('brand-soft'),
        },

        primary: {
          DEFAULT: token('primary'),
          hover: token('primary-hover'),
          foreground: token('primary-foreground'),
          soft: token('primary-soft'),
        },

        success: {
          DEFAULT: token('success'),
          soft: token('success-soft'),
        },
        warning: {
          DEFAULT: token('warning'),
          soft: token('warning-soft'),
        },
        error: {
          DEFAULT: token('error'),
          soft: token('error-soft'),
        },
        info: {
          DEFAULT: token('info'),
          soft: token('info-soft'),
        },
        destructive: {
          DEFAULT: token('destructive'),
          foreground: token('destructive-foreground'),
        },

        overlay: 'var(--overlay)',
      },

      // ------------------------------------------------------------------
      // Screen breakpoints
      // Canonical sBitx: 0–639px (portrait on 7-inch)
      // Larger devices are supported but secondary
      // ------------------------------------------------------------------
      screens: {
        // sBitx native — 800×480 viewport
        sbitx: { max: '639px' },
        // Tablet: from 640px up
        sm: '640px',
        // Desktop: from 768px up
        md: '768px',
        // Large desktop: from 1024px up
        lg: '1024px',
      },

      // ------------------------------------------------------------------
      // Width scale — one container width for every app page.
      // `app` is the standard full-interface width (dashboards, the radio
      // console). GPS stays `immersive` (no max width) for a full-bleed map.
      // ------------------------------------------------------------------
      maxWidth: {
        app: '1480px',
      },

      // ------------------------------------------------------------------
      // Spacing tokens
      // Touch target minimum: 44px (WCAG 2.2 AAA)
      // Touch-friendly tap area: 48px (Apple HIG recommended)
      // ------------------------------------------------------------------
      spacing: {
        touch: '44px',
        'touch-lg': '48px',
      },

      // ------------------------------------------------------------------
      // Font families (self-hosted per ADR-008)
      // Subset: Latin + Portuguese characters, font-display: swap
      // ------------------------------------------------------------------
      fontFamily: {
        sans: [
          'Inter',
          'Geist',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
        mono: [
          'JetBrains Mono',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'Liberation Mono',
          'Courier New',
          'monospace',
        ],
      },

      // ------------------------------------------------------------------
      // Font sizes
      // Minimum 16px base, 18px body for readability on 7-inch screen
      // in varying light conditions (outdoor, vehicle, low light).
      // ------------------------------------------------------------------
      fontSize: {
        base: ['1.125rem', { lineHeight: '1.6' }], // 18px body
        sm: ['1rem', { lineHeight: '1.5' }], // 16px minimum
        xs: ['0.875rem', { lineHeight: '1.4' }], // 14px (labels only)
        lg: ['1.25rem', { lineHeight: '1.5' }], // 20px
        xl: ['1.5rem', { lineHeight: '1.4' }], // 24px
        '2xl': ['1.75rem', { lineHeight: '1.3' }], // 28px
        '3xl': ['2rem', { lineHeight: '1.2' }], // 32px
        '4xl': ['2.5rem', { lineHeight: '1.1' }], // 40px
      },

      // ------------------------------------------------------------------
      // Z-index scale — prevents stacking context conflicts
      // ------------------------------------------------------------------
      zIndex: {
        0: '0',
        10: '10',
        20: '20',
        30: '30', // Dropdowns, selects
        40: '40', // Sticky headers
        50: '50', // Modals, dialogs
        100: '100', // Toast notifications
      },
    },
  },
  plugins: [],
};

export default baseConfig;