/**
 * Checks a live deployment against the code in this checkout.
 * Usage: npm run check:deploy -w @sudoku/scripts -- https://example.com
 */
import { setTimeout as sleep } from 'node:timers/promises';
import journal from '../../backend/drizzle/meta/_journal.json' with { type: 'json' };
import { checkDeploy } from './checkDeploy/checkDeploy';

const ATTEMPTS = 5;
const RETRY_AFTER_MS = 15_000;

const url = process.argv[2];
if (!url) {
  console.error('Give the address of the site to check.');
  process.exit(1);
}

let problems: string[] = [];
for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
  problems = await checkDeploy({ url, expectedSchemaVersion: journal.entries.length });
  if (problems.length === 0) break;
  console.log(`Attempt ${attempt} of ${ATTEMPTS}: ${problems.join(' ')}`);
  if (attempt < ATTEMPTS) await sleep(RETRY_AFTER_MS);
}

if (problems.length > 0) process.exit(1);
console.log(`${url} is healthy and its database is up to date.`);
