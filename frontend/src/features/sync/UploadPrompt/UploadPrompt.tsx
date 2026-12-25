import type { SaveGamesResponse } from '@sudoku/shared/responses';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { reportFailure } from '../../../logic/reportFailure/reportFailure';
import { useRecordStore } from '../../persistence/records/records';
import { useSync } from '../SyncContext';
import styles from './UploadPrompt.module.css';

const games = (count: number) => `${count} ${count === 1 ? 'game' : 'games'}`;

/** Offers to copy the games played on this device as a guest into the account. */
export function UploadPrompt({ username }: { username: string }) {
  const records = useRecordStore();
  const { outbox, flush } = useSync();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [result, setResult] = useState<SaveGamesResponse | null>(null);
  const [removed, setRemoved] = useState(false);

  const guest = useQuery({
    queryKey: ['guest-games', username],
    gcTime: 0,
    queryFn: async () => {
      const [all, state] = await Promise.all([records.list(), outbox.read()]);
      return all
        .map((record) => record.id)
        .filter((id) => !(id in state.pending) && !(id in state.done));
    },
  });

  const upload = (ids: readonly string[]) => {
    setBusy(true);
    setFailed(false);
    outbox
      .queue(ids, username)
      .then(() => flush(username))
      .then(setResult)
      .catch((error: unknown) => {
        setFailed(true);
        reportFailure('upload guest games')(error);
      })
      .finally(() => {
        setBusy(false);
      });
  };

  if (failed) {
    return (
      <p role="alert" className={styles.text}>
        Couldn&rsquo;t upload just now. The games are queued and will be sent when you&rsquo;re back
        online.
      </p>
    );
  }

  if (result) {
    const [first] = result.rejected;
    return (
      <div className={styles.prompt}>
        <p role="status" className={styles.text}>
          Uploaded {games(result.accepted.length)}.
          {first && ` ${games(result.rejected.length)} not accepted: ${first.reason}`}
        </p>
        {result.accepted.length > 0 && !removed && (
          <>
            <p className={styles.note}>
              The copies on this device are still here. Removing them also removes them from guest
              statistics.
            </p>
            <button
              type="button"
              className={styles.button}
              onClick={() => {
                records
                  .remove(result.accepted)
                  .then(() => {
                    setRemoved(true);
                  })
                  .catch(reportFailure('remove the uploaded games'));
              }}
            >
              Remove uploaded copies
            </button>
          </>
        )}
        {removed && <p className={styles.note}>Removed from this device.</p>}
      </div>
    );
  }

  const ids = guest.data ?? [];
  if (ids.length === 0) return null;
  return (
    <div className={styles.prompt}>
      <p className={styles.text}>{games(ids.length)} on this device not in your account.</p>
      <button
        type="button"
        className={styles.button}
        disabled={busy}
        onClick={() => {
          upload(ids);
        }}
      >
        {busy ? 'Uploading…' : 'Upload your guest progress'}
      </button>
    </div>
  );
}
