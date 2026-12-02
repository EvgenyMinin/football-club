import { calcStandings } from 'entities/standings';

import type { MatchRow, PlayerMatchStatsRow, TrainingRow } from 'shared/api/database.types';

export const calcTrainingPlacementBonuses = (
  training: TrainingRow,
  matches: MatchRow[],
  stats: PlayerMatchStatsRow[],
) => {
  const bonuses = new Map<string, number>();
  if (!training.is_completed) return bonuses;

  const standings = calcStandings(training, matches, stats);
  const bonusByTeam = new Map(standings.slice(0, 2).map(({ key }, index) => [key, 2 - index]));
  const publishedMatches = new Map(
    matches.filter(({ is_published }) => is_published).map((match) => [match.id, match]),
  );

  for (const { match_id, user_id, team } of stats) {
    const match = publishedMatches.get(match_id);
    if (!match || (team !== match.team_a && team !== match.team_b)) continue;

    const bonus = bonusByTeam.get(team) ?? 0;
    bonuses.set(user_id, Math.max(bonuses.get(user_id) ?? 0, bonus));
  }

  return bonuses;
};
