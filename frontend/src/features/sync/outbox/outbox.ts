import { get, update } from 'idb-keyval';

/** Which account each game belongs to, by record id. A game absent from both is a guest's. */
export interface OutboxState {
  /** Waiting to be sent. */
  pending: Record<string, string>;
  /** Answered by the server, whether it took the game or refused it. */
  done: Record<string, string>;
}

export interface Outbox {
  read(): Promise<OutboxState>;
  /** Marks games as this account's, to be sent. */
  queue(ids: readonly string[], username: string): Promise<void>;
  settle(ids: readonly string[], username: string): Promise<void>;
}

const KEY = 'sync-outbox';
const empty = (): OutboxState => ({ pending: {}, done: {} });

function parse(value: unknown): OutboxState {
  const state = value as Partial<OutboxState> | null | undefined;
  return { pending: { ...state?.pending }, done: { ...state?.done } };
}

export function queued(state: OutboxState, ids: readonly string[], username: string): OutboxState {
  const pending = { ...state.pending };
  for (const id of ids) if (!(id in state.done)) pending[id] = username;
  return { pending, done: state.done };
}

export function settled(state: OutboxState, ids: readonly string[], username: string): OutboxState {
  const pending = { ...state.pending };
  const done = { ...state.done };
  for (const id of ids) {
    delete pending[id];
    done[id] = username;
  }
  return { pending, done };
}

/** The ids waiting to be sent to this account. Usernames differ only in case for display. */
export function waitingFor(state: OutboxState, username: string): string[] {
  const name = username.toLowerCase();
  return Object.keys(state.pending).filter((id) => state.pending[id]?.toLowerCase() === name);
}

export function createIndexedDbOutbox(): Outbox {
  // Used as it is where IndexedDB is unavailable.
  let memory = empty();
  const change = async (next: (state: OutboxState) => OutboxState) => {
    memory = next(memory);
    try {
      await update<unknown>(KEY, (stored) => next(parse(stored)));
    } catch {
      // keep the in-memory copy
    }
  };
  return {
    async read() {
      try {
        memory = parse(await get<unknown>(KEY));
      } catch {
        // storage unavailable; use what we have in memory
      }
      return memory;
    },
    queue: (ids, username) => change((state) => queued(state, ids, username)),
    settle: (ids, username) => change((state) => settled(state, ids, username)),
  };
}

export function createMemoryOutbox(): Outbox {
  let state = empty();
  return {
    read: () => Promise.resolve(state),
    queue(ids, username) {
      state = queued(state, ids, username);
      return Promise.resolve();
    },
    settle(ids, username) {
      state = settled(state, ids, username);
      return Promise.resolve();
    },
  };
}
