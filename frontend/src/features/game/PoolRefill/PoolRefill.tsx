import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { fetchPuzzles } from '../../../api/api';
import { POOL_FULL_QUERY_KEY } from '../../../constants/queryKeys';
import { useOnline } from '../../../hooks/useOnline/useOnline';
import { reportFailure } from '../../../logic/reportFailure/reportFailure';
import { usePuzzlePool } from '../../persistence/pool/pool';
import { useRecordStore } from '../../persistence/records/records';
import { useGameStore } from '../../persistence/saved/saved';
import { refillPool } from '../logic/refillPool/refillPool';

/**
 * Keeps the puzzle pool stocked in the background: when the app opens, on moving between screens
 * and when the connection returns. Nothing waits for it. It renders nothing.
 */
export function PoolRefill() {
  const pool = usePuzzlePool();
  const records = useRecordStore();
  const gameStore = useGameStore();
  const queryClient = useQueryClient();
  const online = useOnline();
  const { pathname } = useLocation();
  const running = useRef(false);

  useEffect(() => {
    if (!online || running.current) return;
    running.current = true;
    refillPool({ pool, records, gameStore, fetchPuzzles })
      .then((stored) => {
        queryClient.setQueryData(POOL_FULL_QUERY_KEY, !stored);
      })
      .catch(reportFailure('fetch puzzles for offline play'))
      .finally(() => {
        running.current = false;
      });
  }, [pathname, online, pool, records, gameStore, queryClient]);

  return null;
}
