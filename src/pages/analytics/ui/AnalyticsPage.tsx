import { Link, Navigate, useParams } from 'react-router-dom';

import { useSession } from 'app/providers';

import { DonateAnalytics } from 'widgets/donate-analytics';

import { useGroupRole } from 'entities/group';

import { AUTHOR_ID } from 'shared/consts';
import { Skeleton } from 'shared/ui';

import { VisitAnalytics } from './VisitAnalytics';

export const AnalyticsPage = () => {
  const { groupId } = useParams<{ groupId: string }>();
  const { session, loading: authLoading } = useSession();

  const { isLoading: roleLoading } = useGroupRole(groupId, session?.user.id);

  if (authLoading || roleLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-8 px-4 py-8">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!session) return <Navigate to="/login" replace />;
  if (session.user.id !== AUTHOR_ID) return <Navigate to="/groups" replace />;

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-8">
      <header className="flex items-center gap-4">
        <Link to="/groups" className="text-sm text-slate-400 hover:text-slate-200">
          ← Назад к группам
        </Link>
        <h1 className="text-2xl font-bold text-slate-100">Аналитика</h1>
      </header>

      <VisitAnalytics userId={session.user.id} />
      <DonateAnalytics />
    </div>
  );
};
