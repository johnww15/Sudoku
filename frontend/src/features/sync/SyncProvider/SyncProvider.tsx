import type { SaveGamesResponse } from '@sudoku/shared/responses';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { sendGames } from '../../../api/games';
import { reportFailure } from '../../../logic/reportFailure/reportFailure';
import { rememberedAccount } from '../../account/rememberedAccount';
import { useAccount } from '../../account/useAccount/useAccount';
import { RecordStoreContext, useRecordStore } from '../../persistence/records/records';
import type { RecordStore } from '../../persistence/records/records';
import { flushOutbox } from '../flush/flush';
import { createIndexedDbOutbox } from '../outbox/outbox';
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

  const flush = useCallback(
    async (name: string) => {
      const result = await flushOutbox(name, { records: base, outbox: queue, send: sendGames });
      if (result.accepted.length > 0) setSent(result);
      return result;
    },
    [base, queue],
  );
  // A failure leaves the games queued, to go with the next one or when the connection returns.
  const flushQuietly = useCallback(
    (name: string) => {
      flush(name).catch(reportFailure('send games to the account'));
    },
    [flush],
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
        // Not awaited: finishing a game never waits for the network.
        flushQuietly(owner);
      },
    }),
    [base, queue, flushQuietly],
  );

  useEffect(() => {
    if (username === undefined) return;
    const send = () => {
      flushQuietly(username);
    };
    send();
    window.addEventListener('online', send);
    return () => {
      window.removeEventListener('online', send);
    };
  }, [username, flushQuietly]);

  const api = useMemo(() => ({ outbox: queue, flush, sent }), [queue, flush, sent]);
  return (
    <SyncContext.Provider value={api}>
      <RecordStoreContext.Provider value={records}>{children}</RecordStoreContext.Provider>
    </SyncContext.Provider>
  );
}
