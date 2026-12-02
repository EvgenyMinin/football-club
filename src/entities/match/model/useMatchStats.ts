import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import {
  fetchMatchStats,
  upsertMatchStats,
  updateMatchStatus,
  type MatchStatsWithProfile,
  type MatchStatUpdate,
} from '../api/statsApi';

import { clearMatchTimer } from './matchTimer';

export const qkStats = {
  stats: (matchId: string) => ['match', matchId, 'stats'] as const,
};

export const useMatchStats = (matchId: string) =>
  useQuery({
    queryKey: qkStats.stats(matchId),
    queryFn: () => fetchMatchStats(matchId),
    enabled: !!matchId,
  });

export const useUpdateStat = (matchId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (updates: MatchStatUpdate[]) => upsertMatchStats(matchId, updates),
    onMutate: async (updates) => {
      const key = qkStats.stats(matchId);
      await qc.cancelQueries({ queryKey: key });
      const previousStats = qc.getQueryData<MatchStatsWithProfile[]>(key);

      qc.setQueryData<MatchStatsWithProfile[]>(key, (old = []) => {
        const rows = new Map(old.map((row) => [row.user_id, row]));
        for (const { userId, ...stat } of updates) {
          rows.set(userId, {
            match_id: matchId,
            user_id: userId,
            profile: rows.get(userId)?.profile ?? null,
            ...stat,
          });
        }
        return [...rows.values()];
      });

      return { previousStats };
    },
    onError: (_error, _updates, context) => {
      qc.setQueryData(qkStats.stats(matchId), context?.previousStats ?? []);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: qkStats.stats(matchId) }),
  });
};

// Теперь функция принимает ТОЛЬКО matchId
export const usePublishMatch = (matchId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (isPublished: boolean) => updateMatchStatus(matchId, isPublished),
    onSuccess: (_, isPublished) => {
      if (isPublished) clearMatchTimer(matchId);
      qc.invalidateQueries({ queryKey: ['match'] }); // Обновляем всё, что связано с матчами
    },
  });
};
