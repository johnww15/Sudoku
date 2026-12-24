import { closeDatabase, getDatabase, getDatabasePool } from '@sudoku/backend/db';
import { loadLocalEnv } from '@sudoku/backend/env';
import { puzzles } from '@sudoku/backend/schema';
import { DIFFICULTY_ORDER, gradePuzzle } from '@sudoku/shared';
import type { Difficulty } from '@sudoku/shared';
import { parseArgs } from 'node:util';

const USAGE = [
  'Usage: npm run puzzles:regrade -- [options]',
  '',
  'Grades every stored puzzle again with the current rules and moves it to its new difficulty.',
  'Puzzle ids never change. Within each new difficulty the puzzles are renumbered 1..n, keeping',
  'their old order (lower old difficulty first, then old number), so numbers stay unique.',
  '',
  '  --dry-run              Report the moves and write nothing',
  '  --confirm-production   Allow writing when the target is the production branch (or unknown)',
].join('\n');

const { values } = parseArgs({
  options: {
    'dry-run': { type: 'boolean', default: false },
    'confirm-production': { type: 'boolean', default: false },
  },
});
const dryRun = values['dry-run'];

loadLocalEnv();

if (!process.env.DATABASE_URL) {
  console.error(`DATABASE_URL is not set. Run \`neon env pull\` or set it.\n\n${USAGE}`);
  process.exit(2);
}
const branch = process.env.NEON_BRANCH;
if (!dryRun && (branch === undefined || branch === 'production') && !values['confirm-production']) {
  console.error(
    'Refusing to write to the production branch (or one that could not be identified).\n' +
      'Rehearse on a Neon branch first, or pass --confirm-production if you really mean to write here.',
  );
  process.exit(2);
}

const rank = (level: Difficulty): number => DIFFICULTY_ORDER.indexOf(level);
const db = getDatabase();

try {
  const stored = await db
    .select({
      id: puzzles.id,
      difficulty: puzzles.difficulty,
      number: puzzles.number,
      givens: puzzles.givens,
      techniqueScore: puzzles.techniqueScore,
      hardestTechnique: puzzles.hardestTechnique,
    })
    .from(puzzles);

  const graded = stored.map((row) => {
    const grade = gradePuzzle(row.givens);
    if (grade.difficulty === null || grade.hardestTechnique === null) {
      throw new Error(`Puzzle ${row.id} (${row.difficulty} #${row.number}) no longer grades.`);
    }
    return { row, grade, next: grade.difficulty };
  });

  graded.sort(
    (a, b) => rank(a.row.difficulty) - rank(b.row.difficulty) || a.row.number - b.row.number,
  );
  const nextNumber: Record<Difficulty, number> = { easy: 1, medium: 1, hard: 1, insane: 1 };
  const plan = graded.map(({ row, grade, next }) => ({
    id: row.id,
    from: row.difficulty,
    to: next,
    oldNumber: row.number,
    newNumber: nextNumber[next]++,
    score: grade.score,
    hardest: grade.hardestTechnique as string,
  }));

  console.log(`${dryRun ? 'Dry run: ' : ''}${plan.length} stored puzzles\n`);
  console.log('from \\ to   ' + DIFFICULTY_ORDER.map((level) => level.padStart(8)).join(''));
  for (const from of DIFFICULTY_ORDER) {
    const cells = DIFFICULTY_ORDER.map((to) =>
      String(plan.filter((p) => p.from === from && p.to === to).length).padStart(8),
    );
    console.log(`${from.padEnd(11)} ${cells.join('')}`);
  }
  console.log(
    '\nNew pool sizes: ' +
      DIFFICULTY_ORDER.map((level) => `${level} ${nextNumber[level] - 1}`).join(', '),
  );

  if (dryRun) {
    console.log('\nDry run: nothing written.');
  } else {
    const client = await getDatabasePool().connect();
    try {
      await client.query('begin');
      // Park every number out of the way first so the (difficulty, number) pairs never collide
      // while rows move between difficulties.
      await client.query('update puzzles set number = number + 1000000');
      await client.query(
        `update puzzles p
            set difficulty = v.difficulty::difficulty,
                number = v.number,
                technique_score = v.score,
                hardest_technique = v.technique
           from unnest($1::uuid[], $2::text[], $3::int[], $4::int[], $5::text[])
                as v(id, difficulty, number, score, technique)
          where p.id = v.id`,
        [
          plan.map((p) => p.id),
          plan.map((p) => p.to),
          plan.map((p) => p.newNumber),
          plan.map((p) => p.score),
          plan.map((p) => p.hardest),
        ],
      );
      await client.query('commit');
      console.log('\nDone: all puzzles re-graded and renumbered in one transaction.');
    } catch (error) {
      await client.query('rollback');
      throw error;
    } finally {
      client.release();
    }
  }
} finally {
  await closeDatabase();
}
