import { useQuery } from '@tanstack/react-query';

import { fetchGroupPlayersStats } from '../api/playerStatsApi';

import { calcPlayerStats } from './calcPlayerStats';

export const useGroupStats = (groupId: string) =>
  useQuery({
    queryKey: ['group', groupId, 'stats'],
    queryFn: async () => {
      const data = await fetchGroupPlayersStats(groupId);
      return calcPlayerStats(data.members, data.matches, data.stats);
    },
    enabled: !!groupId,
  });
