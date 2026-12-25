import { bodyLimit } from 'hono/body-limit';
import { createMiddleware } from 'hono/factory';
import { fail } from './fail';

/**
 * The cookie is `SameSite=Lax`, and this also turns away writes from other sites: browsers say
 * where a request comes from, and only a JSON body (which needs a preflight) is accepted.
 */
export const sameOriginJson = createMiddleware(async (c, next) => {
  const site = c.req.header('sec-fetch-site');
  const json = c.req.header('content-type')?.startsWith('application/json') === true;
  if (!json || (site !== undefined && site !== 'same-origin' && site !== 'none')) {
    return fail(c, 403, 'forbidden', 'This request is not allowed.');
  }
  await next();
});

const limited = (maxSize: number) =>
  bodyLimit({
    maxSize,
    onError: (c) => fail(c, 413, 'invalid_input', 'That request is too large.'),
  });

export const smallBody = limited(2048);
/** Room for a full batch of games. */
export const batchBody = limited(64 * 1024);
