import { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  changePassword,
  deleteAccount,
  EXPORT_URL,
  logOut,
  logOutEverywhere,
} from '../../api/account';
import { ROUTES } from '../../constants/routes';
import { AccountForm } from '../../features/account/AccountForm/AccountForm';
import { PasswordForm } from '../../features/account/PasswordForm/PasswordForm';
import { useAccount } from '../../features/account/useAccount/useAccount';
import { waitingFor } from '../../features/sync/outbox/outbox';
import { useSync } from '../../features/sync/SyncContext';
import { UploadPrompt } from '../../features/sync/UploadPrompt/UploadPrompt';
import { reportFailure } from '../../logic/reportFailure/reportFailure';
import styles from './Account.module.css';

export function Account() {
  const navigate = useNavigate();
  const { user, isError, setUser } = useAccount();
  const [logOutFailed, setLogOutFailed] = useState(false);
  /** The menu, or the step that has taken its place. */
  const [step, setStep] = useState<'menu' | 'password' | 'delete'>('menu');
  const [done, setDone] = useState<string | null>(null);
  const { outbox } = useSync();

  const toMenu = () => {
    setStep('menu');
  };
  const savePassword = async (values: Record<string, string>) => {
    setUser(
      await changePassword({
        currentPassword: values.current ?? '',
        newPassword: values.next ?? '',
      }),
    );
    setDone('Password changed. Your other devices have been logged out.');
    toMenu();
  };
  const remove = async (username: string, password: string) => {
    await deleteAccount(password);
    // Games still waiting to be sent stay on this device only: whoever takes the name next must
    // not be sent them.
    await outbox.settle(waitingFor(await outbox.read(), username), username);
    setDone('Your account was deleted. Games on this device are still here.');
    toMenu();
    setUser(null);
  };

  const end = (session: typeof logOut) => {
    setLogOutFailed(false);
    session()
      .then(setUser)
      .catch((error: unknown) => {
        setLogOutFailed(true);
        reportFailure('log out')(error);
      });
  };

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <button type="button" className={styles.back} onClick={() => void navigate(ROUTES.home)}>
          Back
        </button>
        <h1 className={styles.title}>Account</h1>
      </header>

      {done !== null && (
        <p role="status" className={styles.line}>
          {done}
        </p>
      )}

      {user && step === 'password' ? (
        <PasswordForm
          username={user.username}
          explanation="Changing it logs you out everywhere else. There is no password recovery."
          fields={[
            { name: 'current', label: 'Current password' },
            { name: 'next', label: 'New password', isNew: true },
          ]}
          submitLabel="Change password"
          onSubmit={savePassword}
          onCancel={toMenu}
        />
      ) : user && step === 'delete' ? (
        <PasswordForm
          username={user.username}
          explanation="This permanently deletes your account, its games and achievements. It cannot be undone. Games on this device are kept."
          fields={[{ name: 'password', label: 'Password' }]}
          submitLabel="Delete my account"
          onSubmit={(values) => remove(user.username, values.password ?? '')}
          onCancel={toMenu}
        />
      ) : user ? (
        <div className={styles.signedIn}>
          <p className={styles.line}>
            Signed in as <strong>{user.username}</strong>
          </p>
          <p className={styles.note}>
            Your games, achievements and settings are saved to your account while you are logged in.
          </p>
          <UploadPrompt key={user.username} username={user.username} />
          {logOutFailed && (
            <p role="alert" className={styles.line}>
              Couldn&rsquo;t log out. Check your connection and try again.
            </p>
          )}
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.action}
              onClick={() => {
                setDone(null);
                setStep('password');
              }}
            >
              Change password
            </button>
            <a className={styles.action} href={EXPORT_URL} download>
              Export my data
            </a>
            <button
              type="button"
              className={styles.action}
              onClick={() => {
                end(logOut);
              }}
            >
              Log out
            </button>
            <button
              type="button"
              className={styles.action}
              onClick={() => {
                end(logOutEverywhere);
              }}
            >
              Log out everywhere
            </button>
            <button
              type="button"
              className={styles.danger}
              onClick={() => {
                setDone(null);
                setStep('delete');
              }}
            >
              Delete account
            </button>
          </div>
        </div>
      ) : user === null || isError ? (
        <>
          <p className={styles.note}>An account is optional. You can play without one.</p>
          <AccountForm onSignedIn={setUser} />
        </>
      ) : null}
    </main>
  );
}
