import { newGame, newUsername, savedGames, signIn, solveBoard } from '../support/game';
import { expect, test } from '../support/test';

test('a guest registers, imports their history and finds it on another device', async ({
  page,
  elsewhere,
}) => {
  await page.goto('/');
  await newGame(page, 'Easy');
  await solveBoard(page);

  const username = newUsername();
  await signIn(page, username, true);
  await page.getByRole('button', { name: 'Upload your guest progress' }).click();
  await expect(page.getByText('Uploaded 1 game.')).toBeVisible();
  expect(await savedGames(page)).toBe(1);

  const other = await (await elsewhere()).newPage();
  await signIn(other, username, false);
  expect(await savedGames(other)).toBe(1);
  await other.goto('/achievements');
  await expect(other.getByRole('listitem').filter({ hasText: 'First win' })).toHaveAttribute(
    'data-state',
    'unlocked',
  );
});

test('a first win unlocks an achievement', async ({ page }) => {
  await page.goto('/');
  await newGame(page, 'Easy');
  await solveBoard(page);

  await expect(page.getByRole('region', { name: 'Achievements unlocked' })).toContainText(
    'First win',
  );
  await page.goto('/achievements');
  await expect(page.getByRole('listitem').filter({ hasText: 'First win' })).toHaveAttribute(
    'data-state',
    'unlocked',
  );
});
