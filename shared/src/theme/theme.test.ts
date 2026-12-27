import { describe, expect, it } from 'vitest';
import {
  THEME_IDS,
  TOKEN_NAMES,
  contrastRatio,
  renderPrePaintScript,
  renderThemeCss,
  resolveTheme,
} from './theme';
import { PALETTE_IDS } from './options';
import { tokensFor } from './palettes';
import type { ThemeId, TokenName } from './theme';

/** Every background a digit or note can sit on. */
const CELL_BACKGROUNDS: TokenName[] = ['cell-bg', 'cell-peer', 'cell-same', 'cell-selected'];
const TEXT_AA = 4.5;
const UI_AA = 3;

describe('contrastRatio', () => {
  it('matches the known extremes and is symmetric', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
    expect(contrastRatio('#1a5fd0', '#ffffff')).toBeCloseTo(
      contrastRatio('#ffffff', '#1a5fd0'),
      10,
    );
  });
});

const COMBINATIONS = THEME_IDS.flatMap((theme) =>
  PALETTE_IDS.map((palette) => [theme, palette] as const),
);

describe.each(COMBINATIONS)('%s theme, %s palette', (theme, palette) => {
  const tokens = tokensFor(theme, palette);
  const token = (_: ThemeId, name: TokenName): string => tokens[name];
  const ratio = (_: ThemeId, a: TokenName, b: TokenName): number =>
    contrastRatio(tokens[a], tokens[b]);

  it('defines every token with a usable colour', () => {
    for (const name of TOKEN_NAMES) {
      expect(token(theme, name), name).toMatch(/^(#[0-9a-f]{6}|rgb\(.+\))$/);
    }
  });

  it.each([
    ['text', 'bg'],
    ['text', 'surface'],
    ['text-muted', 'bg'],
    ['text-muted', 'surface'],
    ['accent-text', 'accent'],
    ['key-text', 'key-bg'],
  ] as [TokenName, TokenName][])('%s on %s meets AA for text', (fg, bg) => {
    expect(ratio(theme, fg, bg)).toBeGreaterThanOrEqual(TEXT_AA);
  });

  describe.each(CELL_BACKGROUNDS)('on %s', (background) => {
    it.each([
      'digit-given',
      'digit-player',
      'digit-hint',
      'digit-error',
      'note-text',
    ] as TokenName[])('%s meets AA for text', (fg) => {
      expect(ratio(theme, fg, background)).toBeGreaterThanOrEqual(TEXT_AA);
    });

    it('the accent ring and the focus ring meet 3:1 for UI', () => {
      expect(ratio(theme, 'accent', background)).toBeGreaterThanOrEqual(UI_AA);
      expect(ratio(theme, 'focus-ring', background)).toBeGreaterThanOrEqual(UI_AA);
    });
  });

  it('keeps the heavy box lines and the focus ring visible against the page', () => {
    expect(ratio(theme, 'line-strong', 'cell-bg')).toBeGreaterThanOrEqual(UI_AA);
    expect(ratio(theme, 'focus-ring', 'bg')).toBeGreaterThanOrEqual(UI_AA);
  });

  it('tells every highlight state apart, getting stronger from peer to same to selected', () => {
    const vsBoard = (name: TokenName) => ratio(theme, name, 'cell-bg');
    const peer = vsBoard('cell-peer');
    const same = vsBoard('cell-same');
    const selected = vsBoard('cell-selected');
    expect(peer).toBeGreaterThanOrEqual(1.05);
    expect(same).toBeGreaterThan(peer);
    expect(selected).toBeGreaterThan(same);
    // Same and selected must also differ directly, since they can sit side by side.
    expect(ratio(theme, 'cell-same', 'cell-selected')).toBeGreaterThanOrEqual(1.1);
  });

  it('keeps the thin grid line apart from the cell', () => {
    expect(ratio(theme, 'line', 'cell-bg')).toBeGreaterThanOrEqual(1.5);
  });

  it('uses the page colour for the browser theme colour', () => {
    expect(token(theme, 'theme-color')).toBe(token(theme, 'bg'));
  });
});

describe('renderThemeCss', () => {
  const css = renderThemeCss();

  it('puts light on :root and each other theme under its data-theme', () => {
    expect(css).toContain(':root {');
    for (const id of THEME_IDS.filter((t) => t !== 'light')) {
      expect(css).toContain(`:root[data-theme='${id}'] {`);
    }
  });

  it('declares every token in every theme', () => {
    for (const name of TOKEN_NAMES) {
      expect(css.split(`--${name}:`)).toHaveLength(THEME_IDS.length + 1);
    }
  });
});

describe('resolveTheme', () => {
  it('follows the device only for the system setting', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('system', false, true)).toBe('high-contrast');
    expect(resolveTheme('system', true, true)).toBe('dark');
    expect(resolveTheme('light', false, true)).toBe('light');
    expect(resolveTheme('amoled', false)).toBe('amoled');
    expect(resolveTheme('light', true)).toBe('light');
  });
});

describe('pre-paint script', () => {
  function run(stored: string | null, systemDark: boolean) {
    const attributes: Record<string, string> = {};
    const meta: { content: string | null } = { content: null };
    const script = renderPrePaintScript('settings-key');
    // The script is plain code for the page head, so it is run here the way a browser would.
    // eslint-disable-next-line @typescript-eslint/no-implied-eval, @typescript-eslint/no-unsafe-call
    new Function('localStorage', 'matchMedia', 'document', script)(
      { getItem: (key: string) => (key === 'settings-key' ? stored : null) },
      () => ({ matches: systemDark }),
      {
        documentElement: {
          setAttribute: (name: string, value: string) => (attributes[name] = value),
        },
        querySelector: () => ({
          setAttribute: (_: string, value: string) => (meta.content = value),
        }),
      },
    );
    return {
      theme: attributes['data-theme'],
      color: meta.content,
      palette: attributes['data-palette'],
      font: attributes['data-font'],
    };
  }
  const stored = (theme: string) => JSON.stringify({ version: 2, settings: { theme } });

  it('applies the stored theme and its browser colour', () => {
    expect(run(stored('amoled'), false)).toMatchObject({ theme: 'amoled', color: '#000000' });
    expect(run(stored('high-contrast'), true)).toMatchObject({
      theme: 'high-contrast',
      color: '#ffffff',
    });
  });

  it('follows the device for system, or when nothing is stored or the value is unknown', () => {
    expect(run(stored('system'), true).theme).toBe('dark');
    expect(run(null, false).theme).toBe('light');
    expect(run(null, true).theme).toBe('dark');
    expect(run(stored('neon'), true).theme).toBe('dark');
  });

  it('applies the stored palette and font, ignoring unknown ones', () => {
    const chosen = (palette: string, font: string) =>
      run(JSON.stringify({ version: 2, settings: { palette, font } }), false);
    expect(chosen('forest', 'lora')).toMatchObject({ palette: 'forest', font: 'lora' });
    expect(chosen('neon', 'comic')).toMatchObject({ palette: 'classic', font: 'system' });
  });

  it('never throws on damaged storage', () => {
    expect(() => run('{not json', false)).not.toThrow();
    expect(run('{not json', true).theme).toBeUndefined();
  });
});
