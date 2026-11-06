import { useMutation } from '@tanstack/react-query';

import { supabase } from 'shared/api/supabase';

import type { SignInInput } from './schema';

export const useSignIn = () =>
  useMutation({
    mutationFn: async ({ email, password }: SignInInput) => {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      return data;
    },
  });
