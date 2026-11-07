import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import type { TeamKey } from 'shared/api/database.types';
import { qk } from 'shared/api/queryKeys';

import { fetchMatchStats, upsertMatchStats, updateMatchStatus } from '../api/statsApi';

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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qkStats.stats(matchId) });
    },
  });
};

export const usePublishMatch = (matchId: string, trainingId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (isPublished: boolean) => updateMatchStatus(matchId, isPublished),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.match.byTraining(trainingId) });
    },
  });
};
