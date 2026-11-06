import { useQuery } from '@tanstack/react-query';

import { qk } from 'shared/api/queryKeys';

import { fetchGroups } from '../api/groupApi';

export const useGroups = () =>
  useQuery({
    queryKey: qk.group.list(),
    queryFn: fetchGroups,
    staleTime: 60_000,
  });
