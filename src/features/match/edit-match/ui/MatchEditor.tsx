import { useNavigate } from 'react-router-dom';

import {
  initializeMatchStats,
  useMatchStats,
  usePublishMatch,
  useUpdateStat,
} from 'entities/match';
import { useSignups } from 'entities/signup';

import type { MatchRow, TrainingRow } from 'shared/api/database.types';
import { Button, Skeleton } from 'shared/ui';

export const MatchEditor = ({ match, training }: { match: MatchRow; training: TrainingRow }) => {
  const navigate = useNavigate();
  const { data: signups, isLoading: signupsLoading } = useSignups(training.id);
  const { data: stats, isLoading: statsLoading } = useMatchStats(match.id);

  const {
    mutate: updateStat,
    isPending: isUpdatingStat,
    variables: updatingVariables,
  } = useUpdateStat(match.id);
  const publishMatch = usePublishMatch(match.id, training.id);

  if (signupsLoading || statsLoading) {
    return (
      <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-6">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const teamAPlayers =
    signups?.filter((s) => s.status === 'going' && s.team === match.team_a) || [];
  const teamBPlayers =
    signups?.filter((s) => s.status === 'going' && s.team === match.team_b) || [];

  const scoreA =
    teamAPlayers.reduce(
      (acc, p) => acc + (stats?.find((s) => s.user_id === p.user_id)?.goals || 0),
      0,
    ) +
    teamBPlayers.reduce(
      (acc, p) => acc + (stats?.find((s) => s.user_id === p.user_id)?.own_goals || 0),
      0,
    );

  const scoreB =
    teamBPlayers.reduce(
      (acc, p) => acc + (stats?.find((s) => s.user_id === p.user_id)?.goals || 0),
      0,
    ) +
    teamAPlayers.reduce(
      (acc, p) => acc + (stats?.find((s) => s.user_id === p.user_id)?.own_goals || 0),
      0,
    );

  const getStat = (userId: string) =>
    stats?.find((s) => s.user_id === userId) || { goals: 0, assists: 0, own_goals: 0 };

  const handleStatChange = (
    userId: string,
    team: 'A' | 'B' | 'C' | 'D',
    type: 'goals' | 'assists' | 'own_goals',
    delta: number,
  ) => {
    const current = getStat(userId);
    const newValue = Math.max(0, current[type] + delta);
    updateStat({
      userId,
      team,
      goals: type === 'goals' ? newValue : current.goals,
      assists: type === 'assists' ? newValue : current.assists,
      own_goals: type === 'own_goals' ? newValue : current.own_goals,
    });
  };

  const getTeamName = (teamKey: string) => {
    const nameKey = `team_${teamKey.toLowerCase()}_name` as keyof TrainingRow;
    return (training[nameKey] as string) || `Команда ${teamKey}`;
  };

  const handlePublishToggle = async () => {
    const isPublishing = !match.is_published;

    // Если публикуем, инициализируем нули для всех, кто в командах
    if (isPublishing) {
      // teamAPlayers и teamBPlayers у вас уже есть в массивах,
      // просто передайте их ID
      await initializeMatchStats(
        match.id,
        teamAPlayers.map((p) => p.user_id),
        teamBPlayers.map((p) => p.user_id),
        match.team_a,
        match.team_b,
      );
    }

    publishMatch.mutate(isPublishing, {
      onSuccess: () => {
        if (isPublishing) {
          navigate(`/groups/${training.group_id}/trainings/${training.id}`, {
            state: { activeTab: 'matches' },
          });
        }
      },
    });
  };

  const renderPlayerRow = (userId: string, name: string, team: 'A' | 'B' | 'C' | 'D') => {
    const stat = getStat(userId);
    const isUpdating = isUpdatingStat && updatingVariables?.userId === userId;
    return (
      <div
        key={userId}
        className="flex flex-col gap-4 border-b border-slate-800/80 py-4 last:border-0 sm:flex-row sm:items-start sm:justify-between"
      >
        <span className="truncate pr-2 text-base font-medium text-slate-200 sm:w-1/3 sm:pt-2">
          {name}
        </span>

        <div className="flex flex-col gap-3 rounded-lg bg-slate-950/50 p-3 sm:w-2/3">
          {/* Строка: Голы */}
          <>
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm font-medium text-slate-400">Голы ⚽</span>
              <div className="flex items-center gap-3">
                <button
                  disabled={isUpdating}
                  onClick={() => handleStatChange(userId, team, 'goals', -1)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-xl text-slate-300 transition-colors hover:bg-slate-700 active:scale-95"
                >
                  −
                </button>
                <span className="w-6 text-center text-lg font-bold text-slate-100">
                  {stat.goals}
                </span>
                <button
                  disabled={isUpdating}
                  onClick={() => handleStatChange(userId, team, 'goals', 1)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-green-900/40 text-xl text-green-400 transition-colors hover:bg-green-900/60 active:scale-95"
                >
                  +
                </button>
              </div>
            </div>

            {/* Строка: Передачи */}
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm font-medium text-slate-400">Передачи 🅰</span>
              <div className="flex items-center gap-3">
                <button
                  disabled={isUpdating}
                  onClick={() => handleStatChange(userId, team, 'assists', -1)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-xl text-slate-300 transition-colors hover:bg-slate-700 active:scale-95"
                >
                  −
                </button>
                <span className="w-6 text-center text-lg font-bold text-slate-100">
                  {stat.assists}
                </span>
                <button
                  onClick={() => handleStatChange(userId, team, 'assists', 1)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-900/40 text-xl text-blue-400 transition-colors hover:bg-blue-900/60 active:scale-95"
                >
                  +
                </button>
              </div>
            </div>

            {/* Строка: Автоголы (НОВОЕ) */}
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm font-medium text-slate-400">Автогол 🥅</span>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => handleStatChange(userId, team, 'own_goals', -1)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-xl text-slate-300 transition-colors hover:bg-slate-700 active:scale-95"
                >
                  −
                </button>
                <span className="w-6 text-center text-lg font-bold text-slate-100">
                  {stat.own_goals}
                </span>
                <button
                  onClick={() => handleStatChange(userId, team, 'own_goals', 1)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-900/40 text-xl text-red-400 transition-colors hover:bg-red-900/60 active:scale-95"
                >
                  +
                </button>
              </div>
            </div>
          </>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
      <div className="flex flex-col items-center justify-between gap-4 rounded-xl bg-slate-950 p-4 shadow-inner sm:flex-row sm:gap-2">
        <div className="flex-1 text-center text-lg font-bold text-slate-200 sm:text-right">
          {getTeamName(match.team_a)}
        </div>

        <div className="shrink-0 rounded-lg bg-slate-900 px-6 py-2 text-3xl font-black whitespace-nowrap text-slate-100 shadow">
          {scoreA} : {scoreB}
        </div>

        <div className="flex-1 text-center text-lg font-bold text-slate-200 sm:text-left">
          {getTeamName(match.team_b)}
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
          <h3 className="mb-4 border-b border-slate-800 pb-2 text-sm font-bold tracking-wider text-slate-400 uppercase">
            {getTeamName(match.team_a)}
          </h3>
          <div>
            {teamAPlayers.length > 0 ? (
              teamAPlayers.map((p) =>
                renderPlayerRow(p.user_id, p.profile?.name || 'Игрок', match.team_a),
              )
            ) : (
              <div className="text-sm text-slate-500 italic">Нет игроков в команде</div>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
          <h3 className="mb-4 border-b border-slate-800 pb-2 text-sm font-bold tracking-wider text-slate-400 uppercase">
            {getTeamName(match.team_b)}
          </h3>
          <div>
            {teamBPlayers.length > 0 ? (
              teamBPlayers.map((p) =>
                renderPlayerRow(p.user_id, p.profile?.name || 'Игрок', match.team_b),
              )
            ) : (
              <div className="text-sm text-slate-500 italic">Нет игроков в команде</div>
            )}
          </div>
        </div>
      </div>

      <div className="mt-8 border-t border-slate-800 pt-6 text-center">
        <Button
          variant={match.is_published ? 'secondary' : 'primary'}
          isLoading={publishMatch.isPending}
          onClick={handlePublishToggle} // <-- Используем новую функцию
          className="w-full min-w-[250px] sm:w-auto"
        >
          {match.is_published ? 'Отменить публикацию (в черновик)' : '✅ Опубликовать результат'}
        </Button>
        <p className="mt-3 text-xs text-slate-500">
          Опубликованные матчи попадают в общую статистику игроков.
        </p>
      </div>
    </div>
  );
};
