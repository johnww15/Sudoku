import { describe, expect, it } from 'vitest';
import { createGame, gameReducer, HINT_LIMIT } from '../game/game';
import { restoreGame } from '../restore/restore';
import type { GameState } from '../game/game';
import { SAMPLE_PUZZLE } from '../../testing/fixtures/sample-puzzle';
import { hintTarget } from './hints';
import { createSessionReducer } from '../session/session';
import type { GameSession, SessionAction } from '../session/session';
import { isSolved } from '../rules/rules';

const { puzzle, solution } = SAMPLE_PUZZLE;
const reduce = createSessionReducer(solution);
const emptyCells = [...puzzle].flatMap((c, i) => (c === '0' ? [i] : []));
const first = emptyCells[0] ?? 0;
const second = emptyCells[1] ?? 1;
const digitAt = (i: number) => Number(solution[i]);
const wrongAt = (i: number) => (digitAt(i) === 9 ? 1 : digitAt(i) + 1);

function run(actions: SessionAction[], from?: GameState): GameSession {
  return actions.reduce(reduce, { game: from ?? createGame(puzzle), mistakes: 0 });
}
const select = (index: number | null): SessionAction => ({ type: 'select', index });
const hint: SessionAction = { type: 'hint', pick: 0 };

describe('hints', () => {
  it('reveals the correct digit in the selected empty cell and marks it', () => {
    const { game } = run([select(first), hint]);
    expect(game.cells[first]).toEqual({
      value: digitAt(first),
      given: false,
      notes: 0,
      hint: true,
    });
    expect(game.hintsUsed).toBe(1);
  });

  it('replaces a wrong entry without counting a mistake', () => {
    const session = run([select(first), { type: 'enter', digit: wrongAt(first) }, hint]);
    expect(session.game.cells[first]?.value).toBe(digitAt(first));
    expect(session.mistakes).toBe(1); // only the wrong entry, not the hint
  });

  it('allows exactly three hints', () => {
    const actions: SessionAction[] = [];
    for (const i of emptyCells.slice(0, 5)) actions.push(select(i), hint);
    const { game } = run(actions);
    expect(game.hintsUsed).toBe(HINT_LIMIT);
    expect(game.cells.filter((c) => c.hint)).toHaveLength(HINT_LIMIT);
  });

  it('rejects a hint on a given, a hint cell or an already correct cell without using one', () => {
    const given = [...puzzle].findIndex((c) => c !== '0');
    expect(run([select(given), hint]).game.hintsUsed).toBe(0);

    const correct = run([select(first), { type: 'enter', digit: digitAt(first) }, hint]);
    expect(correct.game.hintsUsed).toBe(0);
    expect(correct.game.cells[first]?.hint).toBe(false);

    const twice = run([select(first), hint, hint]);
    expect(twice.game.hintsUsed).toBe(1);
  });

  it('cannot be erased, overwritten, noted on or undone', () => {
    const base = run([select(first), hint]).game;
    const after = run(
      [
        { type: 'erase' },
        { type: 'enter', digit: wrongAt(first) },
        { type: 'toggleNotesMode' },
        { type: 'enter', digit: 1 },
        { type: 'toggleNotesMode' },
        { type: 'undo' },
        { type: 'redo' },
      ],
      base,
    );
    expect(after.game.cells[first]).toEqual(base.cells[first]);
    expect(after.mistakes).toBe(0);
  });

  it('survives undoing an earlier entry in the same cell', () => {
    const { game } = run([
      select(first),
      { type: 'enter', digit: wrongAt(first) },
      hint,
      { type: 'undo' },
    ]);
    expect(game.cells[first]).toMatchObject({ value: digitAt(first), hint: true });
  });

  it('clears the revealed digit from the notes of its peers', () => {
    const peer = emptyCells.find(
      (i) => i !== first && (Math.floor(i / 9) === Math.floor(first / 9) || i % 9 === first % 9),
    );
    expect(peer).toBeDefined();
    const noteDigit = digitAt(first);
    const { game } = run([
      select(peer ?? 0),
      { type: 'toggleNotesMode' },
      { type: 'enter', digit: noteDigit },
      { type: 'toggleNotesMode' },
      select(first),
      hint,
    ]);
    expect((game.cells[peer ?? 0]?.notes ?? 0) & (1 << (noteDigit - 1))).toBe(0);
  });

  it('is not part of the undo history', () => {
    const { game } = run([select(first), hint]);
    expect(game.past).toHaveLength(0);
  });

  it('can finish the puzzle', () => {
    const almost = emptyCells.slice(1).reduce<SessionAction[]>((acc, i) => {
      acc.push(select(i), { type: 'enter', digit: digitAt(i) });
      return acc;
    }, []);
    const { game } = run([...almost, select(first), hint]);
    expect(game.status).toBe('solved');
    expect(isSolved(game.cells.map((c) => c.value))).toBe(true);
  });
});

