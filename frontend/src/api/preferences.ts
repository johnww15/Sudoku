import { preferencesResponseSchema } from '@sudoku/shared/responses';
import type { PreferencesResponse } from '@sudoku/shared/responses';
import type { PutPreferencesBody } from '@sudoku/shared/api';

async function read(response: Response): Promise<PreferencesResponse> {
  if (!response.ok) throw new Error(`Preferences answered ${response.status}`);
  return preferencesResponseSchema.parse(await response.json());
}

export async function fetchPreferences(): Promise<PreferencesResponse> {
  return read(await fetch('/api/preferences'));
}

/** Offers this device's settings and returns whichever the account then holds. */
export async function putPreferences(body: PutPreferencesBody): Promise<PreferencesResponse> {
  return read(
    await fetch('/api/preferences', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  );
}
