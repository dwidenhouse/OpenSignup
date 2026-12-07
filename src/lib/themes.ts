import type { Translator } from '@/i18n/translator';

/**
 * The look a page can take. `classic` is the app's original blue palette and
 * the default; the others restyle colors and fonts only.
 *
 * `THEME_PALETTES` is the single source for the palette values: globals.css
 * holds the same values as CSS variables (a test keeps the two equal), and the
 * contrast test reads them from here.
 */
export const THEME_IDS = ['classic', 'christmas', 'church'] as const;

export type ThemeId = (typeof THEME_IDS)[number];

export const DEFAULT_THEME: ThemeId = 'classic';

/** Anything that isn't a known theme id (null, a stale value, a typo) is classic. */
export function parseTheme(value: unknown): ThemeId {
  return THEME_IDS.find((id) => id === value) ?? DEFAULT_THEME;
}

/** A theme's label in the reader's language (`common.themes.<id>`). */
export function themeLabel(t: Translator<'common.themes'>, id: ThemeId): string {
  switch (id) {
    case 'classic':
      return t('classic');
    case 'christmas':
      return t('christmas');
    case 'church':
      return t('church');
  }
}

export const COLOR_TOKENS = [
  'ink',
  'ink-muted',
  'ink-soft',
  'brand',
  'brand-hover',
  'brand-soft',
  'surface',
  'surface-raised',
  'surface-sunk',
  'success',
  'warn',
  'danger',
] as const;

export type ColorToken = (typeof COLOR_TOKENS)[number];

export type Palette = Record<ColorToken, string>;

const FESTIVE_TEXT = {
  ink: '#13233f',
  'ink-muted': '#4a5568',
  'ink-soft': '#566074',
  success: '#1a6b3c',
  warn: '#8f4506',
  danger: '#a3202f',
} as const;

export const THEME_PALETTES: Record<ThemeId, Palette> = {
  classic: {
    ink: '#0b1220',
    'ink-muted': '#5b6474',
    'ink-soft': '#667085',
    brand: '#1f6feb',
    'brand-hover': '#1658c4',
    'brand-soft': '#dbe7ff',
    surface: '#ffffff',
    'surface-raised': '#f7f8fa',
    'surface-sunk': '#eef1f5',
    success: '#187544',
    warn: '#a64c08',
    danger: '#be123c',
  },
  christmas: {
    ...FESTIVE_TEXT,
    brand: '#1f4d3a',
    'brand-hover': '#173b2c',
    'brand-soft': '#d9e8df',
    surface: '#fbf6ec',
    'surface-raised': '#ffffff',
    'surface-sunk': '#f0e8d6',
  },
  church: {
    ...FESTIVE_TEXT,
    brand: '#13233f',
    'brand-hover': '#0b1629',
    'brand-soft': '#dde3ee',
    surface: '#fbf6ec',
    'surface-raised': '#ffffff',
    'surface-sunk': '#f1ead9',
  },
};
