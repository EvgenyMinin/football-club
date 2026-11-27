import type { MatchRow, PlayerMatchStatsRow } from 'shared/api/database.types';
import { supabase } from 'shared/api/supabase';

interface GroupStatsResponse {
  members: { user_id: string; name: string; is_virtual: boolean }[];
  matches: MatchRow[];
  stats: PlayerMatchStatsRow[];
}

export type PlayerAward = {
  month: string;
  award_type: 'top_wins' | 'top_scorer' | 'top_assister' | 'top_g_plus_a' | 'top_utility';
  value: number;
};

export interface PlayerMatchHistoryItem {
  matchId: string;
  date: string;
  trainingId: string;
  trainingTitle: string;
  team: string;
  teamName: string;
  opponentName: string;
  goals: number;
  assists: number;
  ownGoals: number;
  scoreFor: number;
  scoreAgainst: number;
  result: 'win' | 'draw' | 'loss';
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
    .select('id, name, is_virtual')
    .in('id', userIds);

  if (profilesError) throw profilesError;

  const members =
    profiles?.map((p) => ({ user_id: p.id, name: p.name, is_virtual: p.is_virtual })) || [];

  // 2. Получаем все сборы группы
  const { data: trainings, error: trainingsError } = await supabase
    .from('trainings')
    .select('id')
    .eq('group_id', groupId);

  if (trainingsError) throw trainingsError;
  if (!trainings || trainings.length === 0) return { members, matches: [], stats: [] };

  const trainingIds = trainings.map((t) => t.id);

  // 3. Получаем ВСЕ ОПУБЛИКОВАННЫЕ матчи этих сборов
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

export const fetchPlayerHistory = async (
  groupId: string,
  userId: string,
): Promise<PlayerMatchHistoryItem[]> => {
  // 1. Получаем все сборы группы
  const { data: trainings } = await supabase
    .from('trainings')
    .select('id, title, team_a_name, team_b_name, team_c_name, team_d_name')
    .eq('group_id', groupId);

  if (!trainings || trainings.length === 0) return [];

  const trainingIds = trainings.map((t) => t.id);

  // 2. Получаем опубликованные матчи
  const { data: matches, error: matchesError } = await supabase
    .from('matches')
    .select('*')
    .in('training_id', trainingIds)
    .eq('is_published', true);

  if (matchesError) throw matchesError;
  if (!matches || matches.length === 0) return [];

  const matchIds = matches.map((m) => m.id);

  // 3. Получаем всю статистику для этих матчей
  const { data: allStats, error: statsError } = await supabase
    .from('player_match_stats')
    .select('*')
    .in('match_id', matchIds);

  if (statsError) throw statsError;
  if (!allStats) return [];

  // 4. Фильтруем матчи, в которых участвовал наш игрок
  const playerMatches = matches.filter((m) =>
    allStats.some((s) => s.match_id === m.id && s.user_id === userId),
  );

  return (
    playerMatches
      .map((m): PlayerMatchHistoryItem | null => {
        // <-- Указываем возвращаемый тип или null
        const training = trainings.find((t) => t.id === m.training_id);
        const playerStat = allStats.find((s) => s.match_id === m.id && s.user_id === userId);

        // Безопасная проверка вместо !
        if (!playerStat) return null;

        const matchStats = allStats.filter((s) => s.match_id === m.id);

        // Считаем счёт
        const scoreA =
          matchStats.filter((s) => s.team === m.team_a).reduce((sum, s) => sum + s.goals, 0) +
          matchStats.filter((s) => s.team === m.team_b).reduce((sum, s) => sum + s.own_goals, 0);
        const scoreB =
          matchStats.filter((s) => s.team === m.team_b).reduce((sum, s) => sum + s.goals, 0) +
          matchStats.filter((s) => s.team === m.team_a).reduce((sum, s) => sum + s.own_goals, 0);

        const isTeamA = playerStat.team === m.team_a;
        const scoreFor = isTeamA ? scoreA : scoreB;
        const scoreAgainst = isTeamA ? scoreB : scoreA;

        const teamKey = playerStat.team.toLowerCase();
        const oppKey = isTeamA ? m.team_b.toLowerCase() : m.team_a.toLowerCase();

        // Достаем названия команд из сбора
        const teamName = training
          ? (training[`team_${teamKey}_name` as keyof typeof training] as string) ||
            `Команда ${playerStat.team}`
          : `Команда ${playerStat.team}`;
        const opponentName = training
          ? (training[`team_${oppKey}_name` as keyof typeof training] as string) ||
            `Команда ${isTeamA ? m.team_b : m.team_a}`
          : `Команда ${isTeamA ? m.team_b : m.team_a}`;

        // Явно типизируем результат
        let result: 'win' | 'draw' | 'loss' = 'draw';
        if (scoreFor > scoreAgainst) result = 'win';
        else if (scoreFor < scoreAgainst) result = 'loss';

        return {
          matchId: m.id,
          date: m.created_at,
          trainingId: m.training_id,
          trainingTitle: training?.title || '',
          team: playerStat.team,
          teamName,
          opponentName,
          goals: playerStat.goals,
          assists: playerStat.assists,
          ownGoals: playerStat.own_goals,
          scoreFor,
          scoreAgainst,
          result,
        };
      })
      // Отфильтровываем null-значения (TypeScript теперь знает, что это массив валидных объектов)
      .filter((item): item is PlayerMatchHistoryItem => item !== null)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  );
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
