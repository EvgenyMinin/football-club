import type { PlayerMatchStatsRow, TeamKey } from 'shared/api/database.types';
import { supabase } from 'shared/api/supabase';

export type MatchStatsWithProfile = PlayerMatchStatsRow & {
  profile: { name: string } | null;
};

export const fetchMatchStats = async (matchId: string): Promise<MatchStatsWithProfile[]> => {
  const { data: stats, error: statsError } = await supabase
    .from('player_match_stats')
    .select('*')
    .eq('match_id', matchId);

  if (statsError) throw statsError;
  if (!stats || stats.length === 0) return [];

  const userIds = stats.map((s) => s.user_id);
  const { data: profiles, error: profilesError } = await supabase
    .from('profiles')
    .select('id, name')
    .in('id', userIds);

  if (profilesError) throw profilesError;

  const profileMap = new Map(profiles?.map((p) => [p.id, p]) || []);

  return stats.map((s) => ({
    ...s,
    profile: profileMap.get(s.user_id) || null,
  }));
};

export type MatchStatUpdate = {
  userId: string;
  team: TeamKey;
  goals: number;
  assists: number;
  own_goals: number;
};

export const upsertMatchStats = async (
  matchId: string,
  updates: MatchStatUpdate[],
): Promise<void> => {
  const { error } = await supabase.from('player_match_stats').upsert(
    updates.map(({ userId, ...stat }) => ({ match_id: matchId, user_id: userId, ...stat })),
    { onConflict: 'match_id,user_id' },
  );

  if (error) throw error;
};

export const updateMatchStatus = async (matchId: string, isPublished: boolean): Promise<void> => {
  const { error } = await supabase
    .from('matches')
    .update({ is_published: isPublished })
    .eq('id', matchId);

  if (error) throw error;
};

export const fetchTrainingStats = async (trainingId: string): Promise<PlayerMatchStatsRow[]> => {
  const { data: matches, error: matchesError } = await supabase
    .from('matches')
    .select('id')
    .eq('training_id', trainingId);

  if (matchesError) throw matchesError;
  if (!matches || matches.length === 0) return [];

  const matchIds = matches.map((m) => m.id);

  const { data: stats, error: statsError } = await supabase
    .from('player_match_stats')
    .select('*')
    .in('match_id', matchIds);

  if (statsError) throw statsError;
  return stats || [];
};

export const initializeMatchStats = async (
  matchId: string,
  teamAPlayers: string[],
  teamBPlayers: string[],
  teamA: TeamKey,
  teamB: TeamKey,
): Promise<void> => {
  const allPlayers = [
    ...teamAPlayers.map((id) => ({
      match_id: matchId,
      user_id: id,
      team: teamA,
      goals: 0,
      assists: 0,
      own_goals: 0,
    })),
    ...teamBPlayers.map((id) => ({
      match_id: matchId,
      user_id: id,
      team: teamB,
      goals: 0,
      assists: 0,
      own_goals: 0,
    })),
  ];

  if (allPlayers.length === 0) return;

  // onConflict: 'match_id,user_id' гарантирует, что если у игрока уже есть голы в этом матче, они не перезапишутся нулями
  const { error } = await supabase
    .from('player_match_stats')
    .upsert(allPlayers, { onConflict: 'match_id,user_id', ignoreDuplicates: true });

  if (error) throw error;
};
