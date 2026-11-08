import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';

import { useSession } from 'app/providers';

import { usePlayerProfile } from 'entities/player-stats';

import { cn, formatDate, pluralize } from 'shared/lib';
import { Skeleton } from 'shared/ui';

export const PlayerPage = () => {
  const { groupId, userId } = useParams<{ groupId: string; userId: string }>();
  const { session, loading: authLoading } = useSession();
  const { data, isLoading } = usePlayerProfile(groupId!, userId!);

  const navigate = useNavigate();
  const location = useLocation();

  if (authLoading) return null;
  if (!session) return <Navigate to="/login" replace />;
  if (!groupId || !userId) return <Navigate to="/groups" replace />;

  let backText = '← Назад';
  if (location.state?.from === 'trainings') {
    backText = '← Назад к тренировкам';
  } else if (location.state?.from === 'stats') {
    backText = '← Назад к статистике';
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-8 px-4 py-8">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!data) return <div className="p-8 text-center text-slate-400">Игрок не найден</div>;

  // Считаем общую статистику
  const totalGames = data.history.length;
  const totalGoals = data.history.reduce((sum, m) => sum + m.goals, 0);
  const totalAssists = data.history.reduce((sum, m) => sum + m.assists, 0);
  const totalOwnGoals = data.history.reduce((sum, m) => sum + m.ownGoals, 0);
  const totalWins = data.history.filter((m) => m.result === 'win').length;
  const winRate = totalGames > 0 ? Math.round((totalWins / totalGames) * 100) : 0;

  // Добавили расчет Г+П
  const totalGoalContributions = totalGoals + totalAssists;

  // Считаем полезность (как в общей таблице)
  const totalUtility = data.history.reduce((sum, m) => {
    const diff = m.scoreFor - m.scoreAgainst;
    return sum + diff + m.goals + m.assists - m.ownGoals;
  }, 0);

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-8">
      <header className="flex items-center gap-4">
        <button
          onClick={() => navigate(-1)}
          className="text-sm text-slate-400 transition-colors hover:text-slate-200"
        >
          {backText}
        </button>
      </header>

      {/* Шапка профиля */}
      <div className="flex flex-col items-center gap-6 rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:flex-row sm:items-start">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-slate-800 text-2xl font-bold text-slate-400">
          {data.name.slice(0, 2).toUpperCase()}
        </div>
        <div className="text-center sm:text-left">
          <h1 className="text-3xl font-bold text-slate-100">{data.name}</h1>
          <p className="mt-1 text-slate-400">
            {pluralize(totalGames, ['матч', 'матча', 'матчей'])} ·{' '}
            {pluralize(totalWins, ['победа', 'победы', 'побед'])} · {winRate}% побед
          </p>
        </div>
      </div>

      {/* Блок с цифрами */}
      {/* Изменили grid-cols на 5 для десктопа, чтобы влезла новая карточка */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-center">
          <div className="text-xs text-slate-400">Голы</div>
          <div className="mt-1 text-2xl font-bold text-green-400">{totalGoals}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-center">
          <div className="text-xs text-slate-400">Передачи</div>
          <div className="mt-1 text-2xl font-bold text-blue-400">{totalAssists}</div>
        </div>
        {/* Новая карточка Г+П */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-center">
          <div className="text-xs text-slate-400">Голы + Передачи</div>
          <div className="mt-1 text-2xl font-bold text-amber-400">{totalGoalContributions}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-center">
          <div className="text-xs text-slate-400" title="Забитые в свои ворота">
            Автоголы
          </div>
          <div className="mt-1 text-2xl font-bold text-red-400">{totalOwnGoals}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-center">
          <div className="text-xs text-slate-400">Полезность</div>
          <div
            className={cn(
              'mt-1 text-2xl font-bold',
              totalUtility > 0
                ? 'text-purple-400'
                : totalUtility < 0
                  ? 'text-red-400'
                  : 'text-slate-400',
            )}
          >
            {totalUtility > 0 ? '+' : ''}
            {totalUtility}
          </div>
        </div>
      </div>

      {/* История матчей */}
      <div className="space-y-4 border-t border-slate-800 pt-8">
        <h2 className="text-xl font-bold text-slate-100">История матчей</h2>

        {data.history.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-slate-400">
            Игрок еще не провел ни одного матча.
          </div>
        ) : (
          <div className="space-y-2">
            {data.history.map((match) => (
              <div
                key={match.matchId}
                className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3">
                  {/* Индикатор результата */}
                  <div
                    className={cn(
                      'flex h-8 w-8 items-center justify-center rounded font-bold text-white',
                      match.result === 'win'
                        ? 'bg-green-600'
                        : match.result === 'loss'
                          ? 'bg-red-600'
                          : 'bg-slate-600',
                    )}
                  >
                    {match.result === 'win' ? 'В' : match.result === 'loss' ? 'П' : 'Н'}
                  </div>
                  <div>
                    <div className="font-medium text-slate-200">
                      {match.teamName} <span className="text-slate-500">vs</span>{' '}
                      {match.opponentName}
                    </div>
                    <div className="text-xs text-slate-400">
                      {formatDate(match.date)} · {match.trainingTitle}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-sm">
                  <div className="text-center">
                    <div className="text-xs text-slate-500">Счет</div>
                    <div className="font-bold text-slate-200">
                      {match.scoreFor} : {match.scoreAgainst}
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-xs text-slate-500">⚽</div>
                    <div className="font-bold text-green-400">{match.goals}</div>
                  </div>
                  <div className="text-center">
                    <div className="text-xs text-slate-500">🅰</div>
                    <div className="font-bold text-blue-400">{match.assists}</div>
                  </div>
                  {match.ownGoals > 0 && (
                    <div className="text-center">
                      <div className="text-xs text-slate-500">🥅</div>
                      <div className="font-bold text-red-400">{match.ownGoals}</div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
