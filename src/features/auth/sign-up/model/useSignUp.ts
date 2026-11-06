import { useMutation } from '@tanstack/react-query';

import { supabase } from 'shared/api/supabase';

import type { SignUpInput } from './schema';

export const useSignUp = () =>
  useMutation({
    mutationFn: async ({ email, password, name }: SignUpInput) => {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name } },
      });
      if (error) throw error;
      return data;
    },
  });
