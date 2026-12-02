import type { Difficulty } from '@sudoku/shared';
import { get, set } from 'idb-keyval';
import { createContext, useContext } from 'react';

export interface PlayedPuzzle {
  id: string;
  difficulty: Difficulty;
  number: number;
}

/** Puzzles the player has completed on this device, oldest first. */
export interface PlayedStore {
  list(): Promise<PlayedPuzzle[]>;
  /** Records a completed puzzle; completing it again moves it to the end. */
  add(puzzle: PlayedPuzzle): Promise<void>;
}

const KEY = 'played-puzzles';

/** Keeps the list in IndexedDB, falling back to memory where it is unavailable (private windows). */
export function createIndexedDbStore(): PlayedStore {
  let memory: PlayedPuzzle[] = [];
  return {
    async list() {
      try {
        memory = (await get<PlayedPuzzle[]>(KEY)) ?? memory;
      } catch {
        // storage unavailable; use what we have in memory
      }
      return memory;
    },
    async add(puzzle) {
      const current = await this.list();
      memory = [...current.filter((entry) => entry.id !== puzzle.id), puzzle];
      try {
        await set(KEY, memory);
      } catch {
        // keep the in-memory copy
      }
    },
  };
}

export function createMemoryStore(initial: PlayedPuzzle[] = []): PlayedStore {
  let items = [...initial];
  return {
    list: () => Promise.resolve(items),
    add(puzzle) {
      items = [...items.filter((entry) => entry.id !== puzzle.id), puzzle];
      return Promise.resolve();
    },
  };
}

export const PlayedStoreContext = createContext<PlayedStore>(createIndexedDbStore());

export function usePlayedStore(): PlayedStore {
  return useContext(PlayedStoreContext);
}
