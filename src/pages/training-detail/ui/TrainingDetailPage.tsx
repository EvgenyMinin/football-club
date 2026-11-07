import { Link, Navigate, useParams } from 'react-router-dom';

import { useSession } from 'app/providers';

import { MatchesBoard } from 'widgets/matches-board';
import { TeamsBoard } from 'widgets/teams-board';

import { useTraining } from 'entities/training';

import { formatDate } from 'shared/lib';
import { Skeleton } from 'shared/ui';

export const TrainingDetailPage = () => {
  const { groupId, trainingId } = useParams<{ groupId: string; trainingId: string }>();
  const { session, loading: authLoading } = useSession();
  const { data: training, isLoading } = useTraining(trainingId!);

  if (authLoading) return null;
  if (!session) return <Navigate to="/login" replace />;
  if (!trainingId || !groupId) return <Navigate to="/groups" replace />;

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-8 px-4 py-8">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-[400px] w-full" />
      </div>
    );
  }

  if (!training) {
    return <div className="p-8 text-center text-slate-400">Тренировка не найдена</div>;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-12 px-4 py-8">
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

      <TeamsBoard training={training} />

      <MatchesBoard training={training} />
    </div>
  );
};
