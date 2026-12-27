import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Account } from './Account';

const answer = (body: unknown, status = 200) => Promise.resolve(Response.json(body, { status }));

/** Answers `GET /api/me` with a guest, and every write with `write`. */
function fakeApi(write: () => Promise<Response>) {
  const fetch = vi.fn((_url: string, init?: RequestInit) =>
    init?.method === 'POST' ? write() : answer({ user: null }),
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

function open() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <Account />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const fill = async (username: string, password: string) => {
  fireEvent.change(await screen.findByLabelText('Username'), { target: { value: username } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } });
};
const submit = () => {
  fireEvent.submit(screen.getByLabelText('Username').closest('form') as HTMLFormElement);
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('account screen', () => {
  it('warns that there is no recovery before an account is created', async () => {
    fakeApi(() => answer({ user: { username: 'player_one' } }));
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Create account' }));
    expect(screen.getByText('There is no password recovery.')).toBeDefined();
  });

  it('signs in, then logs out', async () => {
    let user: { username: string } | null = { username: 'player_one' };
    const fetch = fakeApi(() => answer({ user }));
    open();
    await fill('player_one', 'a long unusual phrase');
    submit();
    expect(await screen.findByText('player_one')).toBeDefined();
    expect(fetch).toHaveBeenCalledWith('/api/auth/login', expect.anything());

    user = null;
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(await screen.findByLabelText('Username')).toBeDefined();
  });

  it('logs out on every device', async () => {
    let user: { username: string } | null = { username: 'player_one' };
    const fetch = fakeApi(() => answer({ user }));
    open();
    await fill('player_one', 'a long unusual phrase');
    submit();
    expect(await screen.findByText('player_one')).toBeDefined();

    user = null;
    fireEvent.click(screen.getByRole('button', { name: 'Log out everywhere' }));
    expect(await screen.findByLabelText('Username')).toBeDefined();
    expect(fetch).toHaveBeenCalledWith('/api/auth/logout-all', expect.anything());
  });

  it('shows why the server refused', async () => {
    fakeApi(() => answer({ error: { code: 'rate_limited', message: 'Too many attempts.' } }, 429));
    open();
    await fill('player_one', 'wrong password');
    submit();
    expect((await screen.findByRole('alert')).textContent).toBe('Too many attempts.');
  });

  it('can show the password', async () => {
    fakeApi(() => answer({ user: null }));
    open();
    await fill('player_one', 'a long unusual phrase');
    expect(screen.getByLabelText('Password').getAttribute('type')).toBe('password');
    fireEvent.click(screen.getByLabelText('Show password'));
    expect(screen.getByLabelText('Password').getAttribute('type')).toBe('text');
  });
});
