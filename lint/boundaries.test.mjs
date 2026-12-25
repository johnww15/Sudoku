import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import boundaries from './boundaries.mjs';

RuleTester.describe = describe;
RuleTester.it = it;

const from = (path, specifier) => ({
  filename: resolve(import.meta.dirname, '..', path),
  code: `import x from '${specifier}';`,
});
const forbidden = (path, specifier) => ({
  ...from(path, specifier),
  errors: [{ messageId: 'forbidden' }],
});

const feature = 'frontend/src/features';

new RuleTester({ languageOptions: { parser: tseslint.parser } }).run('boundaries', boundaries, {
  valid: [
    from('frontend/src/pages/Home/Home.tsx', '../../features/game/levels'),
    from(`${feature}/game/levels.ts`, '../persistence/saved/saved'),
    from(`${feature}/game/levels.ts`, '@sudoku/shared'),
    from('frontend/src/logic/x.ts', '../constants/routes'),
    from('scripts/src/generate.ts', '@sudoku/backend/db'),
    from(`${feature}/achievements/x.test.tsx`, '../../App/App'),
  ],
  invalid: [
    forbidden('shared/src/index.ts', 'react'),
    forbidden('shared/src/index.ts', '@sudoku/backend/db'),
    forbidden('shared/src/index.ts', '../../frontend/src/api/api'),
    forbidden(`${feature}/game/levels.ts`, '@sudoku/backend/db'),
    forbidden(`${feature}/game/levels.ts`, '../../../../backend/src/db/db'),
    forbidden('backend/src/server.ts', '../../scripts/src/target'),
    forbidden('frontend/src/components/x.tsx', '../features/game/levels'),
    forbidden(`${feature}/game/levels.ts`, '../../pages/Home/Home'),
    forbidden('frontend/src/pages/Home/Home.tsx', '../../App/App'),
    forbidden(`${feature}/persistence/records/records.ts`, '../../achievements/store'),
    forbidden(`${feature}/settings/x.test.tsx`, '@sudoku/backend/db'),
    {
      ...forbidden(`${feature}/pwa/x.ts`, ''),
      code: `export type X = import('../game/levels').Y;`,
    },
  ],
});
