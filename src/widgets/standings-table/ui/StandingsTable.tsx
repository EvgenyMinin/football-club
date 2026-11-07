import { calcStandings } from 'entities/standings';

import type { MatchRow, PlayerMatchStatsRow, TrainingRow } from 'shared/api/database.types';

export const StandingsTable = ({
  training,
  matches,
  stats,
}: {
  training: TrainingRow;
  matches: MatchRow[];
  stats: PlayerMatchStatsRow[];
}) => {
  const standings = calcStandings(training, matches, stats);

  // Проверяем, есть ли хотя бы один опубликованный матч
  const hasPublishedMatches = matches.some((m) => m.is_published);

  if (!hasPublishedMatches) {
    return null; // Или можно вернуть плашку "Нет сыгранных матчей"
  }

  return (
    <div className="space-y-4 border-t border-slate-800 pt-8">
      <h2 className="text-xl font-bold text-slate-100">Турнирная таблица</h2>

      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900">
        <table className="w-full text-left text-sm text-slate-300">
          <thead className="bg-slate-950/50 text-xs text-slate-400 uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">Команда</th>
              <th className="px-2 py-3 text-center font-medium" title="Игры">
                И
              </th>
              <th className="px-2 py-3 text-center font-medium" title="Победы">
                В
              </th>
              <th className="px-2 py-3 text-center font-medium" title="Ничьи">
                Н
              </th>
              <th className="px-2 py-3 text-center font-medium" title="Поражения">
                П
              </th>
              <th className="px-2 py-3 text-center font-medium" title="Голы забитые">
                ГЗ
              </th>
              <th className="px-2 py-3 text-center font-medium" title="Голы пропущенные">
                ГП
              </th>
              <th className="px-2 py-3 text-center font-medium" title="Разница голов">
                РГ
              </th>
              <th className="px-4 py-3 text-center font-bold text-slate-200" title="Очки">
                О
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/50">
            {standings.map((team, index) => (
              <tr key={team.key} className="hover:bg-slate-800/20">
                <td className="flex items-center gap-2 px-4 py-3 font-medium text-slate-200">
                  <span className="flex h-5 w-5 items-center justify-center rounded bg-slate-800 text-xs text-slate-400">
                    {index + 1}
                  </span>
                  {team.name}
                </td>
                <td className="px-2 py-3 text-center">{team.played}</td>
                <td className="px-2 py-3 text-center text-green-400">{team.won}</td>
                <td className="px-2 py-3 text-center">{team.drawn}</td>
                <td className="px-2 py-3 text-center text-red-400">{team.lost}</td>
                <td className="px-2 py-3 text-center">{team.goalsFor}</td>
                <td className="px-2 py-3 text-center">{team.goalsAgainst}</td>
                <td className="px-2 py-3 text-center">
                  {team.goalDiff > 0 ? `+${team.goalDiff}` : team.goalDiff}
                </td>
                <td className="px-4 py-3 text-center text-base font-bold text-slate-100">
                  {team.points}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
