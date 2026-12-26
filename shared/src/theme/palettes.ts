import type { PaletteId } from './options';
import { PALETTE_IDS } from './options';
import { THEME_IDS, THEMES } from './theme';
import type { ThemeId, Tokens } from './theme';

/** The colours a palette chooses; everything else it changes is mixed from the accent. */
interface Colours {
  accent: string;
  player: string;
  hint: string;
}

export interface PaletteDefinition {
  label: string;
  /** For light and dark backgrounds. `classic` has neither: it is the theme's own colours. */
  colours?: { light: Colours; dark: Colours };
}

export const PALETTES: Record<PaletteId, PaletteDefinition> = {
  classic: { label: 'Classic blue' },
  ocean: {
    label: 'Ocean',
    colours: {
      light: { accent: '#00676f', player: '#00545c', hint: '#5a3d9e' },
      dark: { accent: '#3cc6d0', player: '#7fe0e8', hint: '#cfb4ff' },
    },
  },
  forest: {
    label: 'Forest',
    colours: {
      light: { accent: '#2a6b2f', player: '#1f5724', hint: '#7a4300' },
      dark: { accent: '#6fcf7a', player: '#9be3a3', hint: '#f0c27a' },
    },
  },
  plum: {
    label: 'Plum',
    colours: {
      light: { accent: '#7a2e8e', player: '#632374', hint: '#0b5c6b' },
      dark: { accent: '#d28ae6', player: '#e5b3f2', hint: '#85d8e6' },
    },
  },
  ember: {
    label: 'Ember',
    colours: {
      light: { accent: '#9a3f00', player: '#7f3400', hint: '#1d4f9c' },
      dark: { accent: '#ff9c57', player: '#ffbd8f', hint: '#9cc0ff' },
    },
  },
  // Blue against orange stays distinct with red-green colour blindness.
  clear: {
    label: 'Colour-blind safe',
    colours: {
      light: { accent: '#00558c', player: '#00466f', hint: '#7d4600' },
      dark: { accent: '#56b4e9', player: '#90cdf2', hint: '#f0b040' },
    },
  },
  rose: {
    label: 'Rose',
    colours: {
      light: { accent: '#a11d52', player: '#871442', hint: '#3b4a9e' },
      dark: { accent: '#ff85ae', player: '#ffadc8', hint: '#b3bcff' },
    },
  },
  gold: {
    label: 'Gold',
    colours: {
      light: { accent: '#755400', player: '#604500', hint: '#6b2fa6' },
      dark: { accent: '#e6bd45', player: '#f2d57d', hint: '#d6b6ff' },
    },
  },
};

/** `amount` of `colour` over `base`, both `#rrggbb`. */
export function mix(colour: string, base: string, amount: number): string {
  const channel = (offset: number) => {
    const from = parseInt(base.slice(offset, offset + 2), 16);
    const to = parseInt(colour.slice(offset, offset + 2), 16);
    return Math.round(from + (to - from) * amount)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

/** How strongly the accent tints the peer, same-digit and selected cells. */
const TINTS: Record<ThemeId, [number, number, number]> = {
  light: [0.07, 0.14, 0.24],
  dark: [0.07, 0.15, 0.25],
  'high-contrast': [0.08, 0.18, 0.3],
  amoled: [0.1, 0.2, 0.34],
};

/** The tokens a palette replaces in one theme. */
export function paletteTokens(theme: ThemeId, palette: PaletteId): Partial<Tokens> {
  const colours = PALETTES[palette].colours?.[THEMES[theme].colorScheme];
  if (!colours) return {};
  const base = THEMES[theme].tokens['cell-bg'];
  const [peer, same, selected] = TINTS[theme];
  return {
    accent: colours.accent,
    'focus-ring': colours.accent,
    'digit-player': colours.player,
    'digit-hint': colours.hint,
    'cell-peer': mix(colours.accent, base, peer),
    'cell-same': mix(colours.accent, base, same),
    'cell-selected': mix(colours.accent, base, selected),
  };
}

/** Every colour in use for a theme and palette together. */
export function tokensFor(theme: ThemeId, palette: PaletteId): Tokens {
  return { ...THEMES[theme].tokens, ...paletteTokens(theme, palette) };
}

export function isPaletteId(value: unknown): value is PaletteId {
  return PALETTE_IDS.some((id) => id === value);
}

/** The rules that apply a palette over a theme, named by `data-theme` and `data-palette`. */
export function renderPaletteCss(): string {
  const rules = THEME_IDS.flatMap((theme) =>
    PALETTE_IDS.filter((palette) => PALETTES[palette].colours).map((palette) => {
      const lines = Object.entries(paletteTokens(theme, palette)).map(
        ([name, value]) => `  --${name}: ${value};`,
      );
      return `:root[data-theme='${theme}'][data-palette='${palette}'] {\n${lines.join('\n')}\n}`;
    }),
  );
  return `${rules.join('\n\n')}\n`;
}
