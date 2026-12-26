import type { SaveGamesResponse } from '@sudoku/shared/responses';
import { BATCH_SIZE } from '../../../api/games';
import type { GameRecord, RecordStore } from '../../persistence/records/records';
import type { Outbox } from '../outbox/outbox';

export interface FlushDependencies {
  records: RecordStore;
  outbox: Outbox;
  send: (username: string, games: GameRecord[]) => Promise<SaveGamesResponse>;
}

/**
 * Sends the games waiting for this account. Each batch is crossed off only once the server has
 * answered for it, so a failure leaves the rest queued for next time.
 */
export async function flushOutbox(
  username: string,
  { records, outbox, send }: FlushDependencies,
): Promise<SaveGamesResponse> {
  const name = username.toLowerCase();
  const { pending } = await outbox.read();
  const waiting = Object.keys(pending).filter((id) => pending[id]?.toLowerCase() === name);
  const stored = new Map((await records.list()).map((record) => [record.id, record]));
  const games = waiting.flatMap((id) => stored.get(id) ?? []);
  const gone = waiting.filter((id) => !stored.has(id));
  if (gone.length > 0) await outbox.settle(gone, username);

  const result: SaveGamesResponse = { accepted: [], rejected: [], unlocked: [] };
  for (let start = 0; start < games.length; start += BATCH_SIZE) {
    const { accepted, rejected, unlocked } = await send(
      username,
      games.slice(start, start + BATCH_SIZE),
    );
    await outbox.settle([...accepted, ...rejected.map((entry) => entry.id)], username);
    result.accepted.push(...accepted);
    result.rejected.push(...rejected);
    result.unlocked.push(...unlocked);
  }
  return result;
}
