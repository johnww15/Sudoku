import { newGame, newUsername, savedGames, signIn, solveBoard } from '../support/game';
import { expect, test } from '../support/test';

test.use({ serviceWorkers: 'allow' });

test('a game played offline reaches the account once the connection returns', async ({
  page,
  context,
}) => {
  await signIn(page, newUsername(), true);
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.reload();
  // The puzzles kept for later are fetched once the app is up.
  await page.waitForLoadState('networkidle');

  await context.setOffline(true);
  await page.reload();
  await newGame(page, 'Hard');
  await solveBoard(page);
  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: '1 to sync' })).toBeVisible();

  await context.setOffline(false);
  await expect(page.getByRole('status').filter({ hasText: 'Synced' })).toBeVisible();
  expect(await savedGames(page)).toBe(1);
});
