import { createGame, SAMPLE_PUZZLE } from '@sudoku/shared';
import { describe, expect, it } from 'vitest';
import { parseSavedGame, SAVED_GAME_VERSION } from './saved';
import type { SavedGame } from './saved';

function record(): SavedGame {
  return {
    schemaVersion: SAVED_GAME_VERSION,
    difficulty: 'hard',
    id: 'abc',
    number: 7,
    seed: null,
    puzzle: SAMPLE_PUZZLE.puzzle,
    solution: SAMPLE_PUZZLE.solution,
    state: createGame(SAMPLE_PUZZLE.puzzle),
    elapsedMs: 83_000,
    mistakes: 2,
    hintsUsed: 0,
  };
}

/** What comes back from storage: the same data after a JSON round trip. */
function stored(patch: Record<string, unknown> = {}): unknown {
  return { ...(JSON.parse(JSON.stringify(record())) as object), ...patch };
}

describe('parseSavedGame', () => {
  it('accepts a valid record', () => {
    expect(parseSavedGame(stored())).toEqual(record());
  });

  it('ignores an unknown schema version', () => {
    expect(parseSavedGame(stored({ schemaVersion: SAVED_GAME_VERSION + 1 }))).toBeNull();
    expect(parseSavedGame(stored({ schemaVersion: undefined }))).toBeNull();
  });

  it('upgrades a version 1 record, starting the timer and counters at zero', () => {
    const rest = stored() as Record<string, unknown>;
    delete rest.elapsedMs;
    delete rest.mistakes;
    delete rest.hintsUsed;
    expect(parseSavedGame({ ...rest, schemaVersion: 1 })).toEqual({
      ...record(),
      elapsedMs: 0,
      mistakes: 0,
      hintsUsed: 0,
    });
  });

  it('ignores a current record with a missing or invalid timer or counter', () => {
    expect(parseSavedGame(stored({ elapsedMs: undefined }))).toBeNull();
    expect(parseSavedGame(stored({ elapsedMs: -1 }))).toBeNull();
    expect(parseSavedGame(stored({ mistakes: 'many' }))).toBeNull();
    expect(parseSavedGame(stored({ hintsUsed: NaN }))).toBeNull();
  });

  it('ignores damaged records instead of throwing', () => {
    expect(parseSavedGame(null)).toBeNull();
    expect(parseSavedGame('nope')).toBeNull();
    expect(parseSavedGame(stored({ difficulty: 'impossible' }))).toBeNull();
    expect(parseSavedGame(stored({ number: 0 }))).toBeNull();
    expect(parseSavedGame(stored({ seed: 'x' }))).toBeNull();
    expect(parseSavedGame(stored({ state: { puzzle: SAMPLE_PUZZLE.puzzle } }))).toBeNull();
    expect(parseSavedGame(stored({ puzzle: '1'.repeat(81) }))).toBeNull();
  });
});
