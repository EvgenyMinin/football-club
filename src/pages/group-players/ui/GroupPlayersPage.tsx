import { Link, Navigate, useParams } from 'react-router-dom';

import { useSession } from 'app/providers';

import { GroupPlayers } from 'widgets/group-players';

import { useGroupRole } from 'entities/group';

import { Skeleton } from 'shared/ui';

export const GroupPlayersPage = () => {
  const { groupId } = useParams<{ groupId: string }>();
  const { session, loading: authLoading } = useSession();

  // Проверяем права (добавлять игроков может только админ/владелец)
  const { isAdmin, isLoading: roleLoading } = useGroupRole(groupId, session?.user.id);

  if (authLoading || roleLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-8 px-4 py-8">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!session) return <Navigate to="/login" replace />;
  if (!groupId) return <Navigate to="/groups" replace />;

  // Если не админ, отправляем обратно в группы
  if (!isAdmin) return <Navigate to="/groups" replace />;

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-8">
      <header className="flex items-center gap-4">
        <Link to="/groups" className="text-sm text-slate-400 hover:text-slate-200">
          ← Назад к группам
        </Link>
        <h1 className="text-2xl font-bold text-slate-100">Игроки группы</h1>
      </header>

      <GroupPlayers groupId={groupId} />
    </div>
  );
};
