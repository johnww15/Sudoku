/** The palette and font choices. Ids are stored in settings, so never change one. */
export const PALETTE_IDS = [
  'classic',
  'ocean',
  'forest',
  'plum',
  'ember',
  'clear',
  'rose',
  'gold',
] as const;
export type PaletteId = (typeof PALETTE_IDS)[number];

export const FONT_IDS = ['system', 'atkinson', 'opendyslexic', 'inter', 'nunito', 'lora'] as const;
export type FontId = (typeof FONT_IDS)[number];
