import { supabase } from 'shared/api/supabase';

export type MvpVote = {
  training_id: string;
  voter_id: string;
  candidate_id: string;
};

export const fetchMvpVotes = async (trainingId: string, voterId?: string): Promise<MvpVote[]> => {
  const query = supabase
    .from('training_mvp_votes')
    .select('training_id, voter_id, candidate_id')
    .eq('training_id', trainingId);

  if (voterId) query.eq('voter_id', voterId);
  const { data, error } = await query;

  if (error) throw error;
  return data || [];
};

export const castMvpVote = async (trainingId: string, candidateId: string): Promise<void> => {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Не авторизован');

  const { error } = await supabase.from('training_mvp_votes').insert({
    training_id: trainingId,
    voter_id: user.id,
    candidate_id: candidateId,
  });

  if (error) throw error;
};
