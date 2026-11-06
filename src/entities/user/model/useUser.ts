import { useQuery } from '@tanstack/react-query';

import { qk } from 'shared/api/queryKeys';

import { fetchMe } from '../api/userApi';

export const useUser = (userId?: string) =>
  useQuery({
    queryKey: qk.user.me(),
    queryFn: fetchMe,
    enabled: !!userId,
    staleTime: 5 * 60_000,
  });
