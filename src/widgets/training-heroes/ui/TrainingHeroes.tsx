import { useMemo } from 'react';

import { useTrainingStats } from 'entities/match';
import { useSignups } from 'entities/signup';

import type { MatchRow, TrainingRow } from 'shared/api/database.types';
import { cn } from 'shared/lib';
import { Skeleton } from 'shared/ui';

export const TrainingHeroes = ({
  training,
  matches,
}: {
  training: TrainingRow;
  matches: MatchRow[];
}) => {
  const { data: stats, isLoading } = useTrainingStats(training.id);
  const { data: signups } = useSignups(training.id);

  const heroes = useMemo(() => {
    if (!matches || !stats || !signups) return [];

    const publishedMatches = matches.filter((m) => m.is_published);
    if (publishedMatches.length === 0) return [];

    const matchScores = new Map<string, { a: number; b: number }>();
    publishedMatches.forEach((m) => {
      const matchStats = stats.filter((s) => s.match_id === m.id);
      const scoreA =
        matchStats.filter((s) => s.team === m.team_a).reduce((sum, s) => sum + s.goals, 0) +
        matchStats
          .filter((s) => s.team === m.team_b)
          .reduce((sum, s) => sum + (s.own_goals || 0), 0);
      const scoreB =
        matchStats.filter((s) => s.team === m.team_b).reduce((sum, s) => sum + s.goals, 0) +
        matchStats
          .filter((s) => s.team === m.team_a)
          .reduce((sum, s) => sum + (s.own_goals || 0), 0);
      matchScores.set(m.id, { a: scoreA, b: scoreB });
    });

    const playerUtils = signups
      .filter((s) => s.status === 'going' && s.team)
      .map((s) => {
        const playerStats = stats.filter((st) => st.user_id === s.user_id);
        let utility = 0;
        let goals = 0;
        let assists = 0;

        playerStats.forEach((st) => {
          const match = publishedMatches.find((m) => m.id === st.match_id);
          if (!match) return;

          const score = matchScores.get(match.id) || { a: 0, b: 0 };
          let teamGoals = 0;
          let oppGoals = 0;

          if (st.team === match.team_a) {
            teamGoals = score.a;
            oppGoals = score.b;
          } else if (st.team === match.team_b) {
            teamGoals = score.b;
            oppGoals = score.a;
          }

          const diff = teamGoals - oppGoals;
          utility += diff + st.goals + st.assists - (st.own_goals || 0);

          goals += st.goals;
          assists += st.assists;
        });

        return { name: s.profile?.name || 'Игрок', utility, goals, assists };
      })
      .sort((a, b) => {
        if (b.utility !== a.utility) return b.utility - a.utility;
        if (b.goals !== a.goals) return b.goals - a.goals;
        if (b.assists !== a.assists) return b.assists - a.assists;
        return a.name.localeCompare(b.name);
      });

    // ФИЛЬТР: Оставляем только тех, у кого полезность больше 0
    const positivePlayers = playerUtils.filter((p) => p.utility > 0);
    if (positivePlayers.length === 0) return [];

    // Берем игроков, пока не наберем 3 УНИКАЛЬНЫХ значения полезности
    const uniqueUtilities = new Set<number>();
    const heroes: typeof playerUtils = [];

    for (const player of positivePlayers) {
      if (uniqueUtilities.size < 3 || uniqueUtilities.has(player.utility)) {
        uniqueUtilities.add(player.utility);
        heroes.push(player);
      } else {
        break;
      }
    }

    return heroes;
  }, [matches, stats, signups]);

  if (isLoading) return <Skeleton className="h-16 w-full" />;
  if (heroes.length === 0) return null;

  return (
    <div className="rounded-xl border border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-slate-900 to-amber-500/10 p-4 shadow-lg sm:p-5">
      {/* Заголовок */}
      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-amber-400">
        <span>🏆</span> Герои сбора
      </h2>

      {/* Список в столбик */}
      <div className="flex flex-col gap-2">
        {heroes.map((hero, index) => (
          <div
            key={hero.name}
            className={cn(
              'flex w-full items-center justify-between rounded-lg border px-4 py-2.5 transition-colors',
              index === 0
                ? 'border-amber-400/50 bg-amber-950/40 shadow-[0_0_15px_rgba(245,158,11,0.1)]'
                : 'border-slate-800 bg-slate-800/50',
            )}
          >
            {/* Левая часть: Иконка и Имя */}
            <div className="flex items-center gap-3">
              <span className="text-base">{index === 0 ? '👑' : '⭐'}</span>
              <span
                className={cn(
                  'text-sm font-semibold',
                  index === 0 ? 'text-amber-100' : 'text-slate-200',
                )}
              >
                {hero.name}
              </span>
            </div>

            {/* Правая часть: Полезность */}
            <span
              className={cn(
                'text-sm font-bold',
                hero.utility > 0
                  ? 'text-green-400'
                  : hero.utility < 0
                    ? 'text-red-400'
                    : 'text-slate-400',
              )}
            >
              {hero.utility > 0 ? '+' : ''}
              {hero.utility}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
