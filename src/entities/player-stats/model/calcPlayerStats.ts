import type { MatchRow, PlayerMatchStatsRow } from 'shared/api/database.types';

import { calcMatchUtility } from './calcMatchUtility';

export interface PlayerStatSummary {
  userId: string;
  name: string;
  games: number;
  goals: number;
  assists: number;
  ownGoals: number;
  goalContributions: number;
  utility: number;
  wins: number;
  draws: number; // <-- Добавили
  losses: number; // <-- Добавили
  winRate: number;
  is_virtual: boolean;
}

export const calcPlayerStats = (
  members: { user_id: string; name: string; is_virtual: boolean }[],
  matches: MatchRow[],
  stats: PlayerMatchStatsRow[],
): PlayerStatSummary[] => {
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

  return members.map((member) => {
    const playerStats = stats.filter((s) => s.user_id === member.user_id);

    let games = 0;
    let goals = 0;
    let assists = 0;
    let ownGoals = 0;
    let utility = 0;
    let wins = 0;
    let draws = 0; // <--
    let losses = 0; // <--

    playerStats.forEach((s) => {
      const match = matches.find((m) => m.id === s.match_id);
      if (!match) return;

      games++;
      goals += s.goals;
      assists += s.assists;
      ownGoals += s.own_goals || 0;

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
      utility += calcMatchUtility(diff, s.goals, s.assists, s.own_goals);

      if (diff > 0) wins++;
      else if (diff === 0)
        draws++; // <--
      else losses++; // <--
    });

    const winRate = games > 0 ? Math.round((wins / games) * 100) : 0;

    return {
      userId: member.user_id,
      name: member.name,
      games,
      goals,
      assists,
      ownGoals,
      goalContributions: goals + assists,
      utility,
      wins,
      draws,
      losses,
      winRate,
      is_virtual: member.is_virtual,
    };
  });
};
