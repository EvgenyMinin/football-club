import { useMutation } from '@tanstack/react-query';

import { supabase } from 'shared/api/supabase';

export const useResetPassword = () =>
  useMutation({
    mutationFn: async (email: string) => {
      const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
        // Ссылка, куда перейдет пользователь из письма
        redirectTo: `${window.location.origin}/update-password`,
      });
      if (error) throw error;
      return data;
    },
  });
