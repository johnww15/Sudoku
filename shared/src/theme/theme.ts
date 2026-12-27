import { FONT_IDS, PALETTE_IDS } from './options';

/**
 * The design tokens. Every colour in the app comes from here: `renderThemeCss` turns this object
 * into the stylesheet the app loads, the pre-paint script reads it, and the contrast tests check
 * the same values, so they cannot drift apart.
 */

/** Where the player's settings are stored; the pre-paint script reads the theme from here. */
export const SETTINGS_STORAGE_KEY = 'sudoku.settings';

export const THEME_IDS = ['light', 'dark', 'high-contrast', 'amoled'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

/** What a player can choose: one of the themes, or follow the device. */
export const THEME_SETTINGS = ['system', ...THEME_IDS] as const;
export type ThemeSetting = (typeof THEME_SETTINGS)[number];

export const TOKEN_NAMES = [
  'bg',
  'surface',
  'text',
  'text-muted',
  'cell-bg',
  'cell-peer',
  'cell-same',
  'cell-selected',
  'line',
  'line-strong',
  'digit-given',
  'digit-player',
  'digit-hint',
  'digit-error',
  'note-text',
  'accent',
  'accent-text',
  'key-bg',
  'key-text',
  'focus-ring',
  'shadow',
  'theme-color',
] as const;
export type TokenName = (typeof TOKEN_NAMES)[number];
export type Tokens = Record<TokenName, string>;

interface ThemeDefinition {
  label: string;
  /** Tells the browser how to draw built-in controls and scrollbars. */
  colorScheme: 'light' | 'dark';
  tokens: Tokens;
}

export const THEMES: Record<ThemeId, ThemeDefinition> = {
  light: {
    label: 'Light',
    colorScheme: 'light',
    tokens: {
      bg: '#f2f2f7',
      surface: '#ffffff',
      text: '#1c1c1e',
      'text-muted': '#636366',
      'cell-bg': '#ffffff',
      'cell-peer': '#eef2f9',
      'cell-same': '#dbe8ff',
      'cell-selected': '#bcd7ff',
      line: '#c7c7cc',
      'line-strong': '#1c1c1e',
      'digit-given': '#1c1c1e',
      'digit-player': '#1450b4',
      'digit-hint': '#6b2fa6',
      'digit-error': '#b00e28',
      'note-text': '#48484a',
      accent: '#1a5fd0',
      'accent-text': '#ffffff',
      'key-bg': '#e3e3e8',
      'key-text': '#1c1c1e',
      'focus-ring': '#1a5fd0',
      shadow: 'rgb(0 0 0 / 0.25)',
      'theme-color': '#f2f2f7',
    },
  },
  dark: {
    label: 'Dark',
    colorScheme: 'dark',
    tokens: {
      bg: '#000000',
      surface: '#1c1c1e',
      text: '#f2f2f7',
      'text-muted': '#9a9a9f',
      'cell-bg': '#1c1c1e',
      'cell-peer': '#26272b',
      'cell-same': '#26334d',
      'cell-selected': '#1d4478',
      line: '#48484a',
      'line-strong': '#d1d1d6',
      'digit-given': '#f2f2f7',
      'digit-player': '#8ab6ff',
      'digit-hint': '#cfa9ff',
      'digit-error': '#ff9a9a',
      'note-text': '#b4b4ba',
      accent: '#4d8dff',
      'accent-text': '#000000',
      'key-bg': '#2c2c2e',
      'key-text': '#f2f2f7',
      'focus-ring': '#4d8dff',
      shadow: 'rgb(0 0 0 / 0.5)',
      'theme-color': '#000000',
    },
  },
  'high-contrast': {
    label: 'High contrast',
    colorScheme: 'light',
    tokens: {
      bg: '#ffffff',
      surface: '#ffffff',
      text: '#000000',
      'text-muted': '#3a3a3c',
      'cell-bg': '#ffffff',
      'cell-peer': '#ececec',
      'cell-same': '#ffe27a',
      'cell-selected': '#8fbaff',
      line: '#595959',
      'line-strong': '#000000',
      'digit-given': '#000000',
      'digit-player': '#0000c8',
      'digit-hint': '#5b0aa8',
      'digit-error': '#8a0019',
      'note-text': '#1c1c1e',
      accent: '#0000c8',
      'accent-text': '#ffffff',
      'key-bg': '#d6d6d6',
      'key-text': '#000000',
      'focus-ring': '#0000c8',
      shadow: 'rgb(0 0 0 / 0.5)',
      'theme-color': '#ffffff',
    },
  },
  amoled: {
    label: 'AMOLED black',
    colorScheme: 'dark',
    tokens: {
      bg: '#000000',
      surface: '#0c0c0d',
      text: '#f2f2f7',
      'text-muted': '#9a9a9f',
      'cell-bg': '#000000',
      'cell-peer': '#131418',
      'cell-same': '#1d2c49',
      'cell-selected': '#244575',
      line: '#3a3a3c',
      'line-strong': '#c7c7cc',
      'digit-given': '#f2f2f7',
      'digit-player': '#8ab6ff',
      'digit-hint': '#cfa9ff',
      'digit-error': '#ff9a9a',
      'note-text': '#b4b4ba',
      accent: '#4d8dff',
      'accent-text': '#000000',
      'key-bg': '#1a1a1c',
      'key-text': '#f2f2f7',
      'focus-ring': '#4d8dff',
      shadow: 'rgb(0 0 0 / 0.7)',
      'theme-color': '#000000',
    },
  },
};

export function isThemeSetting(value: unknown): value is ThemeSetting {
  return THEME_SETTINGS.some((setting) => setting === value);
}

/** The CSS custom properties for one theme. */
function declarations(theme: ThemeDefinition): string {
  const lines = TOKEN_NAMES.map((name) => `  --${name}: ${theme.tokens[name]};`);
  return [`  color-scheme: ${theme.colorScheme};`, ...lines].join('\n');
}

/**
 * The stylesheet of design tokens. Light is the default on `:root`; the others apply when
 * `data-theme` names them. Written to `frontend/src/features/theme/tokens/tokens.css` by `npm run theme:build`.
 */
export function renderThemeCss(): string {
  const parts = [
    '/* Generated from shared/src/theme by `npm run theme:build`. Do not edit by hand. */',
    `:root {\n${declarations(THEMES.light)}\n}`,
    ...THEME_IDS.filter((id) => id !== 'light').map(
      (id) => `:root[data-theme='${id}'] {\n${declarations(THEMES[id])}\n}`,
    ),
  ];
  return `${parts.join('\n\n')}\n`;
}

/**
 * The theme to show for a setting, given what the device prefers. The high contrast theme is a light
 * one, so a device in dark mode stays dark whatever contrast it asks for.
 */
export function resolveTheme(
  setting: ThemeSetting,
  systemDark: boolean,
  moreContrast = false,
): ThemeId {
  if (setting !== 'system') return setting;
  if (systemDark) return 'dark';
  return moreContrast ? 'high-contrast' : 'light';
}

/**
 * A small script for the page head that applies the stored theme before the first paint, so a
 * dark player never sees a white flash. It reads the same settings key the app writes.
 */
export function renderPrePaintScript(storageKey: string = SETTINGS_STORAGE_KEY): string {
  const colors = Object.fromEntries(THEME_IDS.map((id) => [id, THEMES[id].tokens['theme-color']]));
  return `(function(){try{var t='system',p='classic',f='system';var r=localStorage.getItem(${JSON.stringify(storageKey)});if(r){var d=JSON.parse(r);var s=d&&d.settings;if(s){if(typeof s.theme==='string')t=s.theme;if(${JSON.stringify(PALETTE_IDS)}.indexOf(s.palette)>=0)p=s.palette;if(${JSON.stringify(FONT_IDS)}.indexOf(s.font)>=0)f=s.font;}}var c=${JSON.stringify(colors)};if(!c[t])t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':matchMedia('(prefers-contrast: more)').matches?'high-contrast':'light';var e=document.documentElement;e.setAttribute('data-theme',t);e.setAttribute('data-palette',p);e.setAttribute('data-font',f);var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',c[t]);}catch(x){}})();`;
}

/** WCAG relative luminance of a `#rrggbb` colour. */
function luminance(hex: string): number {
  const channel = (offset: number): number => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** WCAG contrast ratio between two `#rrggbb` colours, from 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}
