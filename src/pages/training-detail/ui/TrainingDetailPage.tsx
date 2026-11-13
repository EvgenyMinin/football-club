import { useState } from 'react';

import { Link, Navigate, useLocation, useParams } from 'react-router-dom';

import { useSession } from 'app/providers';

import { MatchesBoard } from 'widgets/matches-board';
import { StandingsTable } from 'widgets/standings-table';
import { TeamsBoard } from 'widgets/teams-board';
import { TrainingStats } from 'widgets/training-stats';

import { useGroupRole } from 'entities/group';
import { useMatches, useTrainingStats } from 'entities/match';
import { useCompleteTraining, useTraining } from 'entities/training';

import { formatDate, isPastDate } from 'shared/lib';
import { Button, ConfirmModal, Skeleton, Tabs } from 'shared/ui';

export const TrainingDetailPage = () => {
  const { groupId, trainingId } = useParams<{ groupId: string; trainingId: string }>();
  const { session, loading: authLoading } = useSession();
  const location = useLocation();

  const { data: training, isLoading: trainingLoading } = useTraining(trainingId!);
  const { data: matches, isLoading: matchesLoading } = useMatches(trainingId!);
  const { data: stats, isLoading: statsLoading } = useTrainingStats(trainingId!);

  const { isAdmin } = useGroupRole(groupId, session?.user.id);
  const completeTraining = useCompleteTraining(trainingId!, groupId!);

  const [activeTab, setActiveTab] = useState<'teams' | 'matches'>(
    location.state?.activeTab || 'teams',
  );

  const [isCompleteModalOpen, setIsCompleteModalOpen] = useState(false);

  // Тренировка считается завершенной, если стоит флаг или дата уже прошла
  const isCompleted = training?.is_completed || (training ? isPastDate(training.date) : false);

  const canCompleteTraining =
    isAdmin &&
    !isCompleted &&
    matches &&
    matches.length > 0 &&
    matches.every((m) => m.is_published);

  if (authLoading || trainingLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-8 px-4 py-8">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-[400px] w-full" />
      </div>
    );
  }

  if (!session) return <Navigate to="/login" replace />;
  if (!trainingId || !groupId) return <Navigate to="/groups" replace />;
  if (!training) return <div className="p-8 text-center text-slate-400">Тренировка не найдена</div>;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <header className="flex items-center gap-4">
        <Link
          to={`/groups/${groupId}/trainings`}
          className="text-sm text-slate-400 hover:text-slate-200"
        >
          ← Назад
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-100">{training.title}</h1>
          <p className="text-sm text-slate-400">{formatDate(training.date)}</p>
        </div>
      </header>

      {/* Желтый баннер с кнопкой завершения (появляется, когда все матчи опубликованы) */}
      {canCompleteTraining && (
        <div className="flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
          <p className="text-sm text-amber-200">Все матчи опубликованы. Пора подвести итоги!</p>
          <Button variant="primary" onClick={() => setIsCompleteModalOpen(true)}>
            Завершить тренировку
          </Button>
        </div>
      )}

      {/* 
        ЕСЛИ ТРЕНИРОВКА ЗАВЕРШЕНА: 
        Показываем всё в одну колонку без вкладок 
      */}
      {isCompleted && (
        <div className="space-y-12">
          {/* 1. Статистика сбора */}
          {matches && <TrainingStats training={training} matches={matches} />}

          {/* 2. Составы команд (только для чтения) */}
          <TeamsBoard training={training} />

          {/* 3. Матчи и таблица */}
          {!matchesLoading && !statsLoading && matches && stats && (
            <>
              <MatchesBoard training={training} />
              <StandingsTable training={training} matches={matches} stats={stats} />
            </>
          )}
        </div>
      )}

      {/* 
        ЕСЛИ ТРЕНИРОВКА АКТИВНА: 
        Используем вкладки для удобства 
      */}
      {!isCompleted && (
        <>
          <Tabs
            tabs={[
              { id: 'teams', label: '👥 Состав' },
              { id: 'matches', label: '⚽ Матчи и таблица' },
            ]}
            activeTab={activeTab}
            onChange={(id) => setActiveTab(id as 'teams' | 'matches')}
          />

          <div className="pt-2">
            {activeTab === 'teams' ? (
              <TeamsBoard training={training} />
            ) : (
              <>
                {!matchesLoading && !statsLoading && matches && stats ? (
                  <div className="space-y-12">
                    <MatchesBoard training={training} />
                    <StandingsTable training={training} matches={matches} stats={stats} />
                  </div>
                ) : (
                  <Skeleton className="h-64 w-full" />
                )}
              </>
            )}
          </div>
        </>
      )}

      <ConfirmModal
        isOpen={isCompleteModalOpen}
        onClose={() => setIsCompleteModalOpen(false)}
        onConfirm={() =>
          completeTraining.mutate(undefined, {
            onSuccess: () => setIsCompleteModalOpen(false),
          })
        }
        isLoading={completeTraining.isPending}
        title="Завершить тренировку?"
        message="Вы уверены, что хотите завершить сбор? После этого состав и матчи будут заблокированы для редактирования, а результаты попадут в историю."
        confirmText="Завершить"
        error={completeTraining.error?.message}
      />
    </div>
  );
};
