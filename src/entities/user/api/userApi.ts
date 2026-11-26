import type { ProfileRow } from 'shared/api/database.types';
import { supabase } from 'shared/api/supabase';

export type MyProfile = Pick<ProfileRow, 'id' | 'name' | 'avatar_url'>;

export const fetchMe = async (): Promise<MyProfile | null> => {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('id, name, avatar_url')
    .eq('id', user.id)
    .single();

  if (error) throw error;
  return data;
};

export const logDonateClick = async (): Promise<void> => {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const { error } = await supabase.from('donate_clicks').insert({ user_id: user.id });

  if (error) {
    console.error('Ошибка логирования клика доната:', error);
  }
};
