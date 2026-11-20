import { useQuery } from '@tanstack/react-query';

import { supabase } from 'shared/api/supabase';

import { fetchPlayerHistory } from '../api/playerStatsApi';

export const usePlayerProfile = (groupId: string, userId: string) =>
  useQuery({
    queryKey: ['group', groupId, 'player', userId],
    queryFn: async () => {
      // 1. Получаем имя и аватарку
      const { data: profile } = await supabase
        .from('profiles')
        .select('name, avatar_url')
        .eq('id', userId)
        .single();

      // 2. Получаем историю матчей
      const history = await fetchPlayerHistory(groupId, userId);

      return {
        name: profile?.name || 'Игрок',
        avatar_url: profile?.avatar_url || null,
        history,
      };
    },
    enabled: !!groupId && !!userId,
  });
