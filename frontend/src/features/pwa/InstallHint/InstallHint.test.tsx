import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INSTALL_HINT_SEEN_KEY } from '../install/install';
import { InstallProvider } from '../InstallProvider/InstallProvider';
import { HINT_DELAY_MS, InstallHint } from './InstallHint';

function promptEvent() {
  const event = new Event('beforeinstallprompt', { cancelable: true });
  Object.assign(event, {
    prompt: vi.fn(() => Promise.resolve()),
    userChoice: Promise.resolve({ outcome: 'accepted' }),
  });
  return event;
}

function renderHint() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <InstallProvider>
        <Routes>
          <Route path="/" element={<InstallHint />} />
          <Route path="/settings" element={<p>settings page</p>} />
        </Routes>
      </InstallProvider>
    </MemoryRouter>,
  );
}

const wait = () => {
  act(() => {
    vi.advanceTimersByTime(HINT_DELAY_MS + 100);
  });
};

describe('InstallHint', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('says nothing where the browser cannot install the app', () => {
    renderHint();
    wait();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('appears once the browser offers the install dialog, and Install opens it', async () => {
    renderHint();
    const event = promptEvent();
    act(() => {
      window.dispatchEvent(event);
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    wait();
    expect(screen.getByRole('status')).toHaveTextContent('from Settings');
    await act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Install' }));
      return Promise.resolve();
    });
    expect((event as unknown as { prompt: () => void }).prompt).toHaveBeenCalled();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('shows only once, even if it is closed or the player comes back', () => {
    const { unmount } = renderHint();
    act(() => {
      window.dispatchEvent(promptEvent());
    });
    wait();
    expect(localStorage.getItem(INSTALL_HINT_SEEN_KEY)).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    unmount();

    renderHint();
    act(() => {
      window.dispatchEvent(promptEvent());
    });
    wait();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('on an iPhone points to Settings instead of offering a button that cannot work', () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
    });
    renderHint();
    wait();
    expect(screen.queryByRole('button', { name: 'Install' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByText('settings page')).toBeInTheDocument();
  });

  it('does not wait on screen if the player leaves before it is due', () => {
    const { unmount } = renderHint();
    act(() => {
      window.dispatchEvent(promptEvent());
    });
    unmount();
    wait();
    expect(localStorage.getItem(INSTALL_HINT_SEEN_KEY)).toBeNull();
  });
});
