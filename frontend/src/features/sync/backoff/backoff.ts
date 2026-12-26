const FIRST_MS = 2_000;
const LONGEST_MS = 5 * 60_000;

/** How long to wait before trying again after `failures` earlier failures in a row. */
export function retryDelay(failures: number): number {
  return Math.min(FIRST_MS * 2 ** failures, LONGEST_MS);
}
