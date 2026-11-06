import { useMutation, useQueryClient } from '@tanstack/react-query';

import { qk } from 'shared/api/queryKeys';
import { supabase } from 'shared/api/supabase';

export const useJoinGroup = () => {
  const qc = useQueryClient();

  return useMutation<string, Error, string>({
    mutationFn: async (code: string) => {
      const { data, error } = await supabase.rpc('join_group_by_code', {
        code,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.group.all });
    },
  });
};
