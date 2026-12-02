import type { MatchInsert, MatchRow, MatchTeam } from 'shared/api/database.types';
import { supabase } from 'shared/api/supabase';

export const fetchMatches = async (trainingId: string): Promise<MatchRow[]> => {
  const { data, error } = await supabase
    .from('matches')
    .select('*')
    .eq('training_id', trainingId)
    .order('round', { ascending: true })
    .order('match_order', { ascending: true })
    .order('created_at', { ascending: true })
    .order('id', { ascending: true });

  if (error) throw error;
  return data ?? [];
};

export const createMatch = async (
  trainingId: string,
  teamA: MatchTeam,
  teamB: MatchTeam,
): Promise<void> => {
  const { error } = await supabase.from('matches').insert({
    training_id: trainingId,
    team_a: teamA,
    team_b: teamB,
    is_published: false,
    round: 99,
  });

  if (error) throw error;
};

export const deleteMatch = async (matchId: string): Promise<void> => {
  const { error } = await supabase.from('matches').delete().eq('id', matchId);
  if (error) throw error;
};

export const createMatchesBulk = async (matches: MatchInsert[]): Promise<void> => {
  if (!matches.length) return;

  const { error } = await supabase.from('matches').insert(matches);
  if (error) throw error;
};
