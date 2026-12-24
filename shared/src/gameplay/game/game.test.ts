import { describe, expect, it } from 'vitest';
import { parsePuzzle } from '../board/board';
import { SAMPLE_PUZZLE } from '../../testing/fixtures/sample-puzzle';
import { MAX_HISTORY, createGame, gameReducer, restoreGame } from './game';
import { peersOf } from '../highlights/highlights';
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

describe('notes', () => {
  const game = createGame(SAMPLE_PUZZLE.puzzle);
  const selected = run(game, { type: 'select', index: firstEmpty }, { type: 'toggleNotesMode' });
  const bit = (digit: number) => 1 << (digit - 1);

  it('toggles notes mode without touching history', () => {
    expect(selected.notesMode).toBe(true);
    expect(selected.past).toHaveLength(0);
  });

  it('adds and removes a note on an empty cell, leaving the value alone', () => {
    const noted = run(selected, { type: 'enter', digit: 3 }, { type: 'enter', digit: 5 });
    expect(noted.cells[firstEmpty]?.notes).toBe(bit(3) | bit(5));
    expect(noted.cells[firstEmpty]?.value).toBe(0);
    const removed = run(noted, { type: 'enter', digit: 3 });
    expect(removed.cells[firstEmpty]?.notes).toBe(bit(5));
  });

  it('ignores note entry on givens and filled cells', () => {
    const onGiven = run(
      selected,
      { type: 'select', index: firstGiven },
      { type: 'enter', digit: 2 },
    );
    expect(onGiven.past).toHaveLength(0);
    const filled = run(
      game,
      { type: 'select', index: firstEmpty },
      { type: 'enter', digit: 4 },
      { type: 'toggleNotesMode' },
    );
    const after = run(filled, { type: 'enter', digit: 2 });
    expect(after.cells[firstEmpty]?.notes).toBe(0);
  });

  it('erase clears notes on an empty cell', () => {
    const noted = run(selected, { type: 'enter', digit: 3 }, { type: 'erase' });
    expect(noted.cells[firstEmpty]?.notes).toBe(0);
  });

  it('clears the digit from peer notes when placed, and can be switched off', () => {
    const peer = peersOf(firstEmpty).find((p) => givens[p] === 0) ?? -1;
    const prepared = run(
      game,
      { type: 'select', index: peer },
      { type: 'toggleNotesMode' },
      { type: 'enter', digit: 4 },
      { type: 'toggleNotesMode' },
      { type: 'select', index: firstEmpty },
    );
    expect(prepared.cells[peer]?.notes).toBe(bit(4));
    const cleared = run(prepared, { type: 'enter', digit: 4 });
    expect(cleared.cells[peer]?.notes).toBe(0);
    const kept = run(prepared, { type: 'enter', digit: 4, clearPeerNotes: false });
    expect(kept.cells[peer]?.notes).toBe(bit(4));
  });
});

