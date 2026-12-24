import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

/** Loads the repo-root `.env.local` written by the Neon CLI. Hosted environments inject variables instead. */
export function loadLocalEnv(): void {
  const file = resolve(import.meta.dirname, '../../../.env.local');
  if (existsSync(file)) process.loadEnvFile(file);
}
