import { useState } from 'react';
import { useNavigate } from 'react-router';
import { logOut } from '../../api/account';
import { ROUTES } from '../../constants/routes';
import { AccountForm } from '../../features/account/AccountForm/AccountForm';
import { useAccount } from '../../features/account/useAccount/useAccount';
import { UploadPrompt } from '../../features/sync/UploadPrompt/UploadPrompt';
import { reportFailure } from '../../logic/reportFailure/reportFailure';
import styles from './Account.module.css';

export function Account() {
  const navigate = useNavigate();
  const { user, isError, setUser } = useAccount();
  const [logOutFailed, setLogOutFailed] = useState(false);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <button type="button" className={styles.back} onClick={() => void navigate(ROUTES.home)}>
          Back
        </button>
        <h1 className={styles.title}>Account</h1>
      </header>

      {user ? (
        <div className={styles.signedIn}>
          <p className={styles.line}>
            Signed in as <strong>{user.username}</strong>
          </p>
          <p className={styles.note}>
            Games you finish while logged in are saved to your account. Achievements and settings
            stay on this device.
          </p>
          <UploadPrompt key={user.username} username={user.username} />
          {logOutFailed && (
            <p role="alert" className={styles.line}>
              Couldn&rsquo;t log out. Check your connection and try again.
            </p>
          )}
          <button
            type="button"
            className={styles.logOut}
            onClick={() => {
              setLogOutFailed(false);
              logOut()
                .then(setUser)
                .catch((error: unknown) => {
                  setLogOutFailed(true);
                  reportFailure('log out')(error);
                });
            }}
          >
            Log out
          </button>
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
