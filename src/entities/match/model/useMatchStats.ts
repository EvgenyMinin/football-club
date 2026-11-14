import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import type { TeamKey } from 'shared/api/database.types';

import {
  fetchMatchStats,
  upsertMatchStats,
  updateMatchStatus,
  type MatchStatsWithProfile,
} from '../api/statsApi';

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
    mutationFn: ({
      userId,
      team,
      goals,
      assists,
      own_goals,
    }: {
      userId: string;
      team: TeamKey;
      goals: number;
      assists: number;
      own_goals: number;
    }) => upsertMatchStats(matchId, userId, team, goals, assists, own_goals),

    // ОПТИМИСТИЧНОЕ ОБНОВЛЕНИЕ
    onMutate: async (newStat) => {
      await qc.cancelQueries({ queryKey: qkStats.stats(matchId) });
      const previousStats = qc.getQueryData<MatchStatsWithProfile[]>(qkStats.stats(matchId));

      qc.setQueryData<MatchStatsWithProfile[]>(qkStats.stats(matchId), (old = []) => {
        const existing = old.find((s) => s.user_id === newStat.userId);
        if (existing) {
          return old.map((s) => (s.user_id === newStat.userId ? { ...s, ...newStat } : s));
        } else {
          return [
            ...old,
            {
              match_id: matchId,
              user_id: newStat.userId,
              team: newStat.team,
              goals: newStat.goals,
              assists: newStat.assists,
              own_goals: newStat.own_goals,
              profile: null,
            },
          ];
        }
      });

      return { previousStats };
    },
    onError: (_err, _newStat, context) => {
      if (context?.previousStats) {
        qc.setQueryData(qkStats.stats(matchId), context.previousStats);
      }
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: qkStats.stats(matchId) });
    },
  });
};

// Теперь функция принимает ТОЛЬКО matchId
export const usePublishMatch = (matchId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (isPublished: boolean) => updateMatchStatus(matchId, isPublished),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['match'] }); // Обновляем всё, что связано с матчами
    },
  });
};
