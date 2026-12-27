import { useState } from 'react';
import { useLocation } from 'react-router';
import { ROUTES } from '../../../constants/routes';
import { Welcome } from '../Welcome/Welcome';

export const WELCOMED_KEY = 'sudoku.welcomed';

function welcomed(): boolean {
  try {
    return window.localStorage.getItem(WELCOMED_KEY) !== null;
  } catch {
    // Without storage it could not be remembered, so it would greet every visit.
    return true;
  }
}

/** The introduction, the first time the home screen is opened on a device. */
export function FirstRun() {
  const [seen, setSeen] = useState(welcomed);
  const { pathname } = useLocation();
  if (seen || pathname !== ROUTES.home) return null;
  return (
    <Welcome
      onClose={() => {
        try {
          window.localStorage.setItem(WELCOMED_KEY, '1');
        } catch {
          // Storage is full; it will be shown again next time.
        }
        setSeen(true);
      }}
    />
  );
}
