import { useQuery } from '@tanstack/react-query';

import { qk } from 'shared/index';

import { fetchGroupPlayersStats } from '../api/playerStatsApi';

import { calcPlayerStats } from './calcPlayerStats';

export const useGroupStats = (
  groupId: string,
  startDate?: string, // ISO строка (YYYY-MM-DD)
  endDate?: string, // ISO строка (YYYY-MM-DD)
) =>
  useQuery({
    queryKey: qk.group.stats(groupId, startDate, endDate),
    queryFn: async () => {
      const data = await fetchGroupPlayersStats(groupId);

      // Фильтруем матчи по датам, если они переданы
      let filteredMatches = data.matches;
      if (startDate) {
        filteredMatches = filteredMatches.filter((m) => m.created_at >= startDate);
      }
      if (endDate) {
        // Чтобы включить последний день, добавляем 23:59:59
        filteredMatches = filteredMatches.filter((m) => m.created_at <= `${endDate} 23:59:59`);
      }

      // Оставляем только статистику для отфильтрованных матчей
      const matchIds = filteredMatches.map((m) => m.id);
      const filteredStats = data.stats.filter((s) => matchIds.includes(s.match_id));

      return calcPlayerStats(data.members, filteredMatches, filteredStats);
    },
    enabled: !!groupId,
  });
