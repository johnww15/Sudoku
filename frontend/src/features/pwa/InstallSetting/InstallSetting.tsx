import { useState } from 'react';
import { Snackbar } from '../../../components/Snackbar/Snackbar';
import { reportFailure } from '../../../logic/reportFailure/reportFailure';
import { useInstall } from '../InstallContext';

const ADDED = 'Sudoku was added to your home screen.';
const CANCELLED = 'Install cancelled. You can try again from here any time.';
const IOS_STEPS = 'Tap the Share button in Safari, then choose Add to Home Screen.';
const NO_ONE_TAP =
  "This browser can't install the app with one tap. Open its menu and look for Install app or Add to Home Screen.";

interface InstallSettingProps {
  /** Class for the row, so the settings page lays it out like its other rows. */
  rowClassName: string;
  buttonClassName: string;
}

/**
 * The row on the settings screen that adds the app to the home screen. Where the browser has no
 * one-tap install it says so, and says what to do instead, rather than doing nothing.
 */
export function InstallSetting({ rowClassName, buttonClassName }: InstallSettingProps) {
  const { installed, canPrompt, ios, install } = useInstall();
  const [message, setMessage] = useState<string | null>(null);

  const onClick = () => {
    if (canPrompt) {
      install()
        .then((result) => {
          setMessage(result === 'accepted' ? ADDED : CANCELLED);
        })
        .catch(reportFailure('show the install prompt'));
    } else {
      setMessage(ios ? IOS_STEPS : NO_ONE_TAP);
    }
  };

  return (
    <>
      <div className={rowClassName}>
        <span>Add to home screen</span>
        <button type="button" className={buttonClassName} disabled={installed} onClick={onClick}>
          {installed ? 'Added' : 'Install'}
        </button>
      </div>
      {message !== null && (
        <Snackbar
          message={message}
          onClose={() => {
            setMessage(null);
          }}
        />
      )}
    </>
  );
}
