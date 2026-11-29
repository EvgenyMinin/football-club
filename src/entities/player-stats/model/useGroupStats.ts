import { useQuery } from '@tanstack/react-query';

import { qk } from 'shared/index';

import { fetchGroupPlayersStats } from '../api/playerStatsApi';

export const useGroupStats = (groupId: string, startDate?: string, endDate?: string) =>
  useQuery({
    queryKey: qk.group.stats(groupId, startDate, endDate),
    queryFn: () => fetchGroupPlayersStats(groupId, startDate, endDate),
    enabled: !!groupId,
  });
