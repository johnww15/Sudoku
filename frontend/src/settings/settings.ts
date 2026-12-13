export interface Settings {
  peerHighlight: boolean;
  conflictHighlight: boolean;
  digitFirst: boolean;
  clearPeerNotes: boolean;
  /** End the game as failed on the third mistake. */
  threeStrikes: boolean;
  /** Vibrate briefly on a mistake, where the device supports it. */
  haptics: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  peerHighlight: true,
  conflictHighlight: true,
  digitFirst: false,
  clearPeerNotes: true,
  threeStrikes: false,
  haptics: true,
};

export const SETTINGS_STORAGE_KEY = 'sudoku.settings';
const SETTINGS_VERSION = 1;

function readBoolean(source: Record<string, unknown>, key: keyof Settings): boolean {
  const value = source[key];
  return typeof value === 'boolean' ? value : DEFAULT_SETTINGS[key];
}

export function loadSettings(storage: Pick<Storage, 'getItem'>): Settings {
  try {
    const raw = storage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const data: unknown = JSON.parse(raw);
    if (typeof data !== 'object' || data === null) return DEFAULT_SETTINGS;
    const { version, settings } = data as { version?: unknown; settings?: unknown };
    if (version !== SETTINGS_VERSION || typeof settings !== 'object' || settings === null) {
      return DEFAULT_SETTINGS;
    }
    const saved = settings as Record<string, unknown>;
    return {
      peerHighlight: readBoolean(saved, 'peerHighlight'),
      conflictHighlight: readBoolean(saved, 'conflictHighlight'),
      digitFirst: readBoolean(saved, 'digitFirst'),
      clearPeerNotes: readBoolean(saved, 'clearPeerNotes'),
      threeStrikes: readBoolean(saved, 'threeStrikes'),
      haptics: readBoolean(saved, 'haptics'),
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
