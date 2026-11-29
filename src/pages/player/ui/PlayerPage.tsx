import { useState } from 'react';

import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';

import { useSession } from 'app/providers';

import { PlayerFormChart, type ChartMetric } from 'widgets/player-form-chart';

import { EditProfileModal } from 'features/profile/edit-profile';

import { usePlayerProfile, usePlayerAwards } from 'entities/player-stats';
import { monthlyAwardLabels } from 'entities/player-stats/model/monthlyAwardLabels';

import { cn, pluralize } from 'shared/lib';
import { Button, Skeleton, Tabs } from 'shared/ui';

export const PlayerPage = () => {
  const { groupId, userId } = useParams<{ groupId: string; userId: string }>();
  const { session, loading: authLoading } = useSession();
  const { data, isLoading } = usePlayerProfile(groupId!, userId!);
  const { data: awards } = usePlayerAwards(groupId!, userId!);

  const navigate = useNavigate();
  const location = useLocation();

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [chartTab, setChartTab] = useState<ChartMetric>('goals');

  const chartTabs = [
    { id: 'goals', label: 'Голы' },
    { id: 'assists', label: 'Передачи' },
    { id: 'utility', label: 'Полезность' },
  ];

  const isMyProfile = session?.user.id === userId;

  if (authLoading) return null;
  if (!session) return <Navigate to="/login" replace />;
  if (!groupId || !userId) return <Navigate to="/groups" replace />;

  let backText = '← Назад';
  if (location.state?.from === 'trainings') {
    backText = '← Назад к сборам';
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

  const totalGames = data.history.length;
  const totalGoals = data.history.reduce((sum, m) => sum + m.goals, 0);
  const totalAssists = data.history.reduce((sum, m) => sum + m.assists, 0);
  const totalOwnGoals = data.history.reduce((sum, m) => sum + m.ownGoals, 0);
  const totalWins = data.history.filter((m) => m.result === 'win').length;
  const winRate = totalGames > 0 ? Math.round((totalWins / totalGames) * 100) : 0;

  const totalGoalContributions = totalGoals + totalAssists;

  const totalUtility = data.history.reduce((sum, m) => {
    const diff = m.scoreFor - m.scoreAgainst;
    return sum + diff + m.goals + m.assists - m.ownGoals;
  }, 0);

  const last8Matches = data.history.slice(0, 8);

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-8">
      {!isMyProfile && (
        <header
          className={cn(
            'flex items-center justify-between gap-4',
            (location.state?.from === 'stats' || location.state?.from === 'trainings') &&
              'hidden md:flex',
          )}
        >
          <button
            onClick={() => navigate(-1)}
            className="text-sm text-slate-400 transition-colors hover:text-slate-200"
          >
            {backText}
          </button>
        </header>
      )}

      <div className="relative flex flex-col items-center gap-6 rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center">
        {isMyProfile && (
          <Button
            variant="secondary"
            onClick={() => setIsEditModalOpen(true)}
            className="absolute top-4 right-4 h-9 w-9 !p-0"
          >
            ✏️
          </Button>
        )}

        <div className="flex h-30 w-30 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-800 text-2xl font-bold text-slate-400">
          {data.avatar_url ? (
            <img src={data.avatar_url} alt={data.name} className="h-full w-full object-cover" />
          ) : (
            data.name.slice(0, 2).toUpperCase()
          )}
        </div>

        <div>
          <h1 className="text-2xl font-bold text-slate-100">{data.name}</h1>
          <p className="mt-1 text-slate-400">
            {pluralize(totalGames, ['матч', 'матча', 'матчей'])} ·{' '}
            {pluralize(totalWins, ['победа', 'победы', 'побед'])} · {winRate}% побед
          </p>
        </div>
      </div>

      {last8Matches.length > 0 && (
        <div className="flex flex-wrap justify-center gap-1.5 px-2 sm:gap-2">
          {last8Matches.map((match) => (
            <div
              key={match.matchId}
              className={cn(
                'flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[11px] font-bold text-white shadow-sm sm:h-8 sm:w-8 sm:text-xs',
                match.result === 'win'
                  ? 'bg-green-600'
                  : match.result === 'loss'
                    ? 'bg-red-600'
                    : 'bg-slate-600',
              )}
            >
              {match.result === 'win' ? 'В' : match.result === 'loss' ? 'П' : 'Н'}
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-5">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <div className="text-xs text-slate-400">Голы</div>
          <div className="mt-1 text-2xl font-bold text-green-400">{totalGoals}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <div className="text-xs text-slate-400">Передачи</div>
          <div className="mt-1 text-2xl font-bold text-blue-400">{totalAssists}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <div className="text-xs text-slate-400">Г+П</div>
          <div className="mt-1 text-2xl font-bold text-amber-400">{totalGoalContributions}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <div className="text-xs text-slate-400">Автоголы</div>
          <div className="mt-1 text-2xl font-bold text-red-400">{totalOwnGoals}</div>
        </div>
        <div className="col-span-2 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:col-span-1">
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

      {data.history.length > 0 && (
        <div className="space-y-3">
          <Tabs
            tabs={chartTabs}
            activeTab={chartTab}
            onChange={(id) => setChartTab(id as ChartMetric)}
          />
          <PlayerFormChart history={data.history} metric={chartTab} />
        </div>
      )}

      {/* Блок Достижения */}
      {awards && awards.length > 0 && (
        <div className="space-y-4 border-t border-slate-800 pt-8">
          <h2 className="text-xl font-bold text-slate-100">Достижения</h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {['top_wins', 'top_scorer', 'top_assister', 'top_g_plus_a', 'top_utility'].map(
              (type) => {
                const typeAwards = awards.filter((a) => a.award_type === type);
                if (typeAwards.length === 0) return null;

                let icon, label, colorClass, bgClass;
                if (type === 'top_wins') {
                  icon = '🥇';
                  label = monthlyAwardLabels.top_wins;
                  colorClass = 'text-yellow-400';
                  bgClass = 'bg-yellow-900/30';
                } else if (type === 'top_scorer') {
                  icon = '⚽';
                  label = monthlyAwardLabels.top_scorer;
                  colorClass = 'text-green-400';
                  bgClass = 'bg-green-900/30';
                } else if (type === 'top_assister') {
                  icon = '🎯';
                  label = monthlyAwardLabels.top_assister;
                  colorClass = 'text-blue-400';
                  bgClass = 'bg-blue-900/30';
                } else if (type === 'top_g_plus_a') {
                  icon = '⚡';
                  label = monthlyAwardLabels.top_g_plus_a;
                  colorClass = 'text-amber-400';
                  bgClass = 'bg-amber-900/30';
                } else {
                  icon = '👑';
                  label = monthlyAwardLabels.top_utility;
                  colorClass = 'text-purple-400';
                  bgClass = 'bg-purple-900/30';
                }

                const sortedAwards = [...typeAwards].sort((a, b) => b.month.localeCompare(a.month));

                return (
                  <div
                    key={type}
                    className="flex items-start gap-4 rounded-xl border border-slate-800 bg-slate-900 p-4"
                  >
                    <div
                      className={cn(
                        'flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-2xl',
                        bgClass,
                      )}
                    >
                      {icon}
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-center justify-between gap-2">
                        <span className={cn('text-sm font-medium', colorClass)}>{label}</span>
                        <span className="shrink-0 rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-400">
                          ×{typeAwards.length}
                        </span>
                      </div>

                      <div className="mt-1.5 flex flex-col gap-0.5">
                        {sortedAwards.map((a) => (
                          <span key={a.month} className="text-xs text-slate-500">
                            {a.month} <span className="text-slate-400">({a.value})</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              },
            )}
          </div>
        </div>
      )}

      {/* Модалка редактирования */}
      {isMyProfile && (
        <EditProfileModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          userId={userId}
          currentName={data.name}
          currentAvatarUrl={data.avatar_url}
        />
      )}
    </div>
  );
};
