import { FONT_IDS } from './options';
import type { FontId } from './options';

export interface FontDefinition {
  label: string;
  /** The CSS `font-family`. Every face but the system's is bundled with the app. */
  family: string;
}

export const FONTS: Record<FontId, FontDefinition> = {
  system: { label: 'System', family: 'system-ui, sans-serif' },
  atkinson: {
    label: 'Atkinson (easy to read)',
    family: "'Atkinson Hyperlegible', system-ui, sans-serif",
  },
  opendyslexic: {
    label: 'OpenDyslexic',
    family: "'OpenDyslexic', system-ui, sans-serif",
  },
  inter: { label: 'Inter', family: "'Inter', system-ui, sans-serif" },
  nunito: { label: 'Nunito (rounded)', family: "'Nunito', system-ui, sans-serif" },
  lora: { label: 'Lora (serif)', family: "'Lora', Georgia, serif" },
};

export function isFontId(value: unknown): value is FontId {
  return FONT_IDS.some((id) => id === value);
}

export function renderFontCss(): string {
  const rules = FONT_IDS.map((id) => {
    const selector = id === 'system' ? ':root' : `:root[data-font='${id}']`;
    return `${selector} {\n  --font-family: ${FONTS[id].family};\n}`;
  });
  return `${rules.join('\n\n')}\n`;
}
