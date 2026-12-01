import { describe, expect, it } from 'vitest';
import { parsePuzzle } from './board';
import { SAMPLE_PUZZLE } from './fixtures/sample-puzzle';
import { createGame, gameReducer } from './game';
import type { GameAction, GameState } from './game';

const givens = parsePuzzle(SAMPLE_PUZZLE.puzzle);
const solution = parsePuzzle(SAMPLE_PUZZLE.solution);
const firstGiven = givens.findIndex((v) => v !== 0);
const firstEmpty = givens.findIndex((v) => v === 0);

function run(state: GameState, ...actions: GameAction[]): GameState {
  return actions.reduce(gameReducer, state);
}

describe('createGame', () => {
  it('marks nonzero cells as given and starts unselected', () => {
    const game = createGame(SAMPLE_PUZZLE.puzzle);
    expect(game.cells).toHaveLength(81);
    expect(game.selected).toBeNull();
    expect(game.status).toBe('playing');
    game.cells.forEach((cell, i) => {
      expect(cell.given).toBe(givens[i] !== 0);
      expect(cell.value).toBe(givens[i]);
    });
  });

  it('rejects an invalid puzzle string', () => {
    expect(() => createGame('nope')).toThrow();
  });
});

describe('selection', () => {
  const game = createGame(SAMPLE_PUZZLE.puzzle);

  it('selects and deselects a cell, including givens', () => {
    expect(run(game, { type: 'select', index: firstGiven }).selected).toBe(firstGiven);
    expect(run(game, { type: 'select', index: 5 }, { type: 'select', index: null }).selected).toBe(
      null,
    );
  });

  it('ignores out-of-range selections', () => {
    expect(run(game, { type: 'select', index: 81 })).toBe(game);
    expect(run(game, { type: 'select', index: -1 })).toBe(game);
  });

  it('moves with arrows, clamping at the edges', () => {
    const start = run(game, { type: 'select', index: 0 });
    expect(run(start, { type: 'move', dRow: -1, dCol: 0 }).selected).toBe(0);
    expect(run(start, { type: 'move', dRow: 0, dCol: -1 }).selected).toBe(0);
    expect(run(start, { type: 'move', dRow: 1, dCol: 1 }).selected).toBe(10);
    const end = run(game, { type: 'select', index: 80 });
    expect(run(end, { type: 'move', dRow: 1, dCol: 1 }).selected).toBe(80);
  });

  it('starts at the first cell when moving with nothing selected', () => {
    expect(run(game, { type: 'move', dRow: 1, dCol: 0 }).selected).toBe(0);
  });
});

describe('entering and erasing', () => {
  const game = createGame(SAMPLE_PUZZLE.puzzle);

  it('does nothing without a selection', () => {
    expect(run(game, { type: 'enter', digit: 5 })).toBe(game);
    expect(run(game, { type: 'erase' })).toBe(game);
  });

  it('places a digit in an empty cell and does not mutate the previous state', () => {
    const selected = run(game, { type: 'select', index: firstEmpty });
    const next = run(selected, { type: 'enter', digit: 4 });
    expect(next.cells[firstEmpty]?.value).toBe(4);
    expect(selected.cells[firstEmpty]?.value).toBe(0);
  });

  it('replaces an existing player digit', () => {
    const next = run(
      game,
      { type: 'select', index: firstEmpty },
      { type: 'enter', digit: 4 },
      { type: 'enter', digit: 7 },
    );
    expect(next.cells[firstEmpty]?.value).toBe(7);
  });

  it('never changes a given cell', () => {
    const selected = run(game, { type: 'select', index: firstGiven });
    expect(run(selected, { type: 'enter', digit: 9 })).toBe(selected);
    expect(run(selected, { type: 'erase' })).toBe(selected);
  });

  it('erases a player digit and is a no-op on an empty cell', () => {
    const filled = run(game, { type: 'select', index: firstEmpty }, { type: 'enter', digit: 4 });
    expect(run(filled, { type: 'erase' }).cells[firstEmpty]?.value).toBe(0);
    const empty = run(game, { type: 'select', index: firstEmpty });
    expect(run(empty, { type: 'erase' })).toBe(empty);
  });

  it('ignores invalid digits', () => {
    const selected = run(game, { type: 'select', index: firstEmpty });
    expect(run(selected, { type: 'enter', digit: 0 })).toBe(selected);
    expect(run(selected, { type: 'enter', digit: 10 })).toBe(selected);
    expect(run(selected, { type: 'enter', digit: 2.5 })).toBe(selected);
  });
});

describe('solving', () => {
  function solveAll(state: GameState): GameState {
    let current = state;
    givens.forEach((value, i) => {
      if (value === 0) {
        current = run(
          current,
          { type: 'select', index: i },
          { type: 'enter', digit: solution[i] ?? 0 },
        );
      }
    });
    return current;
  }

  it('becomes solved when the last correct digit is placed', () => {
    const almost = solveAll(createGame(SAMPLE_PUZZLE.puzzle));
    expect(almost.status).toBe('solved');
  });

  it('stays playing when the grid is full but wrong', () => {
    let current = createGame(SAMPLE_PUZZLE.puzzle);
    givens.forEach((value, i) => {
      if (value === 0) {
        current = run(current, { type: 'select', index: i }, { type: 'enter', digit: 1 });
      }
    });
    expect(current.status).toBe('playing');
  });

  it('ignores input once solved, until reset', () => {
    const solved = solveAll(createGame(SAMPLE_PUZZLE.puzzle));
    expect(run(solved, { type: 'select', index: 3 })).toBe(solved);
    expect(run(solved, { type: 'erase' })).toBe(solved);
    const fresh = run(solved, { type: 'reset' });
    expect(fresh.status).toBe('playing');
    expect(fresh.cells.map((c) => c.value)).toEqual(givens);
  });
});
