import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UpdateNotice } from './PwaPrompts';

const registered: { onNeedRefresh?: () => void; update: ReturnType<typeof vi.fn> } = {
  update: vi.fn(() => Promise.resolve()),
};

vi.mock('virtual:pwa-register', () => ({
  registerSW: (options: { onNeedRefresh?: () => void }) => {
    registered.onNeedRefresh = options.onNeedRefresh;
    return registered.update;
  },
}));

describe('UpdateNotice', () => {
  beforeEach(() => {
    registered.onNeedRefresh = undefined;
    registered.update.mockClear();
    vi.stubEnv('PROD', true);
  });

  function renderAt(path: string) {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <UpdateNotice />
      </MemoryRouter>,
    );
  }

  it('stays hidden until a new version is waiting', () => {
    renderAt('/');
    expect(screen.queryByRole('status', { name: /update/i })).not.toBeInTheDocument();
  });

  it('asks before refreshing and only refreshes when the player agrees', async () => {
    renderAt('/');
    act(() => registered.onNeedRefresh?.());
    expect(screen.getByText('A new version is available.')).toBeInTheDocument();
    expect(registered.update).not.toHaveBeenCalled();
    await act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
      return Promise.resolve();
    });
    expect(registered.update).toHaveBeenCalledWith(true);
  });

  it('can be put off with Later', () => {
    renderAt('/');
    act(() => registered.onNeedRefresh?.());
    fireEvent.click(screen.getByRole('button', { name: 'Later' }));
    expect(screen.queryByRole('status', { name: /update/i })).not.toBeInTheDocument();
  });

  it('never interrupts a game in progress', () => {
    renderAt('/play');
    act(() => registered.onNeedRefresh?.());
    expect(screen.queryByRole('status', { name: /update/i })).not.toBeInTheDocument();
  });
});