describe('undo and redo', () => {
  const game = createGame(SAMPLE_PUZZLE.puzzle);
  const empties = givens.flatMap((v, i) => (v === 0 ? [i] : []));

  it('restores exact board and notes, including peer-note auto-clean', () => {
    const peer = peersOf(firstEmpty).find((p) => givens[p] === 0) ?? -1;
    const before = run(
      game,
      { type: 'select', index: peer },
      { type: 'toggleNotesMode' },
      { type: 'enter', digit: 4 },
      { type: 'toggleNotesMode' },
      { type: 'select', index: firstEmpty },
    );
    const placed = run(before, { type: 'enter', digit: 4 });
    expect(placed.cells[peer]?.notes).toBe(0);
    const undone = run(placed, { type: 'undo' });
    expect(undone.cells).toEqual(before.cells);
    const redone = run(undone, { type: 'redo' });
    expect(redone.cells).toEqual(placed.cells);
  });

  it('clears redo when a new action follows an undo', () => {
    const s = run(
      game,
      { type: 'select', index: firstEmpty },
      { type: 'enter', digit: 4 },
      { type: 'undo' },
    );
    expect(s.future).toHaveLength(1);
    expect(run(s, { type: 'enter', digit: 6 }).future).toHaveLength(0);
  });

  it('is a no-op with nothing to undo or redo', () => {
    expect(run(game, { type: 'undo' })).toBe(game);
    expect(run(game, { type: 'redo' })).toBe(game);
  });

  it('does not record selection, movement or no-op actions', () => {
    const s = run(
      game,
      { type: 'select', index: firstEmpty },
      { type: 'move', dRow: 1, dCol: 0 },
      { type: 'erase' },
    );
    expect(s.past).toHaveLength(0);
  });

  it('undoing a solving move returns to playing', () => {
    let s = game;
    for (const i of empties)
      s = run(s, { type: 'select', index: i }, { type: 'enter', digit: solution[i] ?? 0 });
    expect(s.status).toBe('solved');
    expect(run(s, { type: 'undo' })).toBe(s);
  });

  it('undoing every action of a long mixed sequence returns the initial board', () => {
    let seed = 12345;
    const rand = (n: number) => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed % n;
    };
    let s = game;
    for (let i = 0; i < 400; i++) {
      const roll = rand(10);
      const action: GameAction =
        roll < 4
          ? { type: 'enter', digit: 1 + rand(9) }
          : roll < 5
            ? { type: 'erase' }
            : roll < 6
              ? { type: 'toggleNotesMode' }
              : roll < 7
                ? { type: rand(2) === 0 ? 'undo' : 'redo' }
                : { type: 'select', index: empties[rand(empties.length)] ?? 0 };
      s = run(s, action);
      if (s.status === 'solved') break;
    }
    const final = s;
    while (s.past.length > 0) s = run(s, { type: 'undo' });
    expect(s.cells).toEqual(game.cells);
    for (let i = 0; i < final.past.length; i++) s = run(s, { type: 'redo' });
    expect(s.cells).toEqual(final.cells);
  });

  it('caps the undo history', () => {
    let s = run(game, { type: 'select', index: firstEmpty });
    for (let i = 0; i < MAX_HISTORY + 20; i++) s = run(s, { type: 'enter', digit: 1 + (i % 2) });
    expect(s.past.length).toBe(MAX_HISTORY);
  });
});

describe('restoreGame', () => {
  const played = run(
    createGame(SAMPLE_PUZZLE.puzzle),
    { type: 'select', index: firstEmpty },
    { type: 'toggleNotesMode' },
    { type: 'enter', digit: 3 },
    { type: 'toggleNotesMode' },
    { type: 'enter', digit: 4 },
    { type: 'undo' },
  );
  const stored = (): unknown => JSON.parse(JSON.stringify(played));

  it('round-trips a game through JSON, including history', () => {
    expect(restoreGame(SAMPLE_PUZZLE.puzzle, stored())).toEqual(played);
  });

  it('rejects data that is malformed or belongs to another puzzle', () => {
    expect(restoreGame(SAMPLE_PUZZLE.puzzle, null)).toBeNull();
    expect(restoreGame(SAMPLE_PUZZLE.puzzle, 'x')).toBeNull();
    expect(restoreGame('1'.repeat(81), stored())).toBeNull();
    const bad = stored() as Record<string, unknown>;
    bad.cells = (bad.cells as unknown[]).slice(1);
    expect(restoreGame(SAMPLE_PUZZLE.puzzle, bad)).toBeNull();
    const badNotes = stored() as { cells: { notes: number }[] };
    badNotes.cells[firstEmpty]!.notes = 5000;
    expect(restoreGame(SAMPLE_PUZZLE.puzzle, badNotes)).toBeNull();
    const badHistory = stored() as { past: unknown[] };
    badHistory.past = [[{ index: 99 }]];
    expect(restoreGame(SAMPLE_PUZZLE.puzzle, badHistory)).toBeNull();
  });

  it('rejects tampered givens and solved boards', () => {
    const tampered = stored() as { cells: { value: number }[] };
    tampered.cells[firstGiven]!.value = 9;
    expect(restoreGame(SAMPLE_PUZZLE.puzzle, tampered)).toBeNull();
    const solvedState = {
      ...played,
      cells: solution.map((value, i) => ({ value, given: givens[i] !== 0, notes: 0 })),
    };
    expect(restoreGame(SAMPLE_PUZZLE.puzzle, JSON.parse(JSON.stringify(solvedState)))).toBeNull();
  });
});
