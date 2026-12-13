import type { Difficulty } from '@sudoku/shared';
import { DIFFICULTY_ORDER } from '@sudoku/shared';
import { get, set } from 'idb-keyval';
import { createContext, useContext } from 'react';
import type { SavedGame } from './saved';

export type RecordStatus = 'completed' | 'abandoned' | 'failed';

/** One finished (or given up) game. SUD-011 builds history and statistics on these. */
export interface GameRecord {
  id: string;
  puzzleId: string;
  difficulty: Difficulty;
  number: number;
  status: RecordStatus;
  elapsedMs: number;
  mistakes: number;
  hintsUsed: number;
  /** When the game ended, in milliseconds since the epoch. */
  endedAt: number;
}

/** Games that are no longer in progress on this device, oldest first. */
export interface RecordStore {
  list(): Promise<GameRecord[]>;
  add(record: GameRecord): Promise<void>;
}

const KEY = 'game-records';
const STATUSES: readonly string[] = ['completed', 'abandoned', 'failed'];

function isRecord(value: unknown): value is GameRecord {
  if (typeof value !== 'object' || value === null) return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    typeof r.puzzleId === 'string' &&
    DIFFICULTY_ORDER.some((level) => level === r.difficulty) &&
    typeof r.number === 'number' &&
    typeof r.status === 'string' &&
    STATUSES.includes(r.status) &&
    typeof r.elapsedMs === 'number' &&
    typeof r.mistakes === 'number' &&
    typeof r.hintsUsed === 'number' &&
    typeof r.endedAt === 'number'
  );
}

export function newRecord(
  game: Pick<SavedGame, 'id' | 'difficulty' | 'number' | 'elapsedMs' | 'mistakes' | 'hintsUsed'>,
  status: RecordStatus,
  elapsedMs: number = game.elapsedMs,
  mistakes: number = game.mistakes,
  now: number = Date.now(),
): GameRecord {
  return {
    id: `${game.id}:${now}`,
    puzzleId: game.id,
    difficulty: game.difficulty,
    number: game.number,
    status,
    elapsedMs,
    mistakes,
    hintsUsed: game.hintsUsed,
    endedAt: now,
  };
}

/** Keeps records in IndexedDB, falling back to memory where it is unavailable (private windows). */
export function createIndexedDbRecordStore(): RecordStore {
  let memory: GameRecord[] = [];
  return {
    async list() {
      try {
        const stored = await get<unknown>(KEY);
        if (Array.isArray(stored)) memory = stored.filter(isRecord);
      } catch {
        // storage unavailable; use what we have in memory
      }
      return memory;
    },
    async add(record) {
      const current = await this.list();
      memory = [...current.filter((entry) => entry.id !== record.id), record];
      try {
        await set(KEY, memory);
      } catch {
        // keep the in-memory copy
      }
    },
  };
}

export function createMemoryRecordStore(initial: GameRecord[] = []): RecordStore {
  let items = [...initial];
  return {
    list: () => Promise.resolve(items),
    add(record) {
      items = [...items.filter((entry) => entry.id !== record.id), record];
      return Promise.resolve();
    },
  };
}

export const RecordStoreContext = createContext<RecordStore>(createIndexedDbRecordStore());

export function useRecordStore(): RecordStore {
  return useContext(RecordStoreContext);
}
