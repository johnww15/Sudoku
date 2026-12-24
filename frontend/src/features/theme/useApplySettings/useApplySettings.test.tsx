import { THEMES } from '@sudoku/shared';
import { act, render, screen, within } from '@testing-library/react';
import { fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SettingsPage } from '../../../pages/SettingsPage/SettingsPage';
import { DEFAULT_SETTINGS } from '../../settings/settings/settings';
import { applySettings, useApplySettings } from './useApplySettings';

const root = document.documentElement;

/** A controllable stand-in for the browser's media queries. */
function mockMedia(initial: Record<string, boolean>) {
  const state = { ...initial };
  const listeners = new Map<string, Set<() => void>>();
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return state[query] ?? false;
    },
    media: query,
    addEventListener: (_: string, fn: () => void) => {
      const set = listeners.get(query) ?? new Set();
      set.add(fn);
      listeners.set(query, set);
    },
    removeEventListener: (_: string, fn: () => void) => listeners.get(query)?.delete(fn),
  }));
  return {
    set(query: string, matches: boolean) {
      state[query] = matches;
      act(() => {
        for (const fn of listeners.get(query) ?? []) fn();
      });
    },
  };
}

const DARK = '(prefers-color-scheme: dark)';
const REDUCE = '(prefers-reduced-motion: reduce)';

beforeEach(() => {
  window.localStorage.clear();
  for (const attribute of ['data-theme', 'data-hand', 'data-motion'])
    root.removeAttribute(attribute);
  root.removeAttribute('style');
  document.head.querySelector('meta[name="theme-color"]')?.remove();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('applySettings', () => {
  const device = { dark: false, reduceMotion: false };

  it('sets the theme, the browser colour and the size variables', () => {
    applySettings(
      root,
      { ...DEFAULT_SETTINGS, theme: 'amoled', boardScale: 'compact', digitScale: 'large' },
      device,
    );
    expect(root.dataset.theme).toBe('amoled');
    expect(document.querySelector('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      THEMES.amoled.tokens['theme-color'],
    );
    expect(root.style.getPropertyValue('--board-scale')).toBe('0.88');
    expect(root.style.getPropertyValue('--digit-scale')).toBe('1.2');
  });

  it('follows the device for the system theme', () => {
    applySettings(root, DEFAULT_SETTINGS, { ...device, dark: true });
    expect(root.dataset.theme).toBe('dark');
    applySettings(root, DEFAULT_SETTINGS, { ...device, dark: false });
    expect(root.dataset.theme).toBe('light');
  });

  it('mirrors the layout for left-handed play', () => {
    applySettings(root, { ...DEFAULT_SETTINGS, leftHanded: true }, device);
    expect(root.dataset.hand).toBe('left');
    applySettings(root, DEFAULT_SETTINGS, device);
    expect(root.dataset.hand).toBe('right');
  });

  it('lets the motion setting override the device', () => {
    applySettings(root, DEFAULT_SETTINGS, { ...device, reduceMotion: true });
    expect(root.dataset.motion).toBe('reduce');
    applySettings(root, { ...DEFAULT_SETTINGS, motion: 'full' }, { ...device, reduceMotion: true });
    expect(root.dataset.motion).toBe('full');
    applySettings(root, { ...DEFAULT_SETTINGS, motion: 'reduce' }, device);
    expect(root.dataset.motion).toBe('reduce');
  });
});

function Harness() {
  useApplySettings();
  return <SettingsPage />;
}

function renderSettings() {
  return render(
    <MemoryRouter initialEntries={['/settings']}>
      <Harness />
    </MemoryRouter>,
  );
}

const themeSelect = () => screen.getByRole('combobox', { name: 'Theme' });
const chooseTheme = (value: string) => {
  fireEvent.change(themeSelect(), { target: { value } });
};

describe('the settings screen', () => {
  it('switches theme instantly and remembers it', () => {
    mockMedia({});
    renderSettings();
    expect(root.dataset.theme).toBe('light');
    chooseTheme('dark');
    expect(root.dataset.theme).toBe('dark');
    chooseTheme('amoled');
    expect(root.dataset.theme).toBe('amoled');
    expect(JSON.parse(window.localStorage.getItem('sudoku.settings') ?? '{}')).toMatchObject({
      version: 2,
      settings: { theme: 'amoled' },
    });
  });

  it('offers every theme', () => {
    mockMedia({});
    renderSettings();
    const names = within(themeSelect())
      .getAllByRole('option')
      .map((option) => option.getAttribute('value'));
    expect(names).toEqual(['system', 'light', 'dark', 'high-contrast', 'amoled']);
  });

  it('follows operating-system changes live in System mode, and not otherwise', () => {
    const media = mockMedia({ [DARK]: false });
    renderSettings();
    expect(themeSelect()).toHaveValue('system');
    expect(root.dataset.theme).toBe('light');
    media.set(DARK, true);
    expect(root.dataset.theme).toBe('dark');
    media.set(DARK, false);
    expect(root.dataset.theme).toBe('light');

    chooseTheme('light');
    media.set(DARK, true);
    expect(root.dataset.theme).toBe('light');
  });

  it('follows the device reduced-motion setting live unless overridden', () => {
    const media = mockMedia({ [REDUCE]: false });
    renderSettings();
    expect(root.dataset.motion).toBe('full');
    media.set(REDUCE, true);
    expect(root.dataset.motion).toBe('reduce');
    fireEvent.change(screen.getByLabelText('Motion'), { target: { value: 'full' } });
    expect(root.dataset.motion).toBe('full');
  });

  it('applies left-handed mode and the size options', () => {
    mockMedia({});
    renderSettings();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Left-handed layout' }));
    expect(root.dataset.hand).toBe('left');
    fireEvent.change(screen.getByLabelText('Board size'), { target: { value: 'compact' } });
    fireEvent.change(screen.getByLabelText('Digit size'), { target: { value: 'small' } });
    expect(root.style.getPropertyValue('--board-scale')).toBe('0.88');
    expect(root.style.getPropertyValue('--digit-scale')).toBe('0.85');
  });

  it('keeps the gameplay options here too', () => {
    mockMedia({});
    renderSettings();
    const strikes = screen.getByRole('checkbox', { name: /Three strikes/ });
    expect(strikes).not.toBeChecked();
    fireEvent.click(strikes);
    expect(strikes).toBeChecked();
    const stored = JSON.parse(window.localStorage.getItem('sudoku.settings') ?? '{}') as {
      settings: object;
    };
    expect(stored.settings).toMatchObject({ threeStrikes: true });
  });

  it('starts from stored settings after a reload', () => {
    mockMedia({});
    window.localStorage.setItem(
      'sudoku.settings',
      JSON.stringify({ version: 2, settings: { theme: 'high-contrast', leftHanded: true } }),
    );
    renderSettings();
    expect(root.dataset.theme).toBe('high-contrast');
    expect(root.dataset.hand).toBe('left');
    expect(themeSelect()).toHaveValue('high-contrast');
  });
});
