import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
} from '@sudoku/shared/limits';
import type { UserDto } from '@sudoku/shared/responses';
import { useState } from 'react';
import type { SubmitEvent } from 'react';
import { AccountError, logIn, register } from '../../../api/account';
import { reportFailure } from '../../../logic/reportFailure/reportFailure';
import styles from './AccountForm.module.css';

type Mode = 'login' | 'register';

const MODES: readonly { mode: Mode; label: string }[] = [
  { mode: 'login', label: 'Log in' },
  { mode: 'register', label: 'Create account' },
];

/** Logging in and creating an account: the same two fields, with different rules and warnings. */
export function AccountForm({ onSignedIn }: { onSignedIn: (user: UserDto | null) => void }) {
  const [mode, setMode] = useState<Mode>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const creating = mode === 'register';

  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    (creating ? register : logIn)({ username, password })
      .then(onSignedIn)
      .catch((failure: unknown) => {
        if (failure instanceof AccountError) setError(failure.message);
        else {
          setError('Something went wrong. Try again.');
          reportFailure('sign in')(failure);
        }
      })
      .finally(() => {
        setBusy(false);
      });
  };

  return (
    <form className={styles.form} onSubmit={onSubmit}>
      <div className={styles.modes} role="group" aria-label="What to do">
        {MODES.map((option) => (
          <button
            key={option.mode}
            type="button"
            className={styles.mode}
            aria-pressed={mode === option.mode}
            onClick={() => {
              setMode(option.mode);
              setError(null);
            }}
          >
            {option.label}
          </button>
        ))}
      </div>

      {creating && (
        <p className={styles.warning}>
          <strong>There is no password recovery.</strong> If you forget your password the account
          cannot be recovered, so save it in a password manager.
        </p>
      )}

      <label className={styles.field}>
        <span>Username</span>
        <input
          className={styles.input}
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          minLength={creating ? USERNAME_MIN_LENGTH : undefined}
          maxLength={USERNAME_MAX_LENGTH}
          pattern={creating ? '[A-Za-z0-9_]+' : undefined}
          value={username}
          onChange={(event) => {
            setUsername(event.target.value);
          }}
        />
      </label>

      <label className={styles.field}>
        <span>Password</span>
        <input
          className={styles.input}
          name="password"
          type={shown ? 'text' : 'password'}
          autoComplete={creating ? 'new-password' : 'current-password'}
          autoCapitalize="none"
          spellCheck={false}
          required
          minLength={creating ? PASSWORD_MIN_LENGTH : undefined}
          maxLength={PASSWORD_MAX_LENGTH}
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
          }}
        />
      </label>

      <label className={styles.reveal}>
        <input
          type="checkbox"
          className={styles.checkbox}
          checked={shown}
          onChange={(event) => {
            setShown(event.target.checked);
          }}
        />
        <span>Show password</span>
      </label>

      {creating && (
        <p className={styles.hint}>
          Username: {USERNAME_MIN_LENGTH}–{USERNAME_MAX_LENGTH} letters, numbers or _. Password: at
          least {PASSWORD_MIN_LENGTH} characters.
        </p>
      )}

      {error !== null && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      <button type="submit" className={styles.submit} disabled={busy}>
        {busy ? 'Please wait…' : creating ? 'Create account' : 'Log in'}
      </button>
    </form>
  );
}
