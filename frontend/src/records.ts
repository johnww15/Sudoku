import type { Difficulty } from '@sudoku/shared';
import { DIFFICULTY_ORDER } from '@sudoku/shared';
import { get, set } from 'idb-keyval';
import { createContext, useContext } from 'react';
import type { SavedGame } from './saved';

/** Query key for the list of game records. */
export const RECORDS_QUERY_KEY = ['records'] as const;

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
  /** True when no hint was used. */
  hintFree: boolean;
  /** When the game ended, in milliseconds since the epoch. */
  endedAt: number;
}

/** A puzzle the player has completed, as used to avoid serving it again. */
export interface PlayedPuzzle {
  id: string;
  difficulty: Difficulty;
  number: number;
}

/** Puzzles completed at least once, oldest first, each listed once at its latest completion. */
export function playedPuzzles(records: readonly GameRecord[]): PlayedPuzzle[] {
  const latest = new Map<string, GameRecord>();
  for (const record of records) {
    if (record.status !== 'completed') continue;
    const seen = latest.get(record.puzzleId);
    if (!seen || record.endedAt >= seen.endedAt) latest.set(record.puzzleId, record);
  }
  return [...latest.values()]
    .sort((a, b) => a.endedAt - b.endedAt)
    .map(({ puzzleId, difficulty, number }) => ({ id: puzzleId, difficulty, number }));
}

/** Games that are no longer in progress on this device, oldest first. */
export interface RecordStore {
  list(): Promise<GameRecord[]>;
  add(record: GameRecord): Promise<void>;
}

const KEY = 'game-records';
const STATUSES: readonly string[] = ['completed', 'abandoned', 'failed'];

/** Records written before `hintFree` existed get it from `hintsUsed`. */
function withHintFree(record: GameRecord): GameRecord {
  return { ...record, hintFree: record.hintsUsed === 0 };
}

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

export interface RecordInput {
  id: string;
  difficulty: Difficulty;
  number: number;
  elapsedMs: number;
  mistakes: number;
  hintsUsed: number;
}

export function newRecord(
  input: RecordInput,
  status: RecordStatus,
  now: number = Date.now(),
): GameRecord {
  return {
    id: `${input.id}:${now}`,
    puzzleId: input.id,
    difficulty: input.difficulty,
    number: input.number,
    status,
    elapsedMs: input.elapsedMs,
    mistakes: input.mistakes,
    hintsUsed: input.hintsUsed,
    hintFree: input.hintsUsed === 0,
    endedAt: now,
  };
}

/** The record for a saved game that is being left behind. */
export function abandonedRecord(saved: SavedGame, now?: number): GameRecord {
  return newRecord(
    {
      id: saved.id,
      difficulty: saved.difficulty,
      number: saved.number,
      elapsedMs: saved.elapsedMs,
      mistakes: saved.mistakes,
      hintsUsed: saved.state.hintsUsed,
    },
    'abandoned',
    now,
  );
}

/** Keeps records in IndexedDB, falling back to memory where it is unavailable (private windows). */
export function createIndexedDbRecordStore(): RecordStore {
  let memory: GameRecord[] = [];
  return {
    async list() {
      try {
        const stored = await get<unknown>(KEY);
        if (Array.isArray(stored)) memory = stored.filter(isRecord).map(withHintFree);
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
