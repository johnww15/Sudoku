import { mkdir, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const root = (path) => fileURLToPath(new URL(path, import.meta.url));

// Vercel runs plain Node ESM, which cannot load the shared package's TypeScript source,
// so inline it. Everything else stays external and is installed in the function.
await build({
  entryPoints: [root('../src/vercel.ts')],
  outfile: root('../dist/vercel.js'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  packages: 'external',
  alias: { '@sudoku/shared': root('../../shared/src/index.ts') },
  logLevel: 'info',
});

// Without a framework preset Vercel expects static output; this API has none beyond a robots file.
await mkdir(root('../public'), { recursive: true });
await writeFile(root('../public/robots.txt'), 'User-agent: *\nDisallow: /\n');
