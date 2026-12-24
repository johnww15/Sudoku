import { isThemeSetting, SETTINGS_STORAGE_KEY } from '@sudoku/shared';
import type { ThemeSetting } from '@sudoku/shared';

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

export function loadSettings(storage: Pick<Storage, 'getItem'>): Settings {
  try {
    const raw = storage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const data: unknown = JSON.parse(raw);
    if (typeof data !== 'object' || data === null) return DEFAULT_SETTINGS;
    const { version, settings } = data as { version?: unknown; settings?: unknown };
    if (!READABLE_VERSIONS.includes(version) || typeof settings !== 'object' || settings === null) {
      return DEFAULT_SETTINGS;
    }
    const saved = settings as Record<string, unknown>;
    return {
      theme: isThemeSetting(saved.theme) ? saved.theme : DEFAULT_SETTINGS.theme,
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
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(storage: Pick<Storage, 'setItem'>, settings: Settings): void {
  try {
    storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ version: SETTINGS_VERSION, settings }));
  } catch {
    // Storage can be unavailable (private mode, quota); settings then last for the session only.
  }
}
