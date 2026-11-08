import type { MatchRow, PlayerMatchStatsRow } from 'shared/api/database.types';

export interface PlayerStatSummary {
  userId: string;
  name: string;
  games: number;
  goals: number;
  assists: number;
  ownGoals: number; // <-- Добавили
  goalContributions: number; // <-- Добавили (Гол + Пас)
  utility: number;
  wins: number;
  winRate: number;
}

export const calcPlayerStats = (
  members: { user_id: string; name: string }[],
  matches: MatchRow[],
  stats: PlayerMatchStatsRow[],
): PlayerStatSummary[] => {
  // 1. Заранее считаем счёт каждого матча (с учетом автоголов)
  const matchScores = new Map<string, { a: number; b: number }>();

  matches.forEach((m) => {
    const matchStats = stats.filter((s) => s.match_id === m.id);
    const scoreA =
      matchStats.filter((s) => s.team === m.team_a).reduce((sum, s) => sum + s.goals, 0) +
      matchStats.filter((s) => s.team === m.team_b).reduce((sum, s) => sum + (s.own_goals || 0), 0);
    const scoreB =
      matchStats.filter((s) => s.team === m.team_b).reduce((sum, s) => sum + s.goals, 0) +
      matchStats.filter((s) => s.team === m.team_a).reduce((sum, s) => sum + (s.own_goals || 0), 0);
    matchScores.set(m.id, { a: scoreA, b: scoreB });
  });

  // 2. Считаем стату для каждого игрока
  return members.map((member) => {
    const playerStats = stats.filter((s) => s.user_id === member.user_id);

    let games = 0;
    let goals = 0;
    let assists = 0;
    let ownGoals = 0; // <-- Счетчик автоголов
    let utility = 0;
    let wins = 0;

    playerStats.forEach((s) => {
      const match = matches.find((m) => m.id === s.match_id);
      if (!match) return;

      games++;
      goals += s.goals;
      assists += s.assists;
      ownGoals += s.own_goals || 0; // <-- Суммируем

      const score = matchScores.get(match.id) || { a: 0, b: 0 };
      let teamGoals = 0;
      let oppGoals = 0;

      if (s.team === match.team_a) {
        teamGoals = score.a;
        oppGoals = score.b;
      } else if (s.team === match.team_b) {
        teamGoals = score.b;
        oppGoals = score.a;
      }

      const diff = teamGoals - oppGoals;

      // Полезность = разница мячей + голы + передачи - автоголы
      utility += diff + s.goals + s.assists - (s.own_goals || 0);

      if (diff > 0) wins++;
    });

    const winRate = games > 0 ? Math.round((wins / games) * 100) : 0;

    return {
      userId: member.user_id,
      name: member.name,
      games,
      goals,
      assists,
      ownGoals, // <-- Возвращаем
      goalContributions: goals + assists, // <-- Считаем Г+П
      utility,
      wins,
      winRate,
    };
  });
};
