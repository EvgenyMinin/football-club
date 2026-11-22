import { useState } from 'react';

import { Link, Navigate, useLocation, useParams } from 'react-router-dom';

import { useSession } from 'app/providers';

import { MatchesBoard } from 'widgets/matches-board';
import { TrainingMvpVoting } from 'widgets/mvp-voting';
import { StandingsTable } from 'widgets/standings-table';
import { TeamsBoard } from 'widgets/teams-board';
import { TrainingStats } from 'widgets/training-stats';

import { useGroupRole } from 'entities/group';
import { useMatches, useTrainingStats } from 'entities/match';
import { useCompleteTraining, useTraining } from 'entities/training';

import { formatDate, isPastDate } from 'shared/lib';
import { Button, ConfirmModal, Skeleton, Tabs } from 'shared/ui';


// Типы для вкладок
type CompletedTab = 'voting' | 'stats' | 'teams' | 'matches';
type ActiveTab = 'teams' | 'matches';

export const TrainingDetailPage = () => {
  const { groupId, trainingId } = useParams<{ groupId: string; trainingId: string }>();
  const { session, loading: authLoading } = useSession();
  const location = useLocation();

  const { data: training, isLoading: trainingLoading } = useTraining(trainingId!);
  const { data: matches, isLoading: matchesLoading } = useMatches(trainingId!);
  const { data: stats, isLoading: statsLoading } = useTrainingStats(trainingId!);

  const { isAdmin } = useGroupRole(groupId, session?.user.id);
  const completeTraining = useCompleteTraining(trainingId!, groupId!);

  // Состояние для активных вкладок
  const [activeTab, setActiveTab] = useState<ActiveTab>(location.state?.activeTab || 'teams');
  const [completedTab, setCompletedTab] = useState<CompletedTab>('voting');

  const [isCompleteModalOpen, setIsCompleteModalOpen] = useState(false);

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
  if (!training) return <div className="p-8 text-center text-slate-400">Сбор не найден</div>;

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

      {/* Желтый баннер завершения (только для активных) */}
      {canCompleteTraining && (
        <div className="flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
          <p className="text-sm text-amber-200">Все матчи опубликованы. Пора подвести итоги!</p>
          <Button variant="primary" onClick={() => setIsCompleteModalOpen(true)}>
            Завершить сбор
          </Button>
        </div>
      )}

      {/* ЕСЛИ СБОР ЗАВЕРШЕН - ПОКАЗЫВАЕМ 4 ВКЛАДКИ */}
      {isCompleted ? (
        <>
          <Tabs
            tabs={[
              { id: 'voting', label: 'MVP' },
              { id: 'stats', label: 'Статистика' },
              { id: 'teams', label: 'Составы' },
              { id: 'matches', label: 'Матчи' },
            ]}
            activeTab={completedTab}
            onChange={(id) => setCompletedTab(id as CompletedTab)}
          />

          <div className="pt-4">
            {completedTab === 'voting' && <TrainingMvpVoting training={training} />}

            {completedTab === 'stats' && matches && (
              <TrainingStats training={training} matches={matches} />
            )}

            {completedTab === 'teams' && <TeamsBoard training={training} />}

            {completedTab === 'matches' && (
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
      ) : (
        /* ЕСЛИ АКТИВНА - ОСТАВЛЯЕМ 2 ВКЛАДКИ */
        <>
          <Tabs
            tabs={[
              { id: 'teams', label: '👥 Состав' },
              { id: 'matches', label: '⚽ Матчи и таблица' },
            ]}
            activeTab={activeTab}
            onChange={(id) => setActiveTab(id as ActiveTab)}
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
        title="Завершить сбор?"
        message="Вы уверены, что хотите завершить сбор? После этого состав и матчи будут заблокированы для редактирования, а результаты попадут в историю."
        confirmText="Завершить"
        error={completeTraining.error?.message}
      />
    </div>
  );
};
