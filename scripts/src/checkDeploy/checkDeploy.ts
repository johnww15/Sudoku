import { healthResponseSchema, puzzlesResponseSchema } from '@sudoku/shared/responses';

const DIFFICULTIES = ['easy', 'medium', 'hard', 'insane'] as const;

export interface CheckOptions {
  /** The site's address, for example https://example.com */
  url: string;
  /** How many migrations the deployed code was written for. */
  expectedSchemaVersion: number;
  fetch?: typeof fetch;
}

async function readJson(
  get: typeof fetch,
  address: URL,
): Promise<{ status: number; body: unknown }> {
  const response = await get(address, { signal: AbortSignal.timeout(15_000) });
  const body: unknown = await response.json().catch(() => null);
  return { status: response.status, body };
}

const REQUIRED_HEADERS = [
  'content-security-policy',
  'strict-transport-security',
  'x-content-type-options',
];

/** Returns what is wrong with a deployment; an empty list means it is healthy. */
export async function checkDeploy(options: CheckOptions): Promise<string[]> {
  const { url, expectedSchemaVersion, fetch: get = fetch } = options;
  const problems: string[] = [];

  try {
    const page = await get(new URL('/', url), { signal: AbortSignal.timeout(15_000) });
    for (const header of REQUIRED_HEADERS) {
      if (!page.headers.has(header)) problems.push(`The page is served without ${header}.`);
    }

    const { status, body } = await readJson(get, new URL('/api/health', url));
    const health = healthResponseSchema.safeParse(body);
    if (status !== 200 || !health.success || !health.data.ok) {
      problems.push(`/api/health is unhealthy (status ${status}).`);
    } else {
      // A database ahead of the code is fine: schema changes are backward compatible.
      const applied = Number(health.data.schemaVersion ?? 0);
      if (!(applied >= expectedSchemaVersion)) {
        problems.push(
          `The database has ${applied} migrations applied; this code needs ${expectedSchemaVersion}.`,
        );
      }
    }

    for (const difficulty of DIFFICULTIES) {
      const result = await readJson(get, new URL(`/api/puzzles?difficulty=${difficulty}`, url));
      const parsed = puzzlesResponseSchema.safeParse(result.body);
      if (result.status !== 200 || !parsed.success || parsed.data.puzzles.length === 0) {
        problems.push(`/api/puzzles returned no ${difficulty} puzzle (status ${result.status}).`);
      }
    }
  } catch (error) {
    problems.push(
      `Could not reach ${url}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  return problems;
}
