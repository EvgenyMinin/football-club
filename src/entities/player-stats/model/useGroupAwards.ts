import { useQuery } from '@tanstack/react-query';

import { supabase } from 'shared/api/supabase';

export const useGroupAwards = (groupId: string) =>
  useQuery({
    queryKey: ['group', groupId, 'all-awards'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('monthly_awards')
        .select('user_id, award_type')
        .eq('group_id', groupId);
      if (error) throw error;
      return data || [];
    },
    enabled: !!groupId,
  });
