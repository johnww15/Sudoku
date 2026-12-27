import { expect, test } from '../support/test';

test.use({ newPlayer: true });

test('a new player is shown how to play once, and can ask again', async ({ page }) => {
  await page.goto('/');
  const welcome = page.getByRole('dialog');
  await expect(welcome).toBeVisible();
  await welcome.getByRole('button', { name: 'Next' }).click();
  await welcome.getByRole('button', { name: 'Next' }).click();
  await welcome.getByRole('button', { name: 'Start playing' }).click();

  await page.reload();
  await expect(page.getByRole('button', { name: /^Easy/ })).toBeVisible();
  await expect(welcome).toBeHidden();

  await page.goto('/settings');
  await page.getByRole('button', { name: 'How to play' }).click();
  await expect(welcome).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(welcome).toBeHidden();
});
