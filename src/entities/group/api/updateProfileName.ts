import { supabase } from 'shared/index';

export const updateProfileName = async (userId: string, name: string): Promise<void> => {
  const { error } = await supabase.from('profiles').update({ name }).eq('id', userId);

  if (error) throw error;
};
