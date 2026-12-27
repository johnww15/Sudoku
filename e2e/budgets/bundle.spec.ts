import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';

const DIST = resolve(import.meta.dirname, '../../frontend/dist');
const LIMIT_KB = 150;

/** What the first screen has to download before it can run. */
function shellScripts(): string[] {
  const html = readFileSync(join(DIST, 'index.html'), 'utf8');
  return [
    ...html.matchAll(/(?:<script[^>]+src|rel="modulepreload"[^>]+href)="\/([^"]+\.js)"/g),
  ].map((match) => match[1]!);
}

test('the shell script is within its budget', () => {
  const scripts = shellScripts();
  expect(scripts.length).toBeGreaterThan(0);
  const bytes = scripts.reduce(
    (total, file) => total + gzipSync(readFileSync(join(DIST, file))).length,
    0,
  );
  const size = bytes / 1024;
  console.log(`Shell script: ${size.toFixed(1)} KB gzipped (limit ${LIMIT_KB} KB)`);
  expect(
    size,
    `The shell script is ${size.toFixed(1)} KB gzipped, over the ${LIMIT_KB} KB budget. ` +
      'Load the new code with the screen that needs it (lazy) or choose a smaller library.',
  ).toBeLessThanOrEqual(LIMIT_KB);
});

test('statistics, achievements and settings are loaded only when opened', () => {
  const shell = shellScripts().join();
  const chunks = readdirSync(join(DIST, 'assets'));
  for (const screen of ['Stats', 'AchievementsPage', 'SettingsPage']) {
    const chunk = chunks.find((file) => file.startsWith(`${screen}-`) && file.endsWith('.js'));
    expect(
      chunk,
      `${screen} is no longer split into its own file: import it with lazy().`,
    ).toBeDefined();
    expect(shell).not.toContain(chunk);
  }
});
