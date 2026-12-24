/**
 * The checks every script runs before it touches the database. Writing to production by accident
 * is the one mistake these tools must not allow, so the rule lives here and not in each script.
 */

/** Exits with the message and the script's usage. */
export function fail(message: string, usage: string): never {
  console.error(`${message}\n\n${usage}`);
  process.exit(2);
}

/** Where the script is about to act. Never includes the connection string itself. */
export function describeTarget(): string {
  const url = process.env.DATABASE_URL;
  if (!url) return '(no DATABASE_URL set)';
  let host = 'unknown host';
  try {
    host = new URL(url).hostname;
  } catch {
    // Keep the placeholder: a malformed URL must not be printed either.
  }
  return `${host} (branch: ${process.env.NEON_BRANCH ?? 'unknown'})`;
}

/** Exits unless a database is configured. */
export function requireDatabaseUrl(usage: string): void {
  if (!process.env.DATABASE_URL) {
    fail('DATABASE_URL is not set. Run `neon env pull` or set it.', usage);
  }
}

/**
 * Exits when the target is the production branch, or a branch that cannot be identified, unless
 * the caller passed --confirm-production. An unknown branch counts as production on purpose.
 */
export function requireWriteApproval(confirmProduction: boolean, usage: string): void {
  const branch = process.env.NEON_BRANCH;
  if ((branch === undefined || branch === 'production') && !confirmProduction) {
    fail(
      `Refusing to write to ${describeTarget()}.\n` +
        'The target is the production branch or could not be identified. Rehearse on a Neon branch\n' +
        'first, or pass --confirm-production if you really mean to write here.',
      usage,
    );
  }
}
