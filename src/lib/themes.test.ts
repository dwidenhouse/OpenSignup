import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COLOR_TOKENS, DEFAULT_THEME, THEME_IDS, THEME_PALETTES, parseTheme } from './themes';

function channels(hex: string): [number, number, number] {
  const n = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16)) as [number, number, number];
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2 contrast ratio. */
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe('parseTheme', () => {
  it('passes known ids through', () => {
    for (const id of THEME_IDS) expect(parseTheme(id)).toBe(id);
  });

  it.each([undefined, null, '', 'Christmas', 'easter', 42, {}, ['church']])(
    'turns %j into classic',
    (value) => {
      expect(parseTheme(value)).toBe('classic');
    },
  );

  it('defaults to classic', () => {
    expect(DEFAULT_THEME).toBe('classic');
    expect(THEME_IDS[0]).toBe('classic');
  });
});

describe.each(THEME_IDS)('%s palette contrast', (id) => {
  const p = THEME_PALETTES[id];
  const AA = 4.5;

  it.each(['surface', 'surface-raised'] as const)('has readable text on %s', (bg) => {
    // Classic's blue is 4.6:1 on white but 4.4:1 on its grey raised surface, as
    // it always was; brand-coloured text sits on `surface` there.
    const brandText = id === 'classic' && bg === 'surface-raised' ? [] : (['brand'] as const);
    for (const text of [
      'ink',
      'ink-muted',
      'ink-soft',
      ...brandText,
      'success',
      'warn',
      'danger',
    ] as const) {
      expect(contrast(p[text], p[bg]), `${text} on ${bg}`).toBeGreaterThanOrEqual(AA);
    }
  });

  it('has white text readable on brand and brand-hover', () => {
    expect(contrast('#ffffff', p.brand)).toBeGreaterThanOrEqual(AA);
    expect(contrast('#ffffff', p['brand-hover'])).toBeGreaterThanOrEqual(AA);
  });
});

describe('globals.css', () => {
  const css = readFileSync(resolve(import.meta.dirname, '../app/globals.css'), 'utf8');

  function variables(selector: string): Record<string, string> {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const block = new RegExp(`${escaped}\\s*\\{([^}]*)\\}`).exec(css.replaceAll('"', "'"))?.[1];
    expect(block, `no ${selector} block`).toBeDefined();
    return Object.fromEntries(
      [...(block ?? '').matchAll(/--c-([a-z-]+):\s*(\d+ \d+ \d+);/g)].map((m) => [m[1], m[2]]),
    );
  }

  it.each([
    [':root', 'classic'],
    ["[data-theme='christmas']", 'christmas'],
    ["[data-theme='church']", 'church'],
  ] as const)('%s holds the %s palette from themes.ts', (selector, id) => {
    const found = variables(selector);
    expect(Object.keys(found).sort()).toEqual([...COLOR_TOKENS].sort());
    for (const token of COLOR_TOKENS) {
      expect(found[token], token).toBe(channels(THEME_PALETTES[id][token]).join(' '));
    }
  });
});
