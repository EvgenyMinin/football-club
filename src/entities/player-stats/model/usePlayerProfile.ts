import { useQuery } from '@tanstack/react-query';

import { supabase } from 'shared/api/supabase';

import { fetchPlayerStatistics } from '../api/playerStatsApi';

export const usePlayerProfile = (groupId: string, userId: string) =>
  useQuery({
    queryKey: ['group', groupId, 'player', userId],
    queryFn: async () => {
      const [profile, statistics] = await Promise.all([
        supabase.from('profiles').select('name, avatar_url').eq('id', userId).single(),
        fetchPlayerStatistics(groupId, userId),
      ]);

      return {
        name: profile.data?.name || 'Игрок',
        avatar_url: profile.data?.avatar_url || null,
        statistics,
      };
    },
    enabled: !!groupId && !!userId,
  });
