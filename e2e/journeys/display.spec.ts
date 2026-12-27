import type { Page } from '@playwright/test';
import { boardReady, cells, newGame } from '../support/game';
import { expect, test } from '../support/test';

/** The browser's own text size setting, at twice the usual. */
async function doubleTextSize(page: Page) {
  const session = await page.context().newCDPSession(page);
  await session.send('Page.enable');
  await session.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } });
}

const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('text at twice the size scrolls down, never sideways', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await doubleTextSize(page);

  for (const path of ['/', '/settings', '/appearance', '/stats', '/achievements', '/account']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect.soft(await sideways(page), path).toBe(0);
  }

  await page.goto('/');
  await newGame(page, 'Easy');
  expect(await sideways(page)).toBe(0);
  // The board keeps the width of the screen rather than shrinking to make room for the text.
  const board = await page.getByRole('group', { name: 'Sudoku board' }).boundingBox();
  expect(board?.width).toBeGreaterThan(320);
});

test('a device asking for more contrast and less motion gets both', async ({ page }) => {
  await page.emulateMedia({ contrast: 'more', reducedMotion: 'reduce' });
  await page.goto('/');
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-theme', 'high-contrast');
  await expect(root).toHaveAttribute('data-motion', 'reduce');

  await newGame(page, 'Easy');
  await boardReady(page);
  await page.getByRole('button', { name: /^Hint/ }).click();
  // The hinted cell normally lands with an animation.
  await expect(cells(page).and(page.locator('[aria-label$=", hint"]'))).toHaveCSS(
    'animation-name',
    'none',
  );
});
