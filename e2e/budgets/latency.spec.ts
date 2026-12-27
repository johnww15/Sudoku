import { expect, test } from '@playwright/test';
import { newGame } from '../support/game';

const LIMIT_MS = 100;

test('selecting a cell shows within 100 ms on a slow processor', async ({ page }) => {
  // A returning player: the introduction would be in the way.
  await page.addInitScript(() => {
    window.localStorage.setItem('sudoku.welcomed', '1');
  });
  await page.goto('/');
  await newGame(page, 'Easy');
  const session = await page.context().newCDPSession(page);
  // About a mid-range phone, from a desktop or CI processor.
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });

  const times = await page.evaluate(async () => {
    const board = document.querySelectorAll<HTMLButtonElement>(
      '[aria-label="Sudoku board"] button',
    );
    const measured: number[] = [];
    for (let index = 0; index < board.length; index += 4) {
      const cell = board[index]!;
      const start = performance.now();
      cell.click();
      // The next frame, and the task after it, by which time it has been drawn.
      await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
      if (cell.dataset.selected !== 'true') throw new Error('The cell was not selected in time.');
      measured.push(performance.now() - start);
    }
    return measured.sort((a, b) => a - b);
  });

  // The slowest one in twenty is left out, as a pause of the machine's own would be.
  const slow = times[Math.floor(times.length * 0.95) - 1]!;
  console.log(`Cell selection: ${slow.toFixed(0)} ms (95th percentile, limit ${LIMIT_MS} ms)`);
  expect(slow, `Selecting a cell took ${slow.toFixed(0)} ms`).toBeLessThan(LIMIT_MS);
});
