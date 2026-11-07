import type { MatchRow, PlayerMatchStatsRow } from 'shared/api/database.types';
import { supabase } from 'shared/api/supabase';

interface GroupStatsResponse {
  members: { user_id: string; name: string }[];
  matches: MatchRow[];
  stats: PlayerMatchStatsRow[];
}

export const fetchGroupPlayersStats = async (groupId: string): Promise<GroupStatsResponse> => {
  // 1. Получаем участников группы и их имена
  const { data: membersData, error: membersError } = await supabase
    .from('group_members')
    .select('user_id')
    .eq('group_id', groupId);

  if (membersError) throw membersError;
  if (!membersData || membersData.length === 0) return { members: [], matches: [], stats: [] };

  const userIds = membersData.map((m) => m.user_id);

  const { data: profiles, error: profilesError } = await supabase
    .from('profiles')
    .select('id, name')
    .in('id', userIds);

  if (profilesError) throw profilesError;

  const members = profiles?.map((p) => ({ user_id: p.id, name: p.name })) || [];

  // 2. Получаем все тренировки группы
  const { data: trainings, error: trainingsError } = await supabase
    .from('trainings')
    .select('id')
    .eq('group_id', groupId);

  if (trainingsError) throw trainingsError;
  if (!trainings || trainings.length === 0) return { members, matches: [], stats: [] };

  const trainingIds = trainings.map((t) => t.id);

  // 3. Получаем ВСЕ ОПУБЛИКОВАННЫЕ матчи этих тренировок
  const { data: matches, error: matchesError } = await supabase
    .from('matches')
    .select('*')
    .in('training_id', trainingIds)
    .eq('is_published', true);

  if (matchesError) throw matchesError;
  if (!matches || matches.length === 0) return { members, matches: [], stats: [] };

  const matchIds = matches.map((m) => m.id);

  // 4. Получаем статистику для всех этих матчей
  const { data: stats, error: statsError } = await supabase
    .from('player_match_stats')
    .select('*')
    .in('match_id', matchIds);

  if (statsError) throw statsError;

  return { members, matches, stats: stats || [] };
};
