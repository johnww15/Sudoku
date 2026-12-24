import { closeDatabase, getDatabase } from '@sudoku/backend/db';
import { loadLocalEnv } from '@sudoku/backend/env';
import { puzzles } from '@sudoku/backend/schema';
import {
  DIFFICULTY_ORDER,
  GENERATOR_VERSION,
  canonicalForm,
  createRandom,
  formatPuzzle,
  generateCandidate,
  gradePuzzle,
} from '@sudoku/shared';
import type { Difficulty } from '@sudoku/shared';
import { sql } from 'drizzle-orm';
import { appendFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { POOL_MINIMUM, POOL_TARGETS } from './pool-config';

/**
 * How many givens to aim for per difficulty. Easy and Medium are both singles-only: the grader tells
 * them apart by score, which is about one point per empty cell, so Easy needs plenty of givens
 * (about 42 and up) and Medium fewer. Hard and Insane need advanced techniques, which only turn up in
 * sparse puzzles (measured: about 16% of 22-26 given candidates grade Hard, about 5% of 22-28 given
 * candidates grade Insane).
 */
const GIVENS_RANGE: Record<Difficulty, [number, number]> = {
  easy: [42, 48],
  medium: [30, 40],
  hard: [22, 26],
  insane: [22, 28],
};

const BATCH_SIZE = 50;

const USAGE = [
  'Usage: npm run puzzles:generate -- --difficulty <easy|medium|hard|insane|all> [options]',
  '',
  '  --count <n>            Insert n new puzzles per difficulty (default 100)',
  '  --top-up-to <n>        Instead, insert enough to reach n stored puzzles per difficulty',
  '  --use-targets          Top each difficulty up to its target in pool-config.ts; exit 1 if any pool ends below the minimum',
  '  --max-seconds <n>      Stop a difficulty after n seconds (default 900)',
  '  --seed <n>             Random seed (default: from the clock)',
  '  --dry-run              Generate and report, but write nothing to the database',
  '  --confirm-production   Allow writing when the target is the production branch (or unknown)',
].join('\n');

const { values } = parseArgs({
  options: {
    difficulty: { type: 'string' },
    count: { type: 'string' },
    'top-up-to': { type: 'string' },
    'use-targets': { type: 'boolean', default: false },
    'max-seconds': { type: 'string' },
    seed: { type: 'string' },
    'dry-run': { type: 'boolean', default: false },
    'confirm-production': { type: 'boolean', default: false },
  },
});

function fail(message: string): never {
  console.error(`${message}\n\n${USAGE}`);
  process.exit(2);
}

function positiveInt(name: string, raw: string | undefined, fallback: number): number {
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) fail(`--${name} must be a positive whole number`);
  return value;
}

if (!values.difficulty) fail('--difficulty is required');
const levels: Difficulty[] =
  values.difficulty === 'all' ? [...DIFFICULTY_ORDER] : [values.difficulty as Difficulty];
if (levels.some((level) => !DIFFICULTY_ORDER.includes(level))) {
  fail(`Unknown difficulty "${values.difficulty}"`);
}
const countArg = positiveInt('count', values.count, 100);
const topUpTo =
  values['top-up-to'] === undefined ? null : positiveInt('top-up-to', values['top-up-to'], 0);
const useTargets = values['use-targets'];
if (useTargets && topUpTo !== null) fail('Use either --use-targets or --top-up-to, not both');
const maxSeconds = positiveInt('max-seconds', values['max-seconds'], 900);
const seed = positiveInt('seed', values.seed, Date.now() % 2 ** 31);
const dryRun = values['dry-run'];

loadLocalEnv();

function describeTarget(): string {
  const url = process.env.DATABASE_URL;
  if (!url) return '(no DATABASE_URL set)';
  let host = 'unknown host';
  try {
    host = new URL(url).hostname;
  } catch {
    // keep the placeholder; never print the raw connection string
  }
  return `${host} (branch: ${process.env.NEON_BRANCH ?? 'unknown'})`;
}

if (!dryRun) {
  if (!process.env.DATABASE_URL) fail('DATABASE_URL is not set. Run `neon env pull` or set it.');
  const branch = process.env.NEON_BRANCH;
  if ((branch === undefined || branch === 'production') && !values['confirm-production']) {
    fail(
      `Refusing to write to ${describeTarget()}.\n` +
        'The target is the production branch or could not be identified. Rehearse on a Neon branch\n' +
        'first, or pass --confirm-production if you really mean to write here.',
    );
  }
}

interface Accepted {
  difficulty: Difficulty;
  givens: string;
  solution: string;
  techniqueScore: number;
  hardestTechnique: string;
  canonicalHash: string;
}

interface Stats {
  attempts: number;
  accepted: number;
  duplicates: number;
  rejectedAs: Record<string, number>;
  ms: number;
}

const random = createRandom(seed);
const seenHashes = new Set<string>();
const db = dryRun ? null : getDatabase();

console.log(`Target: ${dryRun ? 'dry run (no database)' : describeTarget()}  seed: ${seed}`);

if (db) {
  const existing = await db.select({ hash: puzzles.canonicalHash }).from(puzzles);
  for (const { hash } of existing) seenHashes.add(hash);
}

async function storedCounts(): Promise<Record<string, { count: number; max: number }>> {
  if (!db) return {};
  const rows = await db
    .select({
      difficulty: puzzles.difficulty,
      count: sql<number>`count(*)::int`,
      max: sql<number>`coalesce(max(${puzzles.number}), 0)::int`,
    })
    .from(puzzles)
    .groupBy(puzzles.difficulty);
  return Object.fromEntries(
    rows.map((row) => [row.difficulty, { count: row.count, max: row.max }]),
  );
}

