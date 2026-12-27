import { answers, boardReady, cells, enter, newGame, readBoard, storedGame } from '../support/game';
import { expect, test } from '../support/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await newGame(page, 'Easy');
});

test('selecting a number highlights the others like it', async ({ page }) => {
  const board = await readBoard(page);
  const digit = [...'123456789'].find((d) => board.split(d).length > 2)!;
  const places = [...board].flatMap((value, index) => (value === digit ? [index] : []));
  const [chosen, ...others] = places;

  await cells(page).nth(chosen!).click();

  await expect(cells(page).and(page.locator('[data-same=true]'))).toHaveCount(others.length);
  for (const index of others) {
    await expect(cells(page).nth(index)).toHaveAttribute('data-same', 'true');
  }
});

test('three hints, and the count survives a reload', async ({ page }) => {
  const hint = page.getByRole('button', { name: /^Hint/ });
  for (const left of [2, 1, 0]) {
    await hint.click();
    await expect(hint).toHaveAccessibleName(`Hint, ${left} remaining`);
    // The hinted cell is left selected, and a hint is not spent on it twice.
    await page.keyboard.press('Escape');
  }
  await expect(hint).toBeDisabled();
  const board = await readBoard(page);
  await expect.poll(async () => (await storedGame(page))?.hintsUsed).toBe(3);

  await page.reload();
  await boardReady(page);

  await expect(hint).toHaveAccessibleName('Hint, 0 remaining');
  await expect(hint).toBeDisabled();
  expect(await readBoard(page)).toBe(board);
});

test('pausing stops the clock, and the game resumes after a reload', async ({ page }) => {
  const [first] = await answers(page);
  await enter(page, first!.index, first!.digit);
  const board = await readBoard(page);
  // Run through, not jumped over, so the clock is written every few seconds as in real play.
  await page.clock.runFor('01:05');
  const time = page.getByLabel(/^Time /);
  await expect(time).toHaveText(/1:0\d/);

  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('button', { name: /Tap to resume/ })).toBeVisible();
  const paused = await time.innerText();
  await page.clock.fastForward('10:00');
  await expect(time).toHaveText(paused);
  await expect.poll(async () => (await storedGame(page))?.elapsedMs).toBeGreaterThanOrEqual(60_000);

  await page.reload();
  await boardReady(page);

  expect(await readBoard(page)).toBe(board);
  await expect(time).toHaveText(/1:0\d/);
});

test('notes, undo and redo', async ({ page }) => {
  const [first] = await answers(page);
  const cell = cells(page).nth(first!.index);

  await page.getByRole('switch', { name: 'Notes' }).click();
  await cell.click();
  await page.keyboard.press('1');
  await page.keyboard.press('2');
  await expect(cell).toHaveAccessibleName(/empty, notes 1 2$/);

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(cell).toHaveAccessibleName(/notes 1$/);
  await page.getByRole('button', { name: 'Redo' }).click();
  await expect(cell).toHaveAccessibleName(/notes 1 2$/);
});
