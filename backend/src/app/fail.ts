import type { ApiErrorCode, ErrorResponse } from '@sudoku/shared/api';
import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

/** Every error response goes through here, so they all have the one shape. */
export function fail(
  c: Context,
  status: ContentfulStatusCode,
  code: ApiErrorCode,
  message: string,
) {
  return c.json({ error: { code, message } } satisfies ErrorResponse, status);
}