async function flush(batch: Accepted[], nextNumber: number): Promise<number> {
  if (!db || batch.length === 0) return 0;
  const rows = batch.map((item, index) => ({
    ...item,
    number: nextNumber + index,
    generatorVersion: GENERATOR_VERSION,
  }));
  const inserted = await db
    .insert(puzzles)
    .values(rows)
    .onConflictDoNothing({ target: puzzles.canonicalHash })
    .returning({ id: puzzles.id });
  if (inserted.length !== rows.length) {
    console.warn(
      `  ${rows.length - inserted.length} puzzle(s) were already stored (duplicate form); skipped.`,
    );
  }
  return inserted.length;
}

async function run(difficulty: Difficulty): Promise<Stats> {
  const counts = (await storedCounts())[difficulty] ?? { count: 0, max: 0 };
  const goal = useTargets ? POOL_TARGETS[difficulty] : topUpTo;
  const wanted = goal === null ? countArg : Math.max(0, goal - counts.count);
  const stats: Stats = { attempts: 0, accepted: 0, duplicates: 0, rejectedAs: {}, ms: 0 };
  if (wanted === 0) {
    console.log(`${difficulty}: already has ${counts.count} stored, nothing to do.`);
    return stats;
  }

  const [low, high] = GIVENS_RANGE[difficulty];
  const started = Date.now();
  let batch: Accepted[] = [];
  let nextNumber = counts.max + 1;
  let stored = 0;

  while (stored + batch.length < wanted && (Date.now() - started) / 1000 < maxSeconds) {
    stats.attempts++;
    const target = low + Math.floor(random() * (high - low + 1));
    const { puzzle, solution } = generateCandidate(random, target);
    const grade = gradePuzzle(puzzle);
    const label = grade.difficulty ?? 'beyond';
    if (label !== difficulty || grade.hardestTechnique === null) {
      stats.rejectedAs[label] = (stats.rejectedAs[label] ?? 0) + 1;
      continue;
    }
    const canonicalHash = canonicalForm(puzzle);
    if (seenHashes.has(canonicalHash)) {
      stats.duplicates++;
      continue;
    }
    seenHashes.add(canonicalHash);
    batch.push({
      difficulty,
      givens: formatPuzzle(puzzle),
      solution: formatPuzzle(solution),
      techniqueScore: grade.score,
      hardestTechnique: grade.hardestTechnique,
      canonicalHash,
    });
    stats.accepted++;
    if (batch.length >= BATCH_SIZE) {
      const inserted = await flush(batch, nextNumber);
      stored += inserted;
      nextNumber += batch.length;
      batch = [];
      process.stdout.write(`\r${difficulty}: ${stored}/${wanted}`);
    }
  }
  stored += await flush(batch, nextNumber);
  stats.ms = Date.now() - started;
  const done = dryRun ? stats.accepted : stored;
  const note = done < wanted ? ' (stopped at the time limit)' : '';
  process.stdout.write(`\r${difficulty}: ${done}/${wanted}${note}\n`);
  return stats;
}

const results: [Difficulty, Stats][] = [];
const before = await storedCounts();
let after: Record<string, { count: number; max: number }> = {};
try {
  for (const level of levels) results.push([level, await run(level)]);
  after = await storedCounts();
} finally {
  await closeDatabase();
}

console.log('\nDifficulty  accepted  attempts  acceptance  ms/puzzle  ms/attempt  rejected as');
for (const [level, s] of results) {
  const rate = s.attempts === 0 ? 0 : (s.accepted / s.attempts) * 100;
  const perPuzzle = s.accepted === 0 ? 0 : s.ms / s.accepted;
  const perAttempt = s.attempts === 0 ? 0 : s.ms / s.attempts;
  const rejected = Object.entries(s.rejectedAs)
    .map(([name, n]) => `${name} ${n}`)
    .join(', ');
  const extra = s.duplicates > 0 ? `, duplicates ${s.duplicates}` : '';
  console.log(
    `${level.padEnd(10)}  ${String(s.accepted).padStart(8)}  ${String(s.attempts).padStart(8)}  ` +
      `${`${rate.toFixed(2)}%`.padStart(10)}  ${perPuzzle.toFixed(1).padStart(9)}  ` +
      `${perAttempt.toFixed(2).padStart(10)}  ${rejected}${extra}`,
  );
}

/** Pool health as a GitHub job summary: counts before and after, acceptance rate and duration. */
function writeSummary(): boolean {
  const lines = [
    '## Puzzle pool health',
    '',
    '| Difficulty | Before | Generated | After | Target | Acceptance | Duration |',
    '|---|---|---|---|---|---|---|',
  ];
  let healthy = true;
  for (const [level, s] of results) {
    const was = before[level]?.count ?? 0;
    const now = dryRun ? was + s.accepted : (after[level]?.count ?? was);
    const rate = s.attempts === 0 ? '-' : `${((s.accepted / s.attempts) * 100).toFixed(2)}%`;
    if (useTargets && !dryRun && now < POOL_MINIMUM) healthy = false;
    lines.push(
      `| ${level} | ${was} | ${now - was} | ${now} | ${POOL_TARGETS[level]} | ${rate} | ${(s.ms / 1000).toFixed(0)}s |`,
    );
  }
  if (!healthy) lines.push('', `**A pool is below the minimum of ${POOL_MINIMUM}.**`);
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (file) appendFileSync(file, `${lines.join('\n')}\n`);
  return healthy;
}

if (!writeSummary()) {
  console.error(`A pool is below the minimum of ${POOL_MINIMUM}; failing the run.`);
  process.exitCode = 1;
}
