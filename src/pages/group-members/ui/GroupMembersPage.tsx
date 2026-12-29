import { Navigate, useParams } from 'react-router-dom';

import { useSession } from 'app/providers';

import { GroupMembers } from 'widgets/group-members';

import { useGroupRole } from 'entities/group';

import { Skeleton } from 'shared/ui';

import { TelegramPollSettings } from './TelegramPollSettings';

export const GroupMembersPage = () => {
  const { groupId } = useParams<{ groupId: string }>();
  const { session, loading: authLoading } = useSession();

  const { isOwner, isAdmin, isLoading: roleLoading } = useGroupRole(groupId, session?.user.id);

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

  if (!isAdmin) return <Navigate to="/groups" replace />;

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-8">
      <header className="flex items-center gap-4">
        <h1 className="text-2xl font-bold text-slate-100">Управление группой</h1>
      </header>

      {isOwner && <TelegramPollSettings key={groupId} groupId={groupId} />}
      <GroupMembers groupId={groupId} isOwner={isOwner} />
    </div>
  );
};
