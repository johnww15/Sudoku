import AxeBuilder from '@axe-core/playwright';
import { PALETTE_IDS, THEME_IDS } from '@sudoku/shared';
import type { Page } from '@playwright/test';
import {
  answers,
  boardReady,
  enter,
  newGame,
  newUsername,
  signIn,
  solveBoard,
} from '../support/game';
import { expect, test } from '../support/test';

/** Nothing serious or critical on the screen as it stands. */
async function check(page: Page, screen: string) {
  // Colours are judged as they settle, not part-way through a fade.
  await page.clock.runFor('00:01');
  const { violations } = await new AxeBuilder({ page }).analyze();
  const found = violations
    .filter(({ impact }) => impact === 'serious' || impact === 'critical')
    .flatMap(({ id, nodes }) =>
      nodes.map(
        (node) => `${screen}: ${id} ${node.target.join(' ')} ${node.any[0]?.message ?? ''}`,
      ),
    );
  expect.soft(found).toEqual([]);
}

async function choose(page: Page, label: 'Theme' | 'Colours', value: string) {
  await page.goto('/appearance');
  await page.getByLabel(label).selectOption(value);
}

for (const theme of THEME_IDS) {
  test(`every screen passes axe: ${theme}`, async ({ page }) => {
    await choose(page, 'Theme', theme);
    await check(page, 'appearance');

    for (const path of ['/settings', '/stats', '/achievements', '/account', '/about']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await check(page, path);
    }

    await page.goto('/');
    await check(page, 'home');
    await page.getByRole('button', { name: /go to puzzle/i }).click();
    await check(page, 'go to puzzle');

    await page.goto('/');
    await newGame(page, 'Easy');
    const [first] = await answers(page);
    const wrong = String((Number(first!.digit) % 9) + 1);
    await enter(page, first!.index, wrong);
    await check(page, 'game');
    await page.getByRole('switch', { name: 'Notes' }).click();
    await check(page, 'game, notes mode');
    await page.getByRole('button', { name: 'Settings' }).click();
    await check(page, 'game, settings open');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Pause' }).click();
    await check(page, 'game, paused');
    await page.getByRole('button', { name: /Tap to resume/ }).click();
    await page.getByRole('switch', { name: 'Notes' }).click();
    await page.getByRole('button', { name: 'Undo' }).click();
    await page.keyboard.press('Escape');
    await solveBoard(page);
    await check(page, 'solved');

    await page.goto('/stats');
    await check(page, 'stats after a game');
  });
}

test('the board passes axe in every palette and theme', async ({ page }) => {
  // Palettes beyond the first are earned, so they are set directly rather than picked.
  await page.goto('/');
  await newGame(page, 'Easy');
  const [first] = await answers(page);
  await enter(page, first!.index, String((Number(first!.digit) % 9) + 1));
  for (const theme of THEME_IDS) {
    for (const palette of PALETTE_IDS) {
      await page.locator('html').evaluate(
        (root, choice) => {
          root.dataset.theme = choice.theme;
          root.dataset.palette = choice.palette;
        },
        { theme, palette },
      );
      await check(page, `${theme}/${palette}`);
    }
  }
});

test('a signed-in player’s screens pass axe', async ({ page }) => {
  await signIn(page, newUsername(), true);
  await check(page, 'account, signed in');
  await page.getByRole('button', { name: 'Delete account' }).click();
  await check(page, 'delete account');
  await page.goto('/');
  await check(page, 'home, signed in');
});

test('the screens that only trouble reaches pass axe', async ({ page }) => {
  const openNumber = async (number: string) => {
    await page.getByRole('button', { name: /go to puzzle/i }).click();
    await page.getByLabel('Puzzle number').fill(number);
    await page.getByRole('button', { name: 'Go', exact: true }).click();
  };

  await page.goto('/');
  await openNumber('99999');
  await expect(page.getByRole('button', { name: /home|back/i }).first()).toBeVisible();
  await check(page, 'no such puzzle');

  await page.goto('/settings');
  await page.getByLabel(/^Three strikes/).check();
  await page.goto('/');
  await newGame(page, 'Easy');
  const [first, second, third] = await answers(page);
  const wrong = ({ index, digit }: { index: number; digit: string }) =>
    enter(page, index, String((Number(digit) % 9) + 1));
  await wrong(first!);

  await page.getByRole('button', { name: 'Home' }).click();
  await openNumber('2');
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await check(page, 'game already in progress');

  await page.goto('/');
  await page.getByRole('button', { name: /^Resume/ }).click();
  await boardReady(page);
  await wrong(second!);
  await wrong(third!);
  await expect(page.getByRole('alert')).toBeVisible();
  await check(page, 'three strikes');
});

test.describe('a new player', () => {
  test.use({ newPlayer: true });
  test('the introduction passes axe', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('dialog')).toBeVisible();
    await check(page, 'introduction');
  });
});
