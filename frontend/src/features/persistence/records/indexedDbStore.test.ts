import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createIndexedDbRecordStore, newRecord } from './records';
import type { GameRecord } from './records';

const disk = vi.hoisted((): { value: unknown; readFails: boolean; writeFails: boolean } => ({
  value: undefined,
  readFails: false,
  writeFails: false,
}));

vi.mock('idb-keyval', () => ({
  get: () =>
    disk.readFails ? Promise.reject(new Error('read failed')) : Promise.resolve(disk.value),
  set: (_key: string, value: unknown) => {
    if (disk.writeFails) return Promise.reject(new Error('write failed'));
    disk.value = value;
    return Promise.resolve();
  },
  // As in the library: one transaction, so nothing is written when the read fails.
  update: (_key: string, updater: (old: unknown) => unknown) => {
    if (disk.readFails || disk.writeFails) return Promise.reject(new Error('transaction failed'));
    disk.value = updater(disk.value);
    return Promise.resolve();
  },
}));

const game = (id: string, at: number): GameRecord =>
  newRecord(
    { id, difficulty: 'easy', number: 1, elapsedMs: 1000, mistakes: 0, hintsUsed: 0 },
    'completed',
    at,
  );
const ids = (records: readonly unknown[]) => (records as GameRecord[]).map((r) => r.puzzleId);

describe('the IndexedDB record store', () => {
  beforeEach(() => {
    Object.assign(disk, { value: undefined, readFails: false, writeFails: false });
  });

  it('keeps the history when a read fails while adding', async () => {
    disk.value = [game('a', 1), game('b', 2)];
    const store = createIndexedDbRecordStore();
    disk.readFails = true;
    await store.add(game('c', 3));
    expect(ids(disk.value as unknown[])).toEqual(['a', 'b']);
    expect(ids(await store.list())).toEqual(['c']);

    disk.readFails = false;
    expect(ids(await store.list())).toEqual(['a', 'b', 'c']);
  });

  it('writes a game that could not be saved along with the next one', async () => {
    disk.value = [game('a', 1)];
    const store = createIndexedDbRecordStore();
    disk.writeFails = true;
    await store.add(game('b', 2));
    expect(ids(await store.list())).toEqual(['a', 'b']);

    disk.writeFails = false;
    await store.add(game('c', 3));
    expect(ids(disk.value as unknown[])).toEqual(['a', 'b', 'c']);
  });

  it('leaves entries it does not recognise in storage', async () => {
    const newer = { id: 'future', shape: 'unknown' };
    disk.value = [newer];
    const store = createIndexedDbRecordStore();
    await store.add(game('a', 1));
    expect(disk.value).toEqual([newer, game('a', 1)]);
    expect(ids(await store.list())).toEqual(['a']);
  });
});
