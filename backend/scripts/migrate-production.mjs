import { spawnSync } from 'node:child_process';

// The last step of the Vercel build. A failure here fails the build, so new code cannot go live
// on a database that was not migrated. Previews and local builds must never migrate production.
if (process.env.VERCEL_ENV !== 'production') {
  console.log('Not a production build: skipping database migrations.');
} else if (!process.env.DATABASE_URL_UNPOOLED) {
  console.error('DATABASE_URL_UNPOOLED is not set for Production, so migrations cannot run.');
  process.exit(1);
} else {
  const { status } = spawnSync('npm run db:migrate', { stdio: 'inherit', shell: true });
  process.exit(status ?? 1);
}
