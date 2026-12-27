import { newGame, solveBoard } from '../support/game';
import type { Level } from '../support/game';
import { expect, test } from '../support/test';

for (const level of ['Easy', 'Medium', 'Hard', 'Insane'] satisfies Level[]) {
  test(`a guest solves a puzzle: ${level}`, async ({ page }) => {
    await page.goto('/');
    await newGame(page, level);
    await solveBoard(page);
    await expect(page.getByText(new RegExp(`^${level} #\\d+$`))).toBeVisible();
  });
}
