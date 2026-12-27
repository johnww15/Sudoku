import { randomUUID } from 'node:crypto';
import { parsePuzzle, solve } from '@sudoku/shared';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

export type Level = 'Easy' | 'Medium' | 'Hard' | 'Insane';

export const cells = (page: Page) =>
  page.getByRole('group', { name: 'Sudoku board' }).getByRole('button');

/** The board as 81 digits, 0 for an empty cell, read from what a screen reader is told. */
export async function readBoard(page: Page): Promise<string> {
  const labels = await cells(page).evaluateAll((all) =>
    all.map((cell) => cell.getAttribute('aria-label') ?? ''),
  );
  return labels.map((label) => /column \d, (\d)/.exec(label)?.[1] ?? '0').join('');
}

/** Waits until the puzzle has arrived in place of the empty board. */
export async function boardReady(page: Page): Promise<void> {
  await expect(cells(page)).toHaveCount(81);
  await expect(page.locator('main[aria-busy]')).toHaveCount(0);
}

export async function newGame(page: Page, level: Level): Promise<void> {
  await page.getByRole('button', { name: new RegExp(`^${level}`) }).click();
  await boardReady(page);
}

/** The empty cells and the digit each needs. */
export async function answers(page: Page): Promise<{ index: number; digit: string }[]> {
  const board = await readBoard(page);
  const solution = solve(parsePuzzle(board));
  if (!solution) throw new Error(`The board cannot be solved: ${board}`);
  return [...board].flatMap((value, index) =>
    value === '0' ? [{ index, digit: String(solution[index]) }] : [],
  );
}

export async function enter(page: Page, index: number, digit: string): Promise<void> {
  await cells(page).nth(index).click();
  await page.keyboard.press(digit);
}

/** Solves the board on screen, taking two minutes about it. */
export async function solveBoard(page: Page): Promise<void> {
  const [first, ...rest] = await answers(page);
  if (!first) throw new Error('There is nothing left to solve.');
  await enter(page, first.index, first.digit);
  await page.clock.fastForward('02:00');
  for (const { index, digit } of rest) await enter(page, index, digit);
  await expect(page.getByRole('heading', { name: 'Solved!' })).toBeVisible();
}

export const PASSWORD = 'a long unusual phrase';
export const newUsername = () => `e2e_${randomUUID().replaceAll('-', '').slice(0, 12)}`;

export async function signIn(page: Page, username: string, create: boolean): Promise<void> {
  await page.goto('/account');
  if (create) {
    await page.getByRole('group', { name: 'What to do' }).getByText('Create account').click();
  }
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.locator('form button[type=submit]').click();
  await expect(page.getByText('Signed in as')).toBeVisible();
}

/** How many games the signed-in account holds on the server. */
export async function savedGames(page: Page): Promise<number> {
  const response = await page.request.get('/api/stats?timeZone=UTC');
  return ((await response.json()) as { games: unknown[] }).games.length;
}

/**
 * The game in progress as written to the device. The app writes a moment after a change, so a test
 * waits for this before reloading, as a player's own pace would.
 */
export async function storedGame(
  page: Page,
): Promise<{ elapsedMs: number; hintsUsed: number } | null> {
  return page.evaluate(
    () =>
      new Promise<{ elapsedMs: number; hintsUsed: number } | null>((done, fail) => {
        const open = indexedDB.open('keyval-store');
        open.onerror = () => fail(new Error('The device store could not be opened.'));
        open.onsuccess = () => {
          const read = open.result
            .transaction('keyval', 'readonly')
            .objectStore('keyval')
            .get('in-progress-game');
          read.onsuccess = () => {
            const game = read.result as
              { elapsedMs: number; state: { hintsUsed: number } } | undefined;
            open.result.close();
            done(game ? { elapsedMs: game.elapsedMs, hintsUsed: game.state.hintsUsed } : null);
          };
        };
      }),
  );
}
