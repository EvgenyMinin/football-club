import { Link, Navigate } from 'react-router-dom';

import { useSession } from 'app/providers';

import { SignOutButton } from 'features/auth/sign-out';
import { JoinGroupForm } from 'features/group/join-group';

import { useGroups, useGroupRole, type GroupSummary } from 'entities/group';

import { Skeleton } from 'shared/ui';

export const GroupsPage = () => {
  const { session, loading } = useSession();
  const { data: groups, isLoading } = useGroups();

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-8 px-4 py-8">
        <header className="flex items-center justify-between">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-9 w-20" />
        </header>
        <div className="space-y-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      </div>
    );
  }
  if (!session) return <Navigate to="/login" replace />;

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-100">Мои группы</h1>
        <SignOutButton />
      </header>

      <section className="space-y-2">
        {isLoading ? (
          <div className="text-slate-400">Загрузка групп…</div>
        ) : (
          <ul className="space-y-2">
            {groups?.map((g) => (
              <GroupRow key={g.id} group={g} userId={session.user.id} />
            ))}
            {!groups?.length && (
              <li className="rounded-lg border border-dashed border-slate-700 p-6 text-center text-slate-400">
                Пока нет групп — создайте первую
              </li>
            )}
          </ul>
        )}
      </section>

      <div className="grid gap-6">
        {/* TODO дать возможность создавать группы другим людям
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
          <CreateGroupForm />
        </div> */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
          <JoinGroupForm />
        </div>
      </div>
    </div>
  );
};

const GroupRow = ({ group, userId }: { group: GroupSummary; userId: string }) => {
  const { role, isAdmin } = useGroupRole(group.id, userId);

  return (
    <li className="flex flex-col gap-2 rounded-lg border border-slate-800 bg-slate-900 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <Link
          to={`/groups/${group.id}/trainings`}
          className="font-medium text-green-400 hover:text-green-300"
        >
          {group.name}
        </Link>
        {role && (
          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
            {role}
          </span>
        )}
      </div>

      {isAdmin && (
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <span>Код для приглашения:</span>
          <code className="rounded bg-slate-800 px-2 py-0.5 font-mono text-slate-200">
            {group.invite_code}
          </code>
        </div>
      )}
    </li>
  );
};
