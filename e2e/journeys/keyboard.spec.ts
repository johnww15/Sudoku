import type { Locator, Page } from '@playwright/test';
import { answers, boardReady, cells } from '../support/game';
import { expect, test } from '../support/test';

async function tabTo(page: Page, target: Locator) {
  for (let presses = 0; presses < 40; presses += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('Tab never reached it.');
}

test('a whole game with the keyboard alone', async ({ page }) => {
  await page.goto('/');
  await tabTo(page, page.getByRole('button', { name: /^Easy/ }));
  await page.keyboard.press('Enter');
  await boardReady(page);
  const empty = await answers(page);

  await tabTo(page, cells(page).first());
  await page.keyboard.press('Enter');

  let at = 0;
  for (const [turn, { index, digit }] of empty.entries()) {
    const move = async (from: number, to: number, back: string, on: string) => {
      for (let step = from; step !== to; step += Math.sign(to - from)) {
        await page.keyboard.press(to > from ? on : back);
      }
    };
    await move(Math.floor(at / 9), Math.floor(index / 9), 'ArrowUp', 'ArrowDown');
    await move(at % 9, index % 9, 'ArrowLeft', 'ArrowRight');
    at = index;
    // Focus goes with the selection, so what is read out is the cell being filled.
    await expect(cells(page).nth(index)).toBeFocused();
    if (turn === 1) await page.clock.fastForward('02:00');
    await page.keyboard.press(digit);
  }

  await expect(page.getByRole('heading', { name: 'Solved!' })).toBeVisible();
});
