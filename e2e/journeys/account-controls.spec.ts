import { readFile } from 'node:fs/promises';
import { newUsername, signIn } from '../support/game';
import { expect, test } from '../support/test';

const PASSWORD = 'a long unusual phrase';
const NEW_PASSWORD = 'another unusual phrase';

test('export the data, change the password, then delete the account', async ({ page }) => {
  const username = newUsername();
  await signIn(page, username, true);

  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Export my data' }).click();
  const file = await readFile(await (await download).path(), 'utf8');
  expect(JSON.parse(file)).toMatchObject({ username, games: [] });
  expect(file).not.toContain('argon2');

  await page.getByRole('button', { name: 'Change password' }).click();
  await page.getByLabel('Current password').fill(PASSWORD);
  await page.getByLabel('New password').fill(NEW_PASSWORD);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Password changed' })).toBeVisible();

  await page.getByRole('button', { name: 'Delete account' }).click();
  await page.getByLabel('Password').fill(NEW_PASSWORD);
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await expect(page.getByText('Your account was deleted.')).toBeVisible();

  const login = await page.request.post('/api/auth/login', {
    data: { username, password: NEW_PASSWORD },
  });
  expect(login.status()).toBe(401);
});
