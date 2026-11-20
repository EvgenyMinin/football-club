import { useQuery } from '@tanstack/react-query';

import { fetchPlayerAwards } from '../api/playerStatsApi';

export const usePlayerAwards = (groupId: string, userId: string) =>
  useQuery({
    queryKey: ['player', userId, 'awards'],
    queryFn: () => fetchPlayerAwards(groupId, userId),
    enabled: !!groupId && !!userId,
  });
