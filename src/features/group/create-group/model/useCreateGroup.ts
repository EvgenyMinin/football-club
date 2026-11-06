import { useMutation, useQueryClient } from '@tanstack/react-query';

import { qk } from 'shared/api/queryKeys';
import { supabase } from 'shared/api/supabase';

export interface CreatedGroup {
  id: string;
  name: string;
  invite_code: string;
}

export const useCreateGroup = () => {
  const qc = useQueryClient();

  return useMutation<CreatedGroup, Error, string>({
    mutationFn: async (name: string) => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Не авторизован');

      const { data, error } = await supabase
        .from('groups')
        .insert({ name, created_by: user.id })
        .select('id, name, invite_code')
        .single();

      if (error) throw error;
      return data as CreatedGroup;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.group.all });
    },
  });
};
