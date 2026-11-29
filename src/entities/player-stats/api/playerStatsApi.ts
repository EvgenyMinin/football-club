import { supabase } from 'shared/api/supabase';

import type { PlayerStatSummary } from '../model/calcPlayerStats';

export interface PlayerFormPoint {
  date: string;
  goals: number;
  assists: number;
  utility: number;
  matches: number;
}

interface PlayerStatistics {
  games: number;
  goals: number;
  assists: number;
  ownGoals: number;
  wins: number;
  utility: number;
  form: PlayerFormPoint[];
  recentResults: { matchId: string; result: 'win' | 'draw' | 'loss' }[];
}

export const fetchGroupPlayersStats = async (
  groupId: string,
  startDate?: string,
  endDate?: string,
) => {
  const { data, error } = await supabase.rpc('get_group_player_statistics', {
    p_group_id: groupId,
    p_start_date: startDate,
    p_end_date: endDate,
  });

  if (error) throw error;
  return (data ?? []) as unknown as PlayerStatSummary[];
};

export const fetchPlayerStatistics = async (groupId: string, userId: string) => {
  const { data, error } = await supabase.rpc('get_player_statistics', {
    p_group_id: groupId,
    p_user_id: userId,
  });

  if (error) throw error;
  return data as unknown as PlayerStatistics;
};

export type PlayerAward = {
  month: string;
  award_type: 'top_wins' | 'top_scorer' | 'top_assister' | 'top_g_plus_a' | 'top_utility';
  value: number;
};

export const fetchPlayerAwards = async (
  groupId: string,
  userId: string,
): Promise<PlayerAward[]> => {
  const { data, error } = await supabase
    .from('monthly_awards')
    .select('month, award_type, value')
    .eq('group_id', groupId)
    .eq('user_id', userId)
    .order('month', { ascending: false });

  if (error) throw error;
  return data || [];
};
