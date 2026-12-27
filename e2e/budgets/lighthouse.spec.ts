import { chromium, expect, test } from '@playwright/test';
import lighthouse from 'lighthouse';

const DEBUG_PORT = 9333;
const MINIMUM = 90;
const CATEGORIES = ['performance', 'accessibility', 'best-practices'];

test('Lighthouse mobile scores are at least 90', async ({ baseURL }) => {
  test.setTimeout(120_000);
  const browser = await chromium.launch({ args: [`--remote-debugging-port=${DEBUG_PORT}`] });
  try {
    const run = await lighthouse(baseURL, {
      port: DEBUG_PORT,
      onlyCategories: CATEGORIES,
      logLevel: 'error',
    });
    for (const id of CATEGORIES) {
      const category = run!.lhr.categories[id]!;
      const score = Math.round((category.score ?? 0) * 100);
      const failed = category.auditRefs
        .filter((ref) => ref.weight > 0 && (run!.lhr.audits[ref.id]?.score ?? 1) < 0.9)
        .map((ref) => ref.id);
      console.log(`Lighthouse ${id}: ${score}`);
      expect
        .soft(score, `${category.title} scored ${score}. Look at: ${failed.join(', ')}`)
        .toBeGreaterThanOrEqual(MINIMUM);
    }
  } finally {
    await browser.close();
  }
});
