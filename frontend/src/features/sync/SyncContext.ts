import type { SaveGamesResponse } from '@sudoku/shared/responses';
import { createContext, useContext } from 'react';
import { createMemoryOutbox } from './outbox/outbox';
import type { Outbox } from './outbox/outbox';

export interface SyncApi {
  outbox: Outbox;
  /** Sends whatever is waiting for this account. */
  flush: (username: string) => Promise<SaveGamesResponse>;
}

/** Without a provider (as in most tests) nothing is ever sent. */
export const SyncContext = createContext<SyncApi>({
  outbox: createMemoryOutbox(),
  flush: () => Promise.resolve({ accepted: [], rejected: [] }),
});

export function useSync(): SyncApi {
  return useContext(SyncContext);
}
