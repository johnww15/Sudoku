/**
 * One line of JSON per failure. Only the error's kind and database code are kept: a failed query's
 * message lists its parameters, which can include a password or session hash.
 */
export function logError(event: string, error: unknown): void {
  const cause = error instanceof Error && error.cause !== undefined ? error.cause : error;
  const code = (cause as { code?: unknown } | null | undefined)?.code;
  console.error(
    JSON.stringify({
      level: 'error',
      event,
      error: error instanceof Error ? error.name : typeof error,
      ...(typeof code === 'string' ? { code } : {}),
    }),
  );
}