describe('hintTarget', () => {
  it('uses the selected cell when it can take a hint', () => {
    const state = gameReducer(createGame(puzzle), { type: 'select', index: second });
    expect(hintTarget(state, solution, 0)).toBe(second);
  });

  it('picks a cell a technique can place when nothing is selected', () => {
    const target = hintTarget(createGame(puzzle), solution, 0);
    expect(target).not.toBeNull();
    expect(emptyCells).toContain(target);
  });

  it('is pure: the same board and pick give the same cell', () => {
    const state = createGame(puzzle);
    expect(hintTarget(state, solution, 0.4)).toBe(hintTarget(state, solution, 0.4));
  });

  it('falls back to a cell that is still wrong when no technique applies', () => {
    // A bare solution grid with only two cells open: pick chooses between them.
    const grid = [...solution].map((c, i) => (i === first || i === second ? '0' : c)).join('');
    const state = createGame(grid);
    expect([first, second]).toContain(hintTarget(state, solution, 0.9));
  });

  it('gives nothing once the hints are used up or the game is over', () => {
    const used = { ...createGame(puzzle), hintsUsed: HINT_LIMIT };
    expect(hintTarget(used, solution, 0)).toBeNull();
    const done = { ...createGame(puzzle), status: 'solved' as const };
    expect(hintTarget(done, solution, 0)).toBeNull();
  });

  it('does not build on a wrong entry', () => {
    const state = run([select(first), { type: 'enter', digit: wrongAt(first) }, select(null)]).game;
    const target = hintTarget(state, solution, 0);
    expect(target).not.toBeNull();
    expect(state.cells[target ?? 0]?.given).toBe(false);
  });
});

describe('restoreGame with hints', () => {
  it('round-trips hint cells and the hint count', () => {
    const { game } = run([select(first), hint]);
    const restored = restoreGame(puzzle, JSON.parse(JSON.stringify(game)));
    expect(restored).toEqual(game);
  });

  it('upgrades a game saved before hints existed', () => {
    const old = JSON.parse(JSON.stringify(createGame(puzzle))) as Record<string, unknown>;
    delete old.hintsUsed;
    for (const cell of old.cells as Record<string, unknown>[]) delete cell.hint;
    expect(restoreGame(puzzle, old)).toEqual(createGame(puzzle));
  });

  it('rejects impossible hint data', () => {
    const base = JSON.parse(JSON.stringify(createGame(puzzle))) as {
      hintsUsed: number;
      cells: { hint?: unknown; value: number }[];
    };
    expect(restoreGame(puzzle, { ...base, hintsUsed: HINT_LIMIT + 1 })).toBeNull();
    expect(restoreGame(puzzle, { ...base, hintsUsed: -1 })).toBeNull();
    const badCell = JSON.parse(JSON.stringify(base)) as typeof base;
    const given = badCell.cells.findIndex((c) => c.value !== 0);
    (badCell.cells[given] as { hint?: unknown }).hint = true; // a given cannot be a hint
    expect(restoreGame(puzzle, badCell)).toBeNull();
    const notBool = JSON.parse(JSON.stringify(base)) as typeof base;
    (notBool.cells[first] as { hint?: unknown }).hint = 'yes';
    expect(restoreGame(puzzle, notBool)).toBeNull();
  });
});
