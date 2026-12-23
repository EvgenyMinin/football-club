import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { MatchRow, PlayerMatchStatsRow } from 'shared/api/database.types';
import { qk } from 'shared/api/queryKeys';

import {
  adjustMatchStats,
  fetchMatchStats,
  fetchPlayerNames,
  type MatchStatChange,
  updateMatchStatus,
} from '../api/statsApi';

import { clearMatchTimer } from './matchTimer';

export const matchStatsQuery = (match: MatchRow) => ({
  queryKey: qk.match.byMatch(match.training_id, match.id),
  queryFn: () => fetchMatchStats(match.id),
});

export function useMatchStats(match: MatchRow, rosterIds: string[] | undefined) {
  const stats = useQuery(matchStatsQuery(match));
  // A player can be removed from the roster after playing a match.
  const missingIds = rosterIds
    ? (stats.data ?? [])
        .map((s) => s.user_id)
        .filter((id) => !rosterIds.includes(id))
        .sort()
    : [];
  const names = useQuery({
    queryKey: ['match', 'names', ...missingIds],
    queryFn: () => fetchPlayerNames(missingIds),
    enabled: missingIds.length > 0,
  });
  return { ...stats, missingNames: names.data };
}

type StatRequest = { requestId: string; changes: MatchStatChange[] };

export const useUpdateStat = ({ id: matchId, training_id: trainingId }: MatchRow) => {
  const qc = useQueryClient();
  const key = qk.match.byMatch(trainingId, matchId);
  return useMutation({
    mutationFn: ({ requestId, changes }: StatRequest) =>
      adjustMatchStats(matchId, requestId, changes),
    retry: (count, error) => count < 1 && (!('code' in error) || !error.code),
    onMutate: async ({ changes }) => {
      await qc.cancelQueries({ queryKey: key });
      const previousStats = qc.getQueryData<PlayerMatchStatsRow[]>(key);
      qc.setQueryData<PlayerMatchStatsRow[]>(key, (old = []) => {
        const rows = new Map(old.map((row) => [row.user_id, row]));
        for (const { user_id, team, field, delta } of changes) {
          const row = rows.get(user_id) ?? {
            match_id: matchId,
            user_id,
            team,
            goals: 0,
            assists: 0,
            own_goals: 0,
          };
          rows.set(user_id, { ...row, [field]: Math.max(0, row[field] + delta) });
        }
        return [...rows.values()];
      });
      return { previousStats };
    },
    onError: (_error, _request, context) => {
      qc.setQueryData(key, context?.previousStats ?? []);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
};

export const usePublishMatch = ({ id: matchId, training_id: trainingId }: MatchRow) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (isPublished: boolean) => updateMatchStatus(matchId, isPublished),
    onSuccess: (_, isPublished) => {
      if (isPublished) clearMatchTimer(matchId);
      qc.invalidateQueries({ queryKey: qk.match.byTraining(trainingId) });
    },
  });
};
