import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@sudoku/shared/limits';
import { useState } from 'react';
import type { SyntheticEvent } from 'react';
import { AccountError } from '../../../api/account';
import { reportFailure } from '../../../logic/reportFailure/reportFailure';
import styles from './PasswordForm.module.css';

export interface PasswordField {
  name: string;
  label: string;
  /** A new password is held to the length rule; a current one is only checked by the server. */
  isNew?: boolean;
}

interface PasswordFormProps {
  /** Whose passwords these are, for the password manager. */
  username: string;
  explanation: string;
  fields: readonly PasswordField[];
  submitLabel: string;
  onSubmit: (values: Record<string, string>) => Promise<void>;
  onCancel: () => void;
}

/** A step on the account screen that asks for the password before it does anything. */
export function PasswordForm({
  username,
  explanation,
  fields,
  submitLabel,
  onSubmit,
  onCancel,
}: PasswordFormProps) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    onSubmit(values).catch((failure: unknown) => {
      setBusy(false);
      if (failure instanceof AccountError) setError(failure.message);
      else {
        setError('That did not work. Try again.');
        reportFailure('change the account')(failure);
      }
    });
  };

  return (
    <form className={styles.form} onSubmit={submit}>
      <p className={styles.explanation}>{explanation}</p>
      <input type="hidden" name="username" autoComplete="username" value={username} readOnly />
      {fields.map(({ name, label, isNew }) => (
        <label key={name} className={styles.field}>
          <span>{label}</span>
          <input
            className={styles.input}
            type="password"
            name={name}
            autoComplete={isNew ? 'new-password' : 'current-password'}
            required
            minLength={isNew ? PASSWORD_MIN_LENGTH : undefined}
            maxLength={PASSWORD_MAX_LENGTH}
            value={values[name] ?? ''}
            onChange={(event) => {
              setValues({ ...values, [name]: event.target.value });
            }}
          />
        </label>
      ))}
      {error !== null && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <button type="submit" className={styles.submit} disabled={busy}>
        {busy ? 'Please wait…' : submitLabel}
      </button>
      <button type="button" className={styles.cancel} onClick={onCancel}>
        Cancel
      </button>
    </form>
  );
}
