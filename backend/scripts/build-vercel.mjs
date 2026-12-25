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
  alias: {
    '@sudoku/shared/responses': root('../../shared/src/api/responses/responses.ts'),
    '@sudoku/shared/limits': root('../../shared/src/api/limits.ts'),
    '@sudoku/shared/api': root('../../shared/src/api/api.ts'),
    '@sudoku/shared': root('../../shared/src/index.ts'),
  },
  logLevel: 'info',
});
