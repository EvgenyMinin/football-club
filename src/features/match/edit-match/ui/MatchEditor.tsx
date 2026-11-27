import { useMemo } from 'react';

import { useNavigate } from 'react-router-dom';

import {
  initializeMatchStats,
  useMatchStats,
  usePublishMatch,
  useUpdateStat,
} from 'entities/match';
import { useGroupAwards } from 'entities/player-stats';
import { useSignups } from 'entities/signup';

import type { MatchRow, TrainingRow } from 'shared/api/database.types';
import { useRealtimeTraining } from 'shared/api/useRealtimeTraining';
import { cn } from 'shared/lib';
import { Button, Skeleton } from 'shared/ui';

export const MatchEditor = ({ match, training }: { match: MatchRow; training: TrainingRow }) => {
  const navigate = useNavigate();
  const { data: signups, isLoading: signupsLoading } = useSignups(training.id);
  const { data: stats, isLoading: statsLoading } = useMatchStats(match.id);

  const updateStat = useUpdateStat(match.id);
  const publishMatch = usePublishMatch(match.id);

  // Загружаем награды игроков группы
  const { data: allAwards } = useGroupAwards(training.group_id);

  // Группируем награды по игрокам (Map<userId, Map<award_type, count>>)
  const awardsMap = useMemo(() => {
    const map = new Map<string, Map<string, number>>();
    allAwards?.forEach((a) => {
      if (!map.has(a.user_id)) map.set(a.user_id, new Map());
      const userAwards = map.get(a.user_id)!;
      userAwards.set(a.award_type, (userAwards.get(a.award_type) || 0) + 1);
    });
    return map;
  }, [allAwards]);

  useRealtimeTraining(training.id);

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
    if (match.is_published) return;

    const current = getStat(userId);
    const newValue = Math.max(0, current[type] + delta);

    updateStat.mutate({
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

    if (isPublishing) {
      try {
        await initializeMatchStats(
          match.id,
          teamAPlayers.map((p) => p.user_id),
          teamBPlayers.map((p) => p.user_id),
          match.team_a,
          match.team_b,
        );
      } catch (error) {
        console.error('Ошибка при инициализации статистики:', error);
        alert('Не удалось создать записи для игроков. Проверьте консоль.');
        return;
      }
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

  const renderPlayerRow = (
    userId: string,
    name: string,
    team: 'A' | 'B' | 'C' | 'D',
    is_virtual: boolean,
  ) => {
    const stat = getStat(userId);
    const isUpdating = updateStat.isPending && updateStat.variables?.userId === userId;
    const isEditable = !match.is_published;
    const playerAwards = awardsMap.get(userId);

    return (
      <div
        key={userId}
        className={cn(
          'flex flex-col gap-3 border-b border-slate-800/80 py-4 transition-opacity duration-200 last:border-0 sm:flex-row sm:items-center sm:justify-between',
          isUpdating ? 'pointer-events-none opacity-50' : 'opacity-100',
        )}
      >
        {/* ЛЕВАЯ ЧАСТЬ: Имя и достижения друг под другом */}
        <div className="flex min-w-0 flex-col gap-1.5 sm:w-1/3 sm:pt-2">
          <div className="flex items-center gap-1.5">
            <span className="truncate font-medium text-slate-200">{name}</span>
            {is_virtual && (
              <span title="Виртуальный игрок" className="shrink-0 text-xs text-slate-500">
                👻
              </span>
            )}
          </div>

          {playerAwards && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
              {playerAwards.has('top_wins') && (
                <span title="Больше всего побед" className="flex items-center">
                  🥇 {playerAwards.get('top_wins')}
                </span>
              )}
              {playerAwards.has('top_scorer') && (
                <span title="Лучший бомбардир" className="flex items-center">
                  ⚽ {playerAwards.get('top_scorer')}
                </span>
              )}
              {playerAwards.has('top_assister') && (
                <span title="Лучший ассистент" className="flex items-center">
                  🎯 {playerAwards.get('top_assister')}
                </span>
              )}
              {playerAwards.has('top_g_plus_a') && (
                <span title="Лучший по Г+П" className="flex items-center">
                  ⚡ {playerAwards.get('top_g_plus_a')}
                </span>
              )}
              {playerAwards.has('top_utility') && (
                <span title="Самый полезный" className="flex items-center">
                  👑 {playerAwards.get('top_utility')}
                </span>
              )}
            </div>
          )}
        </div>

        {/* ПРАВАЯ ЧАСТЬ: Кнопки статистики */}
        <div className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-3 gap-y-2 rounded-lg bg-slate-950/50 p-3 sm:w-2/3">
          <span className="text-sm font-medium text-slate-400">Голы ⚽</span>
          {isEditable ? (
            <button
              onClick={() => handleStatChange(userId, team, 'goals', -1)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-xl text-slate-300 transition-colors hover:bg-slate-700 active:scale-95"
            >
              −
            </button>
          ) : (
            <div className="h-10 w-10 shrink-0" />
          )}
          <span
            className={cn(
              'w-6 text-center text-lg font-bold text-slate-100',
              isUpdating && 'animate-pulse',
            )}
          >
            {stat.goals}
          </span>
          {isEditable ? (
            <button
              onClick={() => handleStatChange(userId, team, 'goals', 1)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-green-900/40 text-xl text-green-400 transition-colors hover:bg-green-900/60 active:scale-95"
            >
              +
            </button>
          ) : (
            <div className="h-10 w-10 shrink-0" />
          )}

          <span className="text-sm font-medium text-slate-400">Передачи 🅰</span>
          {isEditable ? (
            <button
              onClick={() => handleStatChange(userId, team, 'assists', -1)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-xl text-slate-300 transition-colors hover:bg-slate-700 active:scale-95"
            >
              −
            </button>
          ) : (
            <div className="h-10 w-10 shrink-0" />
          )}
          <span
            className={cn(
              'w-6 text-center text-lg font-bold text-slate-100',
              isUpdating && 'animate-pulse',
            )}
          >
            {stat.assists}
          </span>
          {isEditable ? (
            <button
              onClick={() => handleStatChange(userId, team, 'assists', 1)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-900/40 text-xl text-blue-400 transition-colors hover:bg-blue-900/60 active:scale-95"
            >
              +
            </button>
          ) : (
            <div className="h-10 w-10 shrink-0" />
          )}

          <span className="text-sm font-medium text-slate-400">Автогол 🥅</span>
          {isEditable ? (
            <button
              onClick={() => handleStatChange(userId, team, 'own_goals', -1)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-xl text-slate-300 transition-colors hover:bg-slate-700 active:scale-95"
            >
              −
            </button>
          ) : (
            <div className="h-10 w-10 shrink-0" />
          )}
          <span
            className={cn(
              'w-6 text-center text-lg font-bold text-slate-100',
              isUpdating && 'animate-pulse',
            )}
          >
            {stat.own_goals || 0}
          </span>
          {isEditable ? (
            <button
              onClick={() => handleStatChange(userId, team, 'own_goals', 1)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-900/40 text-xl text-red-400 transition-colors hover:bg-red-900/60 active:scale-95"
            >
              +
            </button>
          ) : (
            <div className="h-10 w-10 shrink-0" />
          )}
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
                renderPlayerRow(
                  p.user_id,
                  p.profile?.name || 'Игрок',
                  match.team_a,
                  p.profile?.is_virtual ?? true,
                ),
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
                renderPlayerRow(
                  p.user_id,
                  p.profile?.name || 'Игрок',
                  match.team_b,
                  p.profile?.is_virtual ?? true,
                ),
              )
            ) : (
              <div className="text-sm text-slate-500 italic">Нет игроков в команде</div>
            )}
          </div>
        </div>
      </div>

      <div className="border-t border-slate-800 pt-6 text-center">
        <Button
          variant={match.is_published ? 'secondary' : 'primary'}
          isLoading={publishMatch.isPending}
          onClick={handlePublishToggle}
          className="w-full min-w-[250px] sm:w-auto"
        >
          {match.is_published ? 'Отменить публикацию (в черновик)' : '✅ Опубликовать результат'}
        </Button>
      </div>
    </div>
  );
};
