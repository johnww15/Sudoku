import { bodyLimit } from 'hono/body-limit';
import { createMiddleware } from 'hono/factory';
import { fail } from './fail';

/** Whether the `Origin` header, which names the sender's site, matches the host being asked. */
function fromHere(origin: string, host: string | undefined): boolean {
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * The cookie is `SameSite=Lax`, and this also turns away writes from other sites: browsers say
 * where a request comes from, and only a JSON body (which needs a preflight) is accepted. A
 * browser too old to send `Sec-Fetch-Site` is checked by its `Origin` instead.
 */
export const sameOriginJson = createMiddleware(async (c, next) => {
  const site = c.req.header('sec-fetch-site');
  const json = c.req.header('content-type')?.startsWith('application/json') === true;
  const origin = c.req.header('origin');
  const sameSite =
    site !== undefined
      ? site === 'same-origin' || site === 'none'
      : origin === undefined || fromHere(origin, c.req.header('host'));
  if (!json || !sameSite) {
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
