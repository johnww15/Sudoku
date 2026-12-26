import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { rememberAccount } from '../../account/rememberedAccount';
import { createMemoryOutbox } from '../outbox/outbox';
import { SyncContext } from '../SyncContext';
import { SyncStatus } from './SyncStatus';

function renderStatus(pending: number, storageFull = false) {
  const api = {
    outbox: createMemoryOutbox(),
    flush: () => Promise.resolve({ accepted: [], rejected: [], unlocked: [] }),
    sent: null,
    pending,
  };
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SyncContext.Provider value={api}>
        <SyncStatus storageFull={storageFull} />
      </SyncContext.Provider>
    </QueryClientProvider>,
  );
  return screen.getByRole('status').textContent;
}

describe('SyncStatus', () => {
  afterEach(() => {
    rememberAccount(null);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const signIn = () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    );
    rememberAccount('ada');
  };
  const goOffline = () => vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

  it('says nothing to a guest who is online', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    );
    expect(renderStatus(0)).toBe('');
  });

  it('says a signed-in player is synced, or how many games are waiting', () => {
    signIn();
    expect(renderStatus(0)).toBe(' · Synced');
  });

  it('counts the games waiting while offline', () => {
    signIn();
    goOffline();
    expect(renderStatus(2)).toBe(' · Offline · 2 to sync');
  });

  it('says when puzzles could not be stored', () => {
    signIn();
    expect(renderStatus(0, true)).toBe(' · Storage full');
  });
});
