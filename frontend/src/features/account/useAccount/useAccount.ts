import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { fetchMe } from '../../../api/account';
import { rememberAccount } from '../rememberedAccount';
import { ACCOUNT_QUERY_KEY } from '../../../constants/queryKeys';
import type { UserDto } from '@sudoku/shared/responses';

/**
 * Who is signed in: `undefined` until known (or if it cannot be found out), null for a guest.
 * `setUser` records the answer to logging in or out, so nothing needs to be asked again.
 */
export function useAccount() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ACCOUNT_QUERY_KEY,
    queryFn: async () => {
      const user = await fetchMe();
      rememberAccount(user?.username ?? null);
      return user;
    },
    retry: false,
  });
  const setUser = useCallback(
    (user: UserDto | null) => {
      rememberAccount(user?.username ?? null);
      queryClient.setQueryData(ACCOUNT_QUERY_KEY, user);
    },
    [queryClient],
  );
  return { user: query.data, isError: query.isError, setUser };
}
