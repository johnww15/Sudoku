import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Snackbar } from '../../../components/Snackbar/Snackbar';
import { ROUTES } from '../../../constants/routes';
import { reportFailure } from '../../../logic/reportFailure/reportFailure';
import { markHintSeen, wasHintSeen } from '../install/install';
import { useInstall } from '../InstallContext';

/** A short pause, so the hint does not land on top of the screen while the player is still looking at it. */
export const HINT_DELAY_MS = 2000;

/**
 * Tells the player once that the app can be added to the home screen, and where the button is.
 * It only appears where something can be done about it (the browser offered the install dialog, or
 * it is an iPhone or iPad), and never again after it has been shown.
 */
export function InstallHint() {
  const { installed, canPrompt, ios, install } = useInstall();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const eligible = !installed && (canPrompt || ios);

  useEffect(() => {
    if (!eligible || wasHintSeen()) return;
    const timer = setTimeout(() => {
      markHintSeen();
      setOpen(true);
    }, HINT_DELAY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [eligible]);

  if (!open || !eligible) return null;
  const close = () => {
    setOpen(false);
  };
  return (
    <Snackbar
      message="You can add Sudoku to your home screen any time from Settings."
      actionLabel={canPrompt ? 'Install' : 'Settings'}
      onAction={() => {
        close();
        if (canPrompt) install().catch(reportFailure('show the install prompt'));
        else void navigate(ROUTES.settings);
      }}
      onClose={close}
    />
  );
}
