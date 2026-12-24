import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { INSTALL_DISMISSED_KEY } from '../install/install';
import { InstallCard, UpdateNotice } from './PwaPrompts';

const registered: { onNeedRefresh?: () => void; update: ReturnType<typeof vi.fn> } = {
  update: vi.fn(() => Promise.resolve()),
};

vi.mock('virtual:pwa-register', () => ({
  registerSW: (options: { onNeedRefresh?: () => void }) => {
    registered.onNeedRefresh = options.onNeedRefresh;
    return registered.update;
  },
}));

function promptEvent(outcome: 'accepted' | 'dismissed') {
  const event = new Event('beforeinstallprompt', { cancelable: true });
  Object.assign(event, {
    prompt: vi.fn(() => Promise.resolve()),
    userChoice: Promise.resolve({ outcome }),
  });
  return event;
}

describe('InstallCard', () => {
  beforeEach(() => localStorage.clear());

  it('shows nothing until the browser says the app can be installed', () => {
    render(<InstallCard />);
    expect(screen.queryByRole('region', { name: /install/i })).not.toBeInTheDocument();
  });

  it('offers Install when the browser allows it and opens the browser dialog', async () => {
    render(<InstallCard />);
    const event = promptEvent('accepted');
    act(() => {
      window.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
    await act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Install' }));
      return Promise.resolve();
    });
    expect((event as unknown as { prompt: () => void }).prompt).toHaveBeenCalled();
    expect(screen.queryByRole('region', { name: /install/i })).not.toBeInTheDocument();
  });

  it('remembers Not now so the card does not come back', () => {
    const { unmount } = render(<InstallCard />);
    act(() => {
      window.dispatchEvent(promptEvent('dismissed'));
    });
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(localStorage.getItem(INSTALL_DISMISSED_KEY)).not.toBeNull();
    unmount();

    render(<InstallCard />);
    act(() => {
      window.dispatchEvent(promptEvent('dismissed'));
    });
    expect(screen.queryByRole('region', { name: /install/i })).not.toBeInTheDocument();
  });
});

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
