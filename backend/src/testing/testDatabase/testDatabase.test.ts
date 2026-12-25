import { describe, expect, it } from 'vitest';
import { testDatabaseUrl } from './testDatabase';

describe('testDatabaseUrl', () => {
  it('accepts a local database whose name ends in _test', () => {
    const url = 'postgres://postgres:postgres@localhost:5432/sudoku_test';
    expect(testDatabaseUrl(url)).toBe(url);
  });

  it.each([
    ['nothing', undefined],
    ['a remote host', 'postgres://u:p@db.example.com/sudoku_test'],
    ['a local database without the suffix', 'postgres://u:p@localhost/sudoku'],
    ['a host override', 'postgres://u:p@localhost/sudoku_test?host=db.example.com'],
  ])('refuses %s', (_name, url) => {
    expect(() => testDatabaseUrl(url)).toThrow(/TEST_DATABASE_URL/);
  });
});
