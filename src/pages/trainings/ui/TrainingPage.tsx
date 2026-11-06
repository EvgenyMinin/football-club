import { Link, Navigate, useParams } from 'react-router-dom';

import { useSession } from 'app/providers';

import { TrainingList } from 'widgets/training-list';

import { CreateTrainingForm } from 'features/training/create-training';

import { useGroupRole } from 'entities/group';
import { useTrainings } from 'entities/training';

import { Skeleton } from 'shared/ui';

export const TrainingsPage = () => {
  const { groupId } = useParams<{ groupId: string }>();
  const { session, loading: authLoading } = useSession();
  const { data: trainings, isLoading } = useTrainings(groupId!);
  const { isAdmin } = useGroupRole(groupId, session?.user.id);

  if (authLoading) return null;
  if (!session) return <Navigate to="/login" replace />;
  if (!groupId) return <Navigate to="/groups" replace />;

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link to="/groups" className="text-sm text-slate-400 hover:text-slate-200">
            ← Назад к группам
          </Link>
          <h1 className="text-2xl font-bold text-slate-100">Тренировки</h1>
        </div>
      </header>

      <div className="grid gap-8 md:grid-cols-[1fr_300px]">
        <section>
          {isLoading ? (
            <div className="grid gap-4 md:grid-cols-2">
              <Skeleton className="h-40 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
          ) : (
            <TrainingList trainings={trainings || []} />
          )}
        </section>

        {isAdmin && (
          <aside>
            <CreateTrainingForm groupId={groupId} />
          </aside>
        )}
      </div>
    </div>
  );
};
