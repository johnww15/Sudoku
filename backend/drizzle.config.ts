import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'drizzle-kit';

// Run from the backend workspace; the Neon CLI writes the env file at the repo root.
const envFile = resolve(process.cwd(), '../.env.local');
if (existsSync(envFile)) process.loadEnvFile(envFile);

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  // Migrations need the direct (non-pooled) connection.
  dbCredentials: { url: process.env.DATABASE_URL_UNPOOLED ?? '' },
});
