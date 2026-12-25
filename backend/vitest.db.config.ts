import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.db.test.ts'],
    // Every file resets the same database, so they must take turns.
    fileParallelism: false,
  },
});
