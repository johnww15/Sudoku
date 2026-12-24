import { describe, expect, it } from 'vitest';
import { parsePuzzle } from '../board/board';
import { SAMPLE_PUZZLE } from '../../testing/fixtures/sample-puzzle';
import { createGame, gameReducer } from '../game/game';
import type { GameAction, GameState } from '../game/game';
import { restoreGame } from './restore';

const puzzle = SAMPLE_PUZZLE.puzzle;
const givens = parsePuzzle(puzzle);
const solution = parsePuzzle(SAMPLE_PUZZLE.solution);
const firstGiven = givens.findIndex((v) => v !== 0);
const firstEmpty = givens.findIndex((v) => v === 0);

function run(state: GameState, ...actions: GameAction[]): GameState {
  return actions.reduce(gameReducer, state);
}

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
