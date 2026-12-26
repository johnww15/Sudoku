import { isFontId, isPaletteId, isThemeSetting, SETTINGS_STORAGE_KEY } from '@sudoku/shared';
import type { FontId, PaletteId, ThemeSetting } from '@sudoku/shared';

export type BoardScale = 'compact' | 'standard';
export type DigitScale = 'small' | 'standard' | 'large';
/** `system` follows the device's reduced-motion preference; the others override it. */
export type MotionSetting = 'system' | 'reduce' | 'full';

export const BOARD_SCALES: readonly BoardScale[] = ['compact', 'standard'];
export const DIGIT_SCALES: readonly DigitScale[] = ['small', 'standard', 'large'];
export const MOTION_SETTINGS: readonly MotionSetting[] = ['system', 'reduce', 'full'];

/** The multiplier each size option applies. */
export const BOARD_SCALE_FACTOR: Record<BoardScale, number> = { compact: 0.88, standard: 1 };
export const DIGIT_SCALE_FACTOR: Record<DigitScale, number> = {
  small: 0.85,
  standard: 1,
  large: 1.2,
};

export interface Settings {
  // Appearance
  theme: ThemeSetting;
  palette: PaletteId;
  font: FontId;
  // Gameplay
  peerHighlight: boolean;
  conflictHighlight: boolean;
  digitFirst: boolean;
  clearPeerNotes: boolean;
  /** End the game as failed on the third mistake. */
  threeStrikes: boolean;
  /** Vibrate briefly on a mistake, where the device supports it. */
  haptics: boolean;
  // Display
  boardScale: BoardScale;
  digitScale: DigitScale;
  /** Mirrors the control layout for a left thumb. */
  leftHanded: boolean;
  motion: MotionSetting;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  palette: 'classic',
  font: 'system',
  peerHighlight: true,
  conflictHighlight: true,
  digitFirst: false,
  clearPeerNotes: true,
  threeStrikes: false,
  haptics: true,
  boardScale: 'standard',
  digitScale: 'standard',
  leftHanded: false,
  motion: 'system',
};

export { SETTINGS_STORAGE_KEY };

/**
 * Bump when a stored setting changes meaning. Version 1 (the four highlight and input options,
 * plus strikes and haptics) is read as it is: the options it lacks take their defaults.
 */
export const SETTINGS_VERSION = 2;
const READABLE_VERSIONS: readonly unknown[] = [1, SETTINGS_VERSION];

function readBoolean(source: Record<string, unknown>, key: keyof Settings): boolean {
  const value = source[key];
  return typeof value === 'boolean' ? value : (DEFAULT_SETTINGS[key] as boolean);
}

function readChoice<T extends string>(
  source: Record<string, unknown>,
  key: keyof Settings,
  allowed: readonly T[],
): T {
  const value = source[key];
  return allowed.find((choice) => choice === value) ?? (DEFAULT_SETTINGS[key] as T);
}

/** Settings from anywhere outside this code: whatever is missing or unknown takes its default. */
export function parseSettings(value: unknown): Settings {
  if (typeof value !== 'object' || value === null) return DEFAULT_SETTINGS;
  const saved = value as Record<string, unknown>;
  return {
    theme: isThemeSetting(saved.theme) ? saved.theme : DEFAULT_SETTINGS.theme,
    palette: isPaletteId(saved.palette) ? saved.palette : DEFAULT_SETTINGS.palette,
    font: isFontId(saved.font) ? saved.font : DEFAULT_SETTINGS.font,
    peerHighlight: readBoolean(saved, 'peerHighlight'),
    conflictHighlight: readBoolean(saved, 'conflictHighlight'),
    digitFirst: readBoolean(saved, 'digitFirst'),
    clearPeerNotes: readBoolean(saved, 'clearPeerNotes'),
    threeStrikes: readBoolean(saved, 'threeStrikes'),
    haptics: readBoolean(saved, 'haptics'),
    boardScale: readChoice(saved, 'boardScale', BOARD_SCALES),
    digitScale: readChoice(saved, 'digitScale', DIGIT_SCALES),
    leftHanded: readBoolean(saved, 'leftHanded'),
    motion: readChoice(saved, 'motion', MOTION_SETTINGS),
  };
}

interface Envelope {
  version?: unknown;
  settings?: unknown;
  updatedAt?: unknown;
}

function readEnvelope(storage: Pick<Storage, 'getItem'>): Envelope | null {
  try {
    const data: unknown = JSON.parse(storage.getItem(SETTINGS_STORAGE_KEY) ?? 'null');
    if (typeof data !== 'object' || data === null) return null;
    return READABLE_VERSIONS.includes((data as Envelope).version) ? data : null;
  } catch {
    return null;
  }
}

export function loadSettings(storage: Pick<Storage, 'getItem'>): Settings {
  return parseSettings(readEnvelope(storage)?.settings);
}

/** When the player last changed a setting, or 0 when they never have. Newest wins between devices. */
export function loadUpdatedAt(storage: Pick<Storage, 'getItem'>): number {
  const at = readEnvelope(storage)?.updatedAt;
  return typeof at === 'number' && at > 0 ? at : 0;
}

export function saveSettings(
  storage: Pick<Storage, 'setItem'>,
  settings: Settings,
  updatedAt = 0,
): void {
  try {
    storage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ version: SETTINGS_VERSION, settings, updatedAt }),
    );
  } catch {
    // Storage can be unavailable (private mode, quota); settings then last for the session only.
  }
}
