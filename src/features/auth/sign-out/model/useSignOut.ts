import { useMutation, useQueryClient } from '@tanstack/react-query';

import { supabase } from 'shared/api/supabase';

export const useSignOut = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    },
    onSuccess: () => {
      qc.clear();
    },
  });
};
