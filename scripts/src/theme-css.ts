import { renderStylesheet } from '@sudoku/shared';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Writes the design tokens in `shared/src/theme` out as the stylesheet the frontend loads. */
const target = fileURLToPath(
  new URL('../../frontend/src/features/theme/tokens/tokens.css', import.meta.url),
);
mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, renderStylesheet());
console.log(`Wrote ${target}`);
