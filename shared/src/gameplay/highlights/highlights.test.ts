import { describe, expect, it } from 'vitest';
import { CELL_COUNT, boxOf, colOf, rowOf } from '../board/board';
import { SAMPLE_PUZZLE } from '../../testing/fixtures/sample-puzzle';
import { createGame, gameReducer } from '../game/game';
import type { GameAction, GameState } from '../game/game';
import { getHighlights, peersOf, remainingByDigit } from './highlights';

function run(state: GameState, ...actions: GameAction[]): GameState {
  return actions.reduce(gameReducer, state);
}

const fresh = createGame(SAMPLE_PUZZLE.puzzle);

describe('peersOf', () => {
  it('gives every cell exactly 20 distinct peers, never itself', () => {
    for (let i = 0; i < CELL_COUNT; i++) {
      const peers = peersOf(i);
      expect(peers).toHaveLength(20);
      expect(new Set(peers).size).toBe(20);
      expect(peers).not.toContain(i);
    }
  });

  it('only includes cells in the same row, column or box', () => {
    for (const peer of peersOf(40)) {
      expect(rowOf(peer) === 4 || colOf(peer) === 4 || boxOf(peer) === 4).toBe(true);
    }
  });

  it('is symmetric', () => {
    for (const peer of peersOf(13)) {
      expect(peersOf(peer)).toContain(13);
    }
  });
});

describe('getHighlights: same digit and peers', () => {
  it('highlights every other cell with the selected cell digit', () => {
    const selected = run(fresh, { type: 'select', index: 0 });
    const { sameDigit } = getHighlights(selected.cells, selected.selected);
    const expected = [...SAMPLE_PUZZLE.puzzle]
      .map((ch, i) => (ch === '5' && i !== 0 ? i : -1))
      .filter((i) => i >= 0);
    expect([...sameDigit].sort((a, b) => a - b)).toEqual(expected);
    expect(sameDigit.has(0)).toBe(false);
  });

  it('marks the peers of the selected cell', () => {
    const selected = run(fresh, { type: 'select', index: 0 });
    const { peers } = getHighlights(selected.cells, selected.selected);
    expect(new Set(peers)).toEqual(new Set(peersOf(0)));
  });

  it('shows only peers when the selected cell is empty', () => {
    const selected = run(fresh, { type: 'select', index: 2 });
    const { sameDigit, peers } = getHighlights(selected.cells, selected.selected);
    expect(sameDigit.size).toBe(0);
    expect(peers.size).toBe(20);
  });

  it('highlights nothing when no cell is selected', () => {
    const { sameDigit, peers } = getHighlights(fresh.cells, null);
    expect(sameDigit.size).toBe(0);
    expect(peers.size).toBe(0);
  });

  it('uses a digit override instead of the selected cell digit', () => {
    const { sameDigit, peers } = getHighlights(fresh.cells, null, 5);
    const fives = [...SAMPLE_PUZZLE.puzzle].filter((ch) => ch === '5').length;
    expect(sameDigit.size).toBe(fives);
    expect(sameDigit.has(0)).toBe(true);
    expect(peers.size).toBe(0);
  });

  it('keeps the selected cell out of the same-digit set even with an override', () => {
    const { sameDigit } = getHighlights(fresh.cells, 0, 5);
    expect(sameDigit.has(0)).toBe(false);
  });

  it('includes player-entered digits', () => {
    const played = run(
      fresh,
      { type: 'select', index: 2 },
      { type: 'enter', digit: 4 },
      { type: 'select', index: 0 },
    );
    const four = getHighlights(played.cells, 2);
    expect(four.sameDigit.size).toBe([...SAMPLE_PUZZLE.puzzle].filter((ch) => ch === '4').length);
  });
});

describe('getHighlights: conflicts', () => {
  it('reports no conflicts on a fresh puzzle', () => {
    expect(getHighlights(fresh.cells, null).conflicts.size).toBe(0);
  });

  it('flags a player digit that repeats a given in its row, but not the given', () => {
    const played = run(fresh, { type: 'select', index: 2 }, { type: 'enter', digit: 5 });
    const { conflicts } = getHighlights(played.cells, played.selected);
    expect(conflicts.has(2)).toBe(true);
    expect(conflicts.has(0)).toBe(false);
  });

  it('flags both player digits when they duplicate each other', () => {
    const played = run(
      fresh,
      { type: 'select', index: 2 },
      { type: 'enter', digit: 4 },
      { type: 'select', index: 3 },
      { type: 'enter', digit: 4 },
    );
    const { conflicts } = getHighlights(played.cells, null);
    expect([...conflicts].sort((a, b) => a - b)).toEqual([2, 3]);
  });

  it('flags column and box duplicates too', () => {
    const column = run(fresh, { type: 'select', index: 18 }, { type: 'enter', digit: 6 });
    expect(getHighlights(column.cells, null).conflicts.has(18)).toBe(true);
    const box = run(fresh, { type: 'select', index: 10 }, { type: 'enter', digit: 9 });
    expect(getHighlights(box.cells, null).conflicts.has(10)).toBe(true);
  });

  it('clears the conflict once the digit is changed or erased', () => {
    const played = run(fresh, { type: 'select', index: 2 }, { type: 'enter', digit: 5 });
    expect(getHighlights(played.cells, null).conflicts.size).toBe(1);
    expect(getHighlights(run(played, { type: 'erase' }).cells, null).conflicts.size).toBe(0);
    expect(getHighlights(run(played, { type: 'enter', digit: 4 }).cells, null).conflicts.size).toBe(
      0,
    );
  });
});

describe('remainingByDigit', () => {
  it('counts what is left to place for each digit', () => {
    const remaining = remainingByDigit(fresh.cells);
    expect(remaining).toHaveLength(9);
    for (let digit = 1; digit <= 9; digit++) {
      const placed = [...SAMPLE_PUZZLE.puzzle].filter((ch) => ch === String(digit)).length;
      expect(remaining[digit - 1]).toBe(9 - placed);
    }
  });

  it('goes down as digits are placed and up when erased', () => {
    const before = remainingByDigit(fresh.cells)[3] ?? 0;
    const played = run(fresh, { type: 'select', index: 2 }, { type: 'enter', digit: 4 });
    expect(remainingByDigit(played.cells)[3]).toBe(before - 1);
    expect(remainingByDigit(run(played, { type: 'erase' }).cells)[3]).toBe(before);
  });

  it('is zero for every digit once solved and never negative', () => {
    const solved = [...SAMPLE_PUZZLE.solution].map((ch) => ({
      value: Number(ch),
      given: true,
      notes: 0,
      hint: false,
    }));
    expect(remainingByDigit(solved)).toEqual(new Array<number>(9).fill(0));
    const tooMany = new Array(20).fill({
      value: 7,
      given: false,
      notes: 0,
      hint: false,
    }) as typeof solved;
    expect(remainingByDigit(tooMany)[6]).toBe(0);
  });
});
