import { expect, test } from '../support/test';

test('theme, palette and font persist', async ({ page }) => {
  await page.goto('/appearance');
  await page.getByLabel('Theme').selectOption('dark');
  await page.getByLabel('Colours').selectOption('ocean');
  await page.getByLabel('Font').selectOption('lora');

  await page.reload();

  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(root).toHaveAttribute('data-palette', 'ocean');
  await expect(root).toHaveAttribute('data-font', 'lora');
  await expect(page.getByLabel('Font')).toHaveValue('lora');
});
