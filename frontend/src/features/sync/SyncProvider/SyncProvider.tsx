import type { SaveGamesResponse } from '@sudoku/shared/responses';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { sendGames } from '../../../api/games';
import { reportFailure } from '../../../logic/reportFailure/reportFailure';
import { rememberedAccount } from '../../account/rememberedAccount';
import { useAccount } from '../../account/useAccount/useAccount';
import { RecordStoreContext, useRecordStore } from '../../persistence/records/records';
import type { RecordStore } from '../../persistence/records/records';
import { retryDelay } from '../backoff/backoff';
import { flushOutbox } from '../flush/flush';
import { createIndexedDbOutbox, waitingFor } from '../outbox/outbox';
import type { Outbox } from '../outbox/outbox';
import { SyncContext } from '../SyncContext';

/**
 * Sends the signed-in player's games to their account. The record store handed down here queues
 * each game as it is recorded, so the game screens need to know nothing about accounts.
 */
export function SyncProvider({ children, outbox }: { children: ReactNode; outbox?: Outbox }) {
  const base = useRecordStore();
  const [queue] = useState(() => outbox ?? createIndexedDbOutbox());
  const username = useAccount().user?.username;

  const [sent, setSent] = useState<SaveGamesResponse | null>(null);

  const [pending, setPending] = useState(0);
  const count = useCallback(async () => {
    const name = rememberedAccount();
    setPending(name === null ? 0 : waitingFor(await queue.read(), name).length);
  }, [queue]);

  const flush = useCallback(
    async (name: string) => {
      try {
        const result = await flushOutbox(name, { records: base, outbox: queue, send: sendGames });
        if (result.accepted.length > 0) setSent(result);
        return result;
      } finally {
        await count();
      }
    },
    [base, queue, count],
  );

  /** The next attempt after a failed one. */
  const retry = useRef<{ timer?: ReturnType<typeof setTimeout>; failures: number }>({
    failures: 0,
  });
  const stopRetrying = useCallback(() => {
    clearTimeout(retry.current.timer);
    retry.current = { failures: 0 };
  }, []);
  // A failure leaves the games queued, to be tried again after a growing wait.
  const flushQuietly = useCallback(
    function attempt(name: string) {
      clearTimeout(retry.current.timer);
      flush(name)
        .then(stopRetrying)
        .catch((error: unknown) => {
          reportFailure('send games to the account')(error);
          clearTimeout(retry.current.timer);
          retry.current.timer = setTimeout(() => {
            attempt(name);
          }, retryDelay(retry.current.failures++));
        });
    },
    [flush, stopRetrying],
  );

  const records = useMemo<RecordStore>(
    () => ({
      list: () => base.list(),
      remove: (ids) => base.remove(ids),
      async add(record) {
        await base.add(record);
        const owner = rememberedAccount();
        if (owner === null) return;
        await queue.queue([record.id], owner);
        await count();
        // Not awaited: finishing a game never waits for the network.
        flushQuietly(owner);
      },
    }),
    [base, queue, count, flushQuietly],
  );

  useEffect(() => {
    if (username === undefined) {
      count().catch(reportFailure('count the games waiting to be sent'));
      return;
    }
    const send = () => {
      stopRetrying();
      flushQuietly(username);
    };
    send();
    window.addEventListener('online', send);
    return () => {
      window.removeEventListener('online', send);
      stopRetrying();
    };
  }, [username, count, flushQuietly, stopRetrying]);

  const api = useMemo(
    () => ({ outbox: queue, flush, sent, pending }),
    [queue, flush, sent, pending],
  );
  return (
    <SyncContext.Provider value={api}>
      <RecordStoreContext.Provider value={records}>{children}</RecordStoreContext.Provider>
    </SyncContext.Provider>
  );
}
