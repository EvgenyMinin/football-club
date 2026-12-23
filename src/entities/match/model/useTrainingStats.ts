import { useQueries, type UseQueryResult } from '@tanstack/react-query';

import type { PlayerMatchStatsRow } from 'shared/api/database.types';

import { useMatches } from './useMatches';
import { matchStatsQuery } from './useMatchStats';

const combineStats = (results: UseQueryResult<PlayerMatchStatsRow[]>[]) => ({
  // An unavailable match must not count as a scoreless draw.
  data: results.some((result) => !result.data)
    ? undefined
    : results.flatMap((result) => result.data ?? []),
  isLoading: results.some((result) => result.isLoading),
  isError: results.some((result) => result.isError),
});

export function useTrainingStats(trainingId: string) {
  const matches = useMatches(trainingId);
  const stats = useQueries({
    queries: (matches.data ?? []).map(matchStatsQuery),
    combine: combineStats,
  });
  return {
    data: matches.data ? stats.data : undefined,
    isLoading: matches.isLoading || stats.isLoading,
    isError: matches.isError || stats.isError,
  };
}
