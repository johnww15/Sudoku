import { computeStats } from '@sudoku/shared';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { fetchStats } from '../../../api/games';
import { HISTORY_QUERY_KEY, RECORDS_QUERY_KEY } from '../../../constants/queryKeys';
import { reportFailure } from '../../../logic/reportFailure/reportFailure';
import { useAccount } from '../../account/useAccount/useAccount';
import { useRecordStore } from '../../persistence/records/records';
import { useSync } from '../SyncContext';

/**
 * The games and statistics to show: the account's when signed in and reachable, otherwise this
 * device's.
 */
export function useHistory() {
  const store = useRecordStore();
  const { flush } = useSync();
  const username = useAccount().user?.username;
  const local = useQuery({
    queryKey: RECORDS_QUERY_KEY,
    queryFn: () => store.list(),
    gcTime: 0,
  });
  const remote = useQuery({
    queryKey: [...HISTORY_QUERY_KEY, username],
    enabled: username !== undefined,
    retry: false,
    gcTime: 0,
    queryFn: async () => {
      // So that the game just finished is included.
      await flush(username ?? '').catch(reportFailure('send games to the account'));
      return fetchStats();
    },
  });

  const localStats = useMemo(() => computeStats(local.data ?? []), [local.data]);
  return {
    isPending: local.isPending || (username !== undefined && remote.isPending),
    games: remote.data?.games ?? local.data ?? [],
    stats: remote.data?.stats ?? localStats,
    /** `offline` is a signed-in player whose account could not be read. */
    source: remote.data ? 'account' : remote.isError ? 'offline' : 'device',
  } as const;
}
