import { SAMPLE_PUZZLE } from '@sudoku/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryPuzzlePool, PuzzlePoolContext } from '../../persistence/pool/pool';
import { createMemoryRecordStore, RecordStoreContext } from '../../persistence/records/records';
import { PoolRefill } from './PoolRefill';

const puzzle = {
  id: '00000000-0000-4000-8000-000000000001',
  difficulty: 'easy',
  number: 1,
  givens: SAMPLE_PUZZLE.puzzle,
  solution: SAMPLE_PUZZLE.solution,
};

function renderRefill() {
  const pool = createMemoryPuzzlePool();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <PuzzlePoolContext.Provider value={pool}>
          <RecordStoreContext.Provider value={createMemoryRecordStore()}>
            <PoolRefill />
          </RecordStoreContext.Provider>
        </PuzzlePoolContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return pool;
}

describe('PoolRefill', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('stocks the pool from the API', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(Response.json({ puzzles: [puzzle] }))),
    );
    const pool = renderRefill();
    await waitFor(async () => {
      expect(await pool.list('easy')).toEqual([puzzle]);
    });
  });

  it('asks for nothing while offline', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const request = vi.fn();
    vi.stubGlobal('fetch', request);
    renderRefill();
    expect(request).not.toHaveBeenCalled();
  });
});
