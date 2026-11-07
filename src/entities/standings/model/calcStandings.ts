import type {
  MatchRow,
  PlayerMatchStatsRow,
  TeamKey,
  TrainingRow,
} from 'shared/api/database.types';

export interface TeamStanding {
  key: TeamKey;
  name: string;
  played: number; // Игры
  won: number; // Победы
  drawn: number; // Ничьи
  lost: number; // Поражения
  goalsFor: number; // Забитые (ГЗ)
  goalsAgainst: number; // Пропущенные (ГП)
  goalDiff: number; // Разница (РГ)
  points: number; // Очки (О)
}

export const calcStandings = (
  training: TrainingRow,
  matches: MatchRow[],
  stats: PlayerMatchStatsRow[],
): TeamStanding[] => {
  const allTeams: TeamKey[] = ['A', 'B', 'C', 'D'];
  const activeTeams = allTeams.slice(0, training.team_count);

  const standingsMap = new Map<TeamKey, TeamStanding>();

  // Инициализируем таблицу
  activeTeams.forEach((t) => {
    const nameKey = `team_${t.toLowerCase()}_name` as keyof TrainingRow;
    standingsMap.set(t, {
      key: t,
      name: (training[nameKey] as string) || `Команда ${t}`,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDiff: 0,
      points: 0,
    });
  });

  // Берем только опубликованные матчи
  const publishedMatches = matches.filter((m) => m.is_published);

  publishedMatches.forEach((match) => {
    const matchStats = stats.filter((s) => s.match_id === match.id);

    // Считаем голы команд (с учетом автоголов)
    const scoreA =
      matchStats.filter((s) => s.team === match.team_a).reduce((sum, s) => sum + s.goals, 0) +
      matchStats
        .filter((s) => s.team === match.team_b)
        .reduce((sum, s) => sum + (s.own_goals || 0), 0);

    const scoreB =
      matchStats.filter((s) => s.team === match.team_b).reduce((sum, s) => sum + s.goals, 0) +
      matchStats
        .filter((s) => s.team === match.team_a)
        .reduce((sum, s) => sum + (s.own_goals || 0), 0);

    const teamA = standingsMap.get(match.team_a);
    const teamB = standingsMap.get(match.team_b);

    if (!teamA || !teamB) return;

    // Обновляем игры и голы
    teamA.played++;
    teamB.played++;
    teamA.goalsFor += scoreA;
    teamA.goalsAgainst += scoreB;
    teamB.goalsFor += scoreB;
    teamB.goalsAgainst += scoreA;

    // Считаем очки
    if (scoreA > scoreB) {
      teamA.won++;
      teamA.points += 3;
      teamB.lost++;
    } else if (scoreA < scoreB) {
      teamB.won++;
      teamB.points += 3;
      teamA.lost++;
    } else {
      teamA.drawn++;
      teamA.points += 1;
      teamB.drawn++;
      teamB.points += 1;
    }
  });

  // Считаем разницу и сортируем
  const result = Array.from(standingsMap.values());
  result.forEach((t) => (t.goalDiff = t.goalsFor - t.goalsAgainst));

  return result.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
    return b.goalsFor - a.goalsFor;
  });
};
