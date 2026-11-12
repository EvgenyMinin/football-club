import { Link, Navigate, useParams } from 'react-router-dom';

import { useSession } from 'app/providers';

import { TrainingList } from 'widgets/training-list';

import { CreateTrainingForm } from 'features/training/create-training';

import { useGroupRole } from 'entities/group';
import { useTrainings } from 'entities/training';


import { isPastDate } from 'shared/lib';
import { Skeleton } from 'shared/ui';

export const TrainingsPage = () => {
  const { groupId } = useParams<{ groupId: string }>();
  const { session, loading: authLoading } = useSession();
  const { data: trainings, isLoading } = useTrainings(groupId!);
  const { isAdmin } = useGroupRole(groupId, session?.user.id);

  if (authLoading) return null;
  if (!session) return <Navigate to="/login" replace />;
  if (!groupId) return <Navigate to="/groups" replace />;

  // Берем только предстоящие тренировки
  const upcomingTrainings = trainings?.filter((t) => !isPastDate(t.date)) || [];

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8">
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="flex items-center gap-4">
          <Link to="/groups" className="text-sm text-slate-400 hover:text-slate-200">
            ← Назад к группам
          </Link>
          <h1 className="text-2xl font-bold text-slate-100">Тренировки</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 1. Мой профиль */}
          <Link
            to={`/groups/${groupId}/stats/${session.user.id}`}
            state={{ from: 'trainings' }}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-200 transition-all hover:bg-slate-700 active:scale-95"
          >
            <svg
              className="h-4 w-4 text-slate-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
              />
            </svg>
            Мой профиль
          </Link>

          {/* 2. Зал славы */}
          <Link
            to={`/groups/${groupId}/stats`}
            className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500/20 to-orange-500/20 px-4 py-2 text-sm font-semibold text-amber-400 ring-1 ring-amber-500/30 transition-all ring-inset hover:bg-amber-500/30 hover:text-amber-300 active:scale-95"
          >
            <svg
              className="h-4 w-4 transition-transform group-hover:scale-110"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"
              />
            </svg>
            Зал славы
          </Link>

          {/* 3. История */}
          <Link
            to={`/groups/${groupId}/trainings/history`}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-200 transition-all hover:bg-slate-700 active:scale-95"
          >
            <svg
              className="h-4 w-4 text-slate-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            История
          </Link>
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
            <TrainingList
              trainings={upcomingTrainings}
              emptyText="Нет предстоящих тренировок. Создайте новую или загляните в Историю."
            />
          )}
        </section>

        {isAdmin && (
          <aside className="self-start md:sticky md:top-8">
            <CreateTrainingForm groupId={groupId} />
          </aside>
        )}
      </div>
    </div>
  );
};
