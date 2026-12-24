import { describe, expect, it } from 'vitest';
import { createGame } from '../game/game';
import { SAMPLE_PUZZLE } from '../../testing/fixtures/sample-puzzle';
import { createSessionReducer, isMistake } from './session';
import type { GameSession } from './session';
import type { GameAction } from '../game/game';

const { puzzle, solution } = SAMPLE_PUZZLE;
const reduce = createSessionReducer(solution);
const empty = [...puzzle].findIndex((c) => c === '0');
const right = Number(solution[empty]);
const wrong = right === 9 ? 1 : right + 1;

function run(actions: GameAction[]): GameSession {
  return actions.reduce(reduce, { game: createGame(puzzle), mistakes: 0 });
}

const select: GameAction = { type: 'select', index: empty };

describe('mistakes', () => {
  it('counts a digit that differs from the solution', () => {
    expect(run([select, { type: 'enter', digit: wrong }]).mistakes).toBe(1);
  });

  it('does not count the correct digit', () => {
    expect(run([select, { type: 'enter', digit: right }]).mistakes).toBe(0);
  });

  it('does not count notes', () => {
    const session = run([select, { type: 'toggleNotesMode' }, { type: 'enter', digit: wrong }]);
    expect(session.mistakes).toBe(0);
  });

  it('does not count entering the same wrong digit twice', () => {
    const session = run([select, { type: 'enter', digit: wrong }, { type: 'enter', digit: wrong }]);
    expect(session.mistakes).toBe(1);
  });

  it('counts a changed wrong digit again', () => {
    const other = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => d !== right && d !== wrong)[0] ?? 1;
    const session = run([select, { type: 'enter', digit: wrong }, { type: 'enter', digit: other }]);
    expect(session.mistakes).toBe(2);
  });

  it('never decreases on undo, redo or erase', () => {
    const session = run([
      select,
      { type: 'enter', digit: wrong },
      { type: 'undo' },
      { type: 'redo' },
      { type: 'erase' },
    ]);
    expect(session.mistakes).toBe(1);
  });

  it('does not count a digit tapped on a given cell', () => {
    const given = [...puzzle].findIndex((c) => c !== '0');
    const session = run([
      { type: 'select', index: given },
      { type: 'enter', digit: 9 },
    ]);
    expect(session.mistakes).toBe(0);
  });

  it('starts again at zero after a reset', () => {
    const session = run([select, { type: 'enter', digit: wrong }, { type: 'reset' }]);
    expect(session.mistakes).toBe(0);
  });

  it('isMistake ignores non-entry actions', () => {
    expect(isMistake(createGame(puzzle), { type: 'erase' }, solution)).toBe(false);
  });
});
