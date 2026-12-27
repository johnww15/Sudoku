import { errorResponseSchema, meResponseSchema } from '@sudoku/shared/responses';
import type { UserDto } from '@sudoku/shared/responses';

interface Credentials {
  username: string;
  password: string;
}

/** A refusal from the API, whose message is written to be shown to the player. */
export class AccountError extends Error {}

const UNAVAILABLE = 'Accounts are unavailable right now. Check your connection and try again.';

async function request(path: string, body?: object, method = 'POST'): Promise<UserDto | null> {
  let response: Response;
  try {
    response = await fetch(
      `/api/${path}`,
      body && {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
    );
  } catch {
    throw new AccountError(UNAVAILABLE);
  }
  const answer: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const refusal = errorResponseSchema.safeParse(answer);
    throw new AccountError(
      response.status < 500 && refusal.success ? refusal.data.error.message : UNAVAILABLE,
    );
  }
  return meResponseSchema.parse(answer).user;
}

export const fetchMe = () => request('me');
export const register = (credentials: Credentials) => request('auth/register', credentials);
export const logIn = (credentials: Credentials) => request('auth/login', credentials);
export const logOut = () => request('auth/logout', {});
export const logOutEverywhere = () => request('auth/logout-all', {});
export const changePassword = (body: { currentPassword: string; newPassword: string }) =>
  request('auth/password', body);
export const deleteAccount = (password: string) => request('me', { password }, 'DELETE');
/** A link to it downloads the player's data as a file. */
export const EXPORT_URL = '/api/me/export';
