import { useQuery } from '@tanstack/react-query';

import { supabase } from 'shared/api/supabase';

import { fetchPlayerHistory } from '../api/playerStatsApi';

export const usePlayerProfile = (groupId: string, userId: string) =>
  useQuery({
    queryKey: ['group', groupId, 'player', userId],
    queryFn: async () => {
      // 1. Получаем имя игрока
      const { data: profile } = await supabase
        .from('profiles')
        .select('name')
        .eq('id', userId)
        .single();

      // 2. Получаем историю матчей
      const history = await fetchPlayerHistory(groupId, userId);

      return {
        name: profile?.name || 'Игрок',
        history,
      };
    },
    enabled: !!groupId && !!userId,
  });
