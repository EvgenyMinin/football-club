import type { SignupRow, SignupStatus } from 'shared/api/database.types';
import { supabase } from 'shared/api/supabase';

export const fetchSignups = async (trainingId: string): Promise<SignupRow[]> => {
  const { data, error } = await supabase
    .from('training_signups')
    .select('*')
    .eq('training_id', trainingId);

  if (error) throw error;
  return data ?? [];
};

export const upsertSignup = async (
  trainingId: string,
  userId: string,
  status: SignupStatus,
): Promise<SignupRow> => {
  const { data, error } = await supabase
    .from('training_signups')
    .upsert(
      { training_id: trainingId, user_id: userId, status },
      { onConflict: 'training_id,user_id' },
    )
    .select()
    .single();

  if (error) throw error;
  return data;
};
