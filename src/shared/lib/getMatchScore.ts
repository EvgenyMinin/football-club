import type { MatchRow, PlayerMatchStatsRow } from 'shared/api/database.types';

export function getMatchScore(match: MatchRow, stats: PlayerMatchStatsRow[]) {
  let scoreA = 0;
  let scoreB = 0;
  for (const row of stats) {
    if (row.match_id !== match.id) continue;
    if (row.team === match.team_a) {
      scoreA += row.goals;
      scoreB += row.own_goals ?? 0;
    } else if (row.team === match.team_b) {
      scoreB += row.goals;
      scoreA += row.own_goals ?? 0;
    }
  }
  return { scoreA, scoreB };
}
