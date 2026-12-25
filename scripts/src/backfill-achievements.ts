import { createAchievementStore } from '@sudoku/backend/achievement-store';
import { backfillAchievements } from '@sudoku/backend/achievements';
import { closeDatabase, getDatabase } from '@sudoku/backend/db';
import { loadLocalEnv } from '@sudoku/backend/env';
import { createGameStore } from '@sudoku/backend/game-store';
import { parseArgs } from 'node:util';
import { describeTarget, requireDatabaseUrl, requireWriteApproval } from './target';

const USAGE = [
  'Usage: npm run achievements:backfill -w @sudoku/scripts -- [options]',
  '',
  'Gives every account the achievements its saved games have earned. Run it after adding to the',
  'catalogue or lowering a threshold. Nothing is ever taken away, so running it again is safe.',
  '',
  '  --confirm-production   Allow writing when the target is the production branch (or unknown)',
].join('\n');

const { values } = parseArgs({
  options: { 'confirm-production': { type: 'boolean', default: false } },
});

loadLocalEnv();
requireDatabaseUrl(USAGE);
requireWriteApproval(values['confirm-production'], USAGE);

try {
  console.log(`Backfilling ${describeTarget()}`);
  const { players, awarded } = await backfillAchievements({
    games: createGameStore(getDatabase),
    achievements: createAchievementStore(getDatabase),
  });
  console.log(`Checked ${players} accounts.`);
  const codes = Object.keys(awarded).sort();
  if (codes.length === 0) console.log('Nothing new to award.');
  for (const code of codes) console.log(`${code}: ${awarded[code]}`);
} finally {
  await closeDatabase();
}
