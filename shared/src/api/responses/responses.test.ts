import { describe, expect, it } from 'vitest';
import { errorResponseSchema, puzzlesResponseSchema } from './responses';

const puzzle = {
  id: 'p1',
  difficulty: 'easy',
  number: 1,
  givens: '0'.repeat(81),
  solution: '1'.repeat(81),
};

describe('puzzlesResponseSchema', () => {
  it('accepts a well-formed response', () => {
    expect(puzzlesResponseSchema.parse({ puzzles: [puzzle] })).toEqual({ puzzles: [puzzle] });
  });

  it('ignores fields it does not know, so the API can add them', () => {
    const body = { puzzles: [{ ...puzzle, rating: 5 }], next: 'x' };
    expect(puzzlesResponseSchema.parse(body)).toEqual({ puzzles: [puzzle] });
  });

  it.each([
    ['a short grid', { givens: '0'.repeat(80) }],
    ['a solution with an empty cell', { solution: '0'.repeat(81) }],
    ['a grid with other characters', { givens: '.'.repeat(81) }],
    ['an unknown difficulty', { difficulty: 'extreme' }],
    ['a missing number', { number: undefined }],
  ])('rejects %s', (_name, change) => {
    const body = { puzzles: [{ ...puzzle, ...change }] };
    expect(puzzlesResponseSchema.safeParse(body).success).toBe(false);
  });
});

describe('errorResponseSchema', () => {
  it('accepts a code it has never heard of', () => {
    const body = { error: { code: 'something_new', message: 'x' } };
    expect(errorResponseSchema.parse(body)).toEqual(body);
  });
});
