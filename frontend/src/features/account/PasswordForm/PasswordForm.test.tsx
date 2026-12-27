import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { AccountError } from '../../../api/account';
import { PasswordForm } from './PasswordForm';

afterEach(cleanup);

function setup(onSubmit: (values: Record<string, string>) => Promise<void>) {
  const onCancel = vi.fn();
  render(
    <PasswordForm
      username="player_one"
      explanation="Enter your password."
      fields={[{ name: 'password', label: 'Password' }]}
      submitLabel="Delete my account"
      onSubmit={onSubmit}
      onCancel={onCancel}
    />,
  );
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret phrase' } });
  fireEvent.click(screen.getByRole('button', { name: 'Delete my account' }));
  return { onCancel };
}

test('sends what was typed', () => {
  const onSubmit = vi.fn(() => Promise.resolve());
  setup(onSubmit);
  expect(onSubmit).toHaveBeenCalledWith({ password: 'secret phrase' });
});

test('shows why the server refused, and lets the player leave', async () => {
  const { onCancel } = setup(() => Promise.reject(new AccountError('Wrong password.')));
  expect(await screen.findByRole('alert')).toHaveTextContent('Wrong password.');
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onCancel).toHaveBeenCalled();
});
