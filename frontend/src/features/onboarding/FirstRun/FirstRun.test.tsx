import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { FirstRun } from './FirstRun';

beforeEach(() => {
  window.localStorage.clear();
});
afterEach(cleanup);

const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <FirstRun />
    </MemoryRouter>,
  );

test('greets a new player once', () => {
  open('/');
  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  cleanup();
  open('/');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('leaves a direct link to another screen alone', () => {
  open('/stats');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
