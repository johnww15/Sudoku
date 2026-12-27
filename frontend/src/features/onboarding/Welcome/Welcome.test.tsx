import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { Welcome } from './Welcome';

afterEach(cleanup);

const press = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name }));
};

test('walks through three steps and then closes', () => {
  const onClose = vi.fn();
  render(<Welcome onClose={onClose} />);
  expect(screen.getByText('1 of 3')).toBeInTheDocument();
  press('Next');
  press('Next');
  expect(screen.getByText('3 of 3')).toBeInTheDocument();
  press('Start playing');
  expect(onClose).toHaveBeenCalledOnce();
});

test('can be skipped', () => {
  const onClose = vi.fn();
  render(<Welcome onClose={onClose} />);
  press('Skip');
  expect(onClose).toHaveBeenCalledOnce();
});
