/**
 * The stack the tests run against: a freshly migrated database holding a fixed set of puzzles, the
 * API, and the built app served with the headers from `vercel.json`, as Vercel serves it.
 */
import { execSync, spawn } from 'node:child_process';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { createGzip } from 'node:zlib';
import { canonicalForm, parsePuzzle, solve } from '@sudoku/shared';
import pg from 'pg';
import { GRADED_PUZZLES } from '../../shared/src/testing/fixtures/graded-puzzles';
import { API_PORT, PORT } from './site';

const ROOT = resolve(import.meta.dirname, '../..');
const DIST = join(ROOT, 'frontend/dist');

const url =
  process.env.E2E_DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/sudoku_e2e';
const { hostname, pathname } = new URL(url);
// The database is erased, so only a local one made for this is accepted.
if (!['localhost', '127.0.0.1'].includes(hostname) || !pathname.endsWith('_e2e')) {
  throw new Error('E2E_DATABASE_URL must be a local database whose name ends in "_e2e".');
}
// Set for every child, so nothing falls back to the values in .env.local.
const env = { ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: url };

async function seed() {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query('drop schema if exists drizzle cascade');
  await client.query('drop schema if exists public cascade');
  await client.query('create schema public');
  execSync('npm run db:migrate', { cwd: ROOT, env, stdio: 'inherit' });

  const numbers = new Map<string, number>();
  for (const { puzzle, difficulty, score, hardestTechnique } of GRADED_PUZZLES) {
    const solution = solve(parsePuzzle(puzzle));
    if (!solution) throw new Error(`A fixture puzzle has no solution: ${puzzle}`);
    const number = (numbers.get(difficulty) ?? 0) + 1;
    numbers.set(difficulty, number);
    await client.query(
      `insert into puzzles (difficulty, number, givens, solution, technique_score,
         hardest_technique, generator_version, canonical_hash)
       values ($1, $2, $3, $4, $5, $6, 1, $7)`,
      [
        difficulty,
        number,
        puzzle,
        solution.join(''),
        score,
        hardestTechnique,
        canonicalForm(puzzle),
      ],
    );
  }
  await client.end();
}

const TYPES: Record<string, string> = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
};

interface HeaderRule {
  source: string;
  headers: { key: string; value: string }[];
}

function serve() {
  const config = JSON.parse(readFileSync(join(ROOT, 'vercel.json'), 'utf8')) as {
    headers: HeaderRule[];
  };
  createServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://localhost').pathname;
    for (const rule of config.headers) {
      if (!new RegExp(`^${rule.source}$`).test(path)) continue;
      for (const { key, value } of rule.headers) res.setHeader(key, value);
    }

    if (path.startsWith('/api/')) {
      const options = { port: API_PORT, path: req.url, method: req.method, headers: req.headers };
      const forward = request(options, (answer) => {
        res.writeHead(answer.statusCode ?? 502, answer.headers);
        answer.pipe(res);
      });
      forward.on('error', () => res.writeHead(502).end());
      req.pipe(forward);
      return;
    }

    let file = join(DIST, path);
    if (!file.startsWith(DIST) || !existsSync(file) || statSync(file).isDirectory()) {
      file = join(DIST, 'index.html');
    }
    const type = TYPES[extname(file)] ?? 'application/octet-stream';
    res.setHeader('Content-Type', type);
    // Vercel compresses text, which the speed score depends on.
    if (/text|javascript|json|svg/.test(type) && req.headers['accept-encoding']?.includes('gzip')) {
      res.setHeader('Content-Encoding', 'gzip');
      createReadStream(file).pipe(createGzip()).pipe(res);
    } else {
      createReadStream(file).pipe(res);
    }
  }).listen(PORT);
}

if (!existsSync(join(DIST, 'index.html'))) {
  throw new Error('Build the app first: npm run build -w @sudoku/frontend');
}
await seed();
const api = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
  cwd: join(ROOT, 'backend'),
  env: { ...env, PORT: String(API_PORT) },
  stdio: 'inherit',
});
process.on('exit', () => api.kill());
serve();
