import { restoreGame } from '@sudoku/shared';
import type { Difficulty, GameState } from '@sudoku/shared';
import { DIFFICULTY_ORDER } from '@sudoku/shared';
import { del, get, set } from 'idb-keyval';
import { createContext, useContext } from 'react';

/** Bump when the stored shape changes; records with any other version are ignored. */
export const SAVED_GAME_VERSION = 2;

/** Older records this build can still read; they are upgraded on load. */
const READABLE_VERSIONS: readonly unknown[] = [1, SAVED_GAME_VERSION];

/** The one game in progress on this device, enough to put the player back where they were. */
export interface SavedGame {
  schemaVersion: typeof SAVED_GAME_VERSION;
  difficulty: Difficulty;
  /** Database id of the underlying puzzle. */
  id: string;
  number: number;
  /** Disguise seed when the puzzle is shown as a replay, otherwise null. */
  seed: number | null;
  /** The puzzle as displayed (possibly disguised) and its solution. */
  puzzle: string;
  solution: string;
  state: GameState;
  /** Time actually played, in milliseconds. */
  elapsedMs: number;
  /** Wrong digits placed so far (counted at entry, never decreased). */
  mistakes: number;
  /** Placeholder until hints arrive (SUD-010). */
  hintsUsed: number;
}

export interface GameStore {
  load(): Promise<SavedGame | null>;
  save(game: SavedGame): Promise<void>;
  clear(): Promise<void>;
}

const KEY = 'in-progress-game';

/** Validates stored data; anything unknown or damaged yields null so a new game starts. */
export function parseSavedGame(raw: unknown): SavedGame | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const data = raw as Record<string, unknown>;
  if (!READABLE_VERSIONS.includes(data.schemaVersion)) return null;
  const { difficulty, id, number, seed, puzzle, solution, state } = data;
  if (!DIFFICULTY_ORDER.some((level) => level === difficulty)) return null;
  if (typeof id !== 'string' || typeof puzzle !== 'string' || typeof solution !== 'string') {
    return null;
  }
  if (typeof number !== 'number' || !Number.isInteger(number) || number < 1) return null;
  if (seed !== null && (typeof seed !== 'number' || !Number.isInteger(seed))) return null;
  const restored = restoreGame(puzzle, state);
  if (!restored) return null;
  // Version 1 had no timer or counters: start them at zero.
  const counter = (value: unknown): number | null =>
    value === undefined && data.schemaVersion === 1
      ? 0
      : typeof value === 'number' && Number.isFinite(value) && value >= 0
        ? value
        : null;
  const elapsedMs = counter(data.elapsedMs);
  const mistakes = counter(data.mistakes);
  const hintsUsed = counter(data.hintsUsed);
  if (elapsedMs === null || mistakes === null || hintsUsed === null) return null;
  return {
    schemaVersion: SAVED_GAME_VERSION,
    difficulty: difficulty as Difficulty,
    id,
    number,
    seed,
    puzzle,
    solution,
    state: restored,
    elapsedMs,
    mistakes: Math.floor(mistakes),
    hintsUsed: Math.floor(hintsUsed),
  };
}

/** Keeps the game in IndexedDB, falling back to memory where it is unavailable (private windows). */
export function createIndexedDbGameStore(): GameStore {
  let memory: SavedGame | null = null;
  return {
    async load() {
      try {
        const stored = await get<unknown>(KEY);
        if (stored !== undefined) return parseSavedGame(stored);
      } catch {
        // storage unavailable; use what we have in memory
      }
      return memory;
    },
    async save(game) {
      memory = game;
      try {
        await set(KEY, game);
      } catch {
        // keep the in-memory copy
      }
    },
    async clear() {
      memory = null;
      try {
        await del(KEY);
      } catch {
        // nothing stored to clear
      }
    },
  };
}

export function createMemoryGameStore(initial: SavedGame | null = null): GameStore {
  let current = initial;
  return {
    load: () => Promise.resolve(current),
    save(game) {
      current = game;
      return Promise.resolve();
    },
    clear() {
      current = null;
      return Promise.resolve();
    },
  };
}

export const GameStoreContext = createContext<GameStore>(createIndexedDbGameStore());

export function useGameStore(): GameStore {
  return useContext(GameStoreContext);
}
