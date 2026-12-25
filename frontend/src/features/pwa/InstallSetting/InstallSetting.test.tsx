import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InstallProvider } from '../InstallProvider/InstallProvider';
import { InstallSetting } from './InstallSetting';

function promptEvent(outcome: 'accepted' | 'dismissed') {
  const event = new Event('beforeinstallprompt', { cancelable: true });
  Object.assign(event, {
    prompt: vi.fn(() => Promise.resolve()),
    userChoice: Promise.resolve({ outcome }),
  });
  return event;
}

function renderSetting() {
  return render(
    <InstallProvider>
      <InstallSetting rowClassName="row" buttonClassName="button" />
    </InstallProvider>,
  );
}

const press = () =>
  act(() => {
    fireEvent.click(screen.getByRole('button', { name: 'Install' }));
    return Promise.resolve();
  });

describe('InstallSetting', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('opens the browser dialog and confirms when the app was added', async () => {
    renderSetting();
    const event = promptEvent('accepted');
    act(() => {
      window.dispatchEvent(event);
    });
    await press();
    expect((event as unknown as { prompt: () => void }).prompt).toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('added to your home screen');
  });

  it('says so when the player closes the browser dialog', async () => {
    renderSetting();
    act(() => {
      window.dispatchEvent(promptEvent('dismissed'));
    });
    await press();
    expect(screen.getByRole('status')).toHaveTextContent('Install cancelled');
  });

  it('explains what to do when the browser has no one-tap install', async () => {
    renderSetting();
    await press();
    expect(screen.getByRole('status')).toHaveTextContent("can't install the app with one tap");
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('gives the share-sheet steps on an iPhone', async () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
    });
    renderSetting();
    await press();
    expect(screen.getByRole('status')).toHaveTextContent('Add to Home Screen');
  });

  it('is switched off once the app is installed', () => {
    renderSetting();
    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });
    expect(screen.getByRole('button', { name: 'Added' })).toBeDisabled();
  });
});
