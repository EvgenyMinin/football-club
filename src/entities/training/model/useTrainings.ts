import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { qk } from 'shared/api/queryKeys';

import { fetchTrainingHistory, fetchTrainings } from '../api/trainingApi';

export const useTrainings = (groupId: string, upcomingFrom?: string) =>
  useQuery({
    queryKey: upcomingFrom
      ? [...qk.training.byGroup(groupId), 'upcoming', upcomingFrom]
      : qk.training.byGroup(groupId),
    queryFn: () => fetchTrainings(groupId, upcomingFrom),
    enabled: !!groupId,
  });

export const useTrainingHistory = (groupId: string, before: string, enabled: boolean) =>
  useInfiniteQuery({
    queryKey: [...qk.training.byGroup(groupId), 'history', before],
    enabled: Boolean(groupId) && enabled,
    initialPageParam: null as { date: string; id: string } | null,
    queryFn: ({ pageParam }) => fetchTrainingHistory(groupId, before, pageParam),
    getNextPageParam: (page) => page.nextCursor,
  });
