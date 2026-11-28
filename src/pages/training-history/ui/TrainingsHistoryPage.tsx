import { Link, Navigate, useParams } from 'react-router-dom';

import { useSession } from 'app/providers';

import { TrainingList } from 'widgets/training-list';

import { useTrainings } from 'entities/training';

import { isPastDate } from 'shared/lib';
import { Skeleton } from 'shared/ui';

export const TrainingsHistoryPage = () => {
  const { groupId } = useParams<{ groupId: string }>();
  const { session, loading: authLoading } = useSession();
  const { data: trainings, isLoading } = useTrainings(groupId!);

  if (authLoading) return null;
  if (!session) return <Navigate to="/login" replace />;
  if (!groupId) return <Navigate to="/groups" replace />;

  // Берем только прошедшие сборы
  const pastTrainings = trainings?.filter((t) => isPastDate(t.date)) || [];

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8">
      <header className="flex items-center gap-4">
        <Link
          to={`/groups/${groupId}/trainings`}
          className="hidden text-sm text-slate-400 hover:text-slate-200 md:inline-flex"
        >
          ← Назад к сборам
        </Link>
        <h1 className="text-2xl font-bold text-slate-100">История сборов</h1>
      </header>

      <section>
        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : (
          <TrainingList
            trainings={pastTrainings}
            emptyText="История пока пуста. Сыграйте первый сбор!"
          />
        )}
      </section>
    </div>
  );
};
