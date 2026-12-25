import type { SaveGamesResponse } from '@sudoku/shared/responses';
import { describe, expect, it, vi } from 'vitest';
import { createMemoryRecordStore, newRecord } from '../../persistence/records/records';
import type { GameRecord } from '../../persistence/records/records';
import { createMemoryOutbox } from '../outbox/outbox';
import { flushOutbox } from './flush';

const record = (n: number): GameRecord =>
  newRecord(
    { id: `p${n}`, difficulty: 'easy', number: n, elapsedMs: 1, mistakes: 0, hintsUsed: 0 },
    'completed',
    n,
  );

const acceptAll = (_username: string, games: GameRecord[]): Promise<SaveGamesResponse> =>
  Promise.resolve({ accepted: games.map((game) => game.id), rejected: [], unlocked: [] });

async function setup(total: number) {
  const all = Array.from({ length: total }, (_, n) => record(n + 1));
  const records = createMemoryRecordStore(all);
  const outbox = createMemoryOutbox();
  await outbox.queue(
    all.map((game) => game.id),
    'Player',
  );
  return { records, outbox };
}

describe('flushOutbox', () => {
  it('sends the queue in batches and does not send it again', async () => {
    const deps = await setup(150);
    const send = vi.fn(acceptAll);
    const result = await flushOutbox('player', { ...deps, send });
    expect(result.accepted).toHaveLength(150);
    expect(send).toHaveBeenCalledTimes(2);
    await flushOutbox('player', { ...deps, send });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('keeps what was not answered for, and sends it next time', async () => {
    const deps = await setup(150);
    const send = vi.fn(acceptAll).mockImplementationOnce(acceptAll);
    send.mockImplementationOnce(() => Promise.reject(new Error('offline')));
    await expect(flushOutbox('player', { ...deps, send })).rejects.toThrow('offline');
    expect(Object.keys((await deps.outbox.read()).pending)).toHaveLength(50);
    expect((await flushOutbox('player', { ...deps, send })).accepted).toHaveLength(50);
  });

  it('leaves another account’s games alone', async () => {
    const deps = await setup(2);
    const send = vi.fn(acceptAll);
    await flushOutbox('someone_else', { ...deps, send });
    expect(send).not.toHaveBeenCalled();
  });

  it('does not queue a game again once the server has answered for it', async () => {
    const { outbox, records } = await setup(1);
    const [game] = await records.list();
    await outbox.settle([game?.id ?? ''], 'Player');
    await outbox.queue([game?.id ?? ''], 'Other');
    expect((await outbox.read()).pending).toEqual({});
  });
});
