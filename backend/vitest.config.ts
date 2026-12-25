import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // The database tests need a Postgres server; `npm run test:db` runs them.
    exclude: [...configDefaults.exclude, '**/*.db.test.ts'],
  },
});
