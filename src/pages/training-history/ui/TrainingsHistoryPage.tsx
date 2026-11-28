import { useEffect, useRef } from 'react';

import { Link, Navigate, useParams } from 'react-router-dom';

import { useSession } from 'app/providers';

import { TrainingList } from 'widgets/training-list';

import { useTrainingHistory } from 'entities/training';

import { getTodayISO } from 'shared/lib';
import { Button, Skeleton } from 'shared/ui';

export const TrainingsHistoryPage = () => {
  const { groupId } = useParams<{ groupId: string }>();
  const { session, loading: authLoading } = useSession();
  const {
    data,
    isLoading,
    isError,
    refetch,
    hasNextPage,
    isFetching,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
  } = useTrainingHistory(groupId ?? '', getTodayISO(), Boolean(session));
  const loadMore = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = loadMore.current;
    if (
      !target ||
      !hasNextPage ||
      isFetching ||
      isFetchNextPageError ||
      typeof IntersectionObserver === 'undefined'
    )
      return;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        void fetchNextPage({ cancelRefetch: false });
      }
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetching, isFetchNextPageError]);

  if (authLoading) return null;
  if (!session) return <Navigate to="/login" replace />;
  if (!groupId) return <Navigate to="/groups" replace />;

  const pastTrainings = data?.pages.flatMap((page) => page.trainings) ?? [];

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
        ) : isError && !data ? (
          <div className="space-y-3">
            <p role="alert" className="text-sm text-red-400">
              Не удалось загрузить историю сборов.
            </p>
            <Button variant="secondary" onClick={() => void refetch()}>
              Попробовать снова
            </Button>
          </div>
        ) : (
          <TrainingList
            trainings={pastTrainings}
            emptyText="История пока пуста. Сыграйте первый сбор!"
          />
        )}
        {hasNextPage && (
          <div ref={loadMore} className="mt-4 space-y-2 text-center">
            {isFetchNextPageError && (
              <p role="alert" className="text-sm text-red-400">
                Не удалось загрузить следующие сборы.
              </p>
            )}
            <Button
              variant="secondary"
              isLoading={isFetchingNextPage}
              disabled={isFetching}
              onClick={() => void fetchNextPage({ cancelRefetch: false })}
            >
              {isFetchingNextPage
                ? 'Загрузка…'
                : isFetchNextPageError
                  ? 'Попробовать снова'
                  : 'Загрузить ещё'}
            </Button>
          </div>
        )}
      </section>
    </div>
  );
};
