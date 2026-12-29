import { useState } from 'react';

import { Link, Navigate } from 'react-router-dom';

import { AppVersion } from 'app/AppVersion';
import { useSession } from 'app/providers';
import { ThemeToggle } from 'app/ThemeToggle';

import { SignOutButton } from 'features/auth/sign-out';
import { DonateModal } from 'features/donate';
import { CreateGroupForm } from 'features/group/create-group';
import { JoinGroupForm } from 'features/group/join-group';

import { useGroups, useGroupRole, type GroupSummary } from 'entities/group';
import { logDonateClick } from 'entities/user';

import { AUTHOR_ID } from 'shared/consts';
import { convertRole } from 'shared/lib';
import { CopyButton, ScrollLayout, Skeleton } from 'shared/ui';

export const GroupsPage = () => {
  const { session, loading } = useSession();
  const { data: groups, isLoading } = useGroups();
  const [isDonateOpen, setIsDonateOpen] = useState(false);

  const handleDonateClick = () => {
    logDonateClick();
    setIsDonateOpen(true);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-8 px-4 py-8">
        <header className="flex items-center justify-between">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-9 w-24" />
        </header>
        <div className="space-y-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (!session) return <Navigate to="/login" replace />;

  const isAuthor = session.user.id === AUTHOR_ID;

  return (
    <>
      <ScrollLayout
        className="mx-auto max-w-3xl"
        contentClassName="space-y-2 px-4 pb-4"
        header={
          <header className="shrink-0 space-y-3 px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-4">
            <div className="flex items-center justify-between gap-3">
              <h1 className="text-2xl font-bold text-slate-100">Мои группы</h1>
              <SignOutButton />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <ThemeToggle />
              {isAuthor && (
                <Link
                  to="/analytics"
                  className="flex size-11 items-center justify-center rounded-full bg-blue-500/10 text-blue-400 transition-colors hover:bg-blue-500/20 active:scale-95"
                  title="Аналитика донатов"
                >
                  📊
                </Link>
              )}
              <button
                onClick={handleDonateClick}
                className="flex size-11 items-center justify-center rounded-full bg-amber-500/10 text-amber-500 transition-colors hover:bg-amber-500/20 active:scale-95"
                title="Поддержать автора"
              >
                <svg
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </button>
            </div>
          </header>
        }
        footer={
          <footer className="shrink-0 space-y-3 border-t border-slate-800 bg-slate-950 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            {isAuthor && <CreateGroupForm />}
            <JoinGroupForm />
            <AppVersion />
          </footer>
        }
      >
        {isLoading ? (
          <>
            <GroupSkeleton />
            <GroupSkeleton />
          </>
        ) : (
          <ul className="space-y-2">
            {groups?.map((g) => (
              <GroupRow key={g.id} group={g} userId={session.user.id} />
            ))}
            {!groups?.length && (
              <li className="rounded-lg border border-dashed border-slate-700 p-6 text-center text-slate-400">
                У вас пока нет групп. Введите код приглашения ниже, чтобы присоединиться.
              </li>
            )}
          </ul>
        )}
      </ScrollLayout>

      <DonateModal isOpen={isDonateOpen} onClose={() => setIsDonateOpen(false)} />
    </>
  );
};

const GroupRow = ({ group, userId }: { group: GroupSummary; userId: string }) => {
  // Достаем isAdmin и isOwner
  const { role, isAdmin } = useGroupRole(group.id, userId);

  return (
    <li className="relative isolate flex flex-col gap-3 rounded-lg border border-slate-800 bg-slate-900 px-4 py-3 transition-colors hover:border-slate-600 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <Link
          to={`/groups/${group.id}/trainings`}
          className="font-medium text-green-400 after:absolute after:inset-0 after:rounded-lg hover:text-green-300 focus-visible:after:ring-2 focus-visible:after:ring-green-400"
        >
          {group.name}
        </Link>
        {role && (
          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
            {convertRole(role)}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4 text-sm text-slate-400">
        {/* Ссылки на управление видны админам и владельцам */}
        {isAdmin && (
          <div className="hidden gap-4 md:flex">
            <Link
              to={`/groups/${group.id}/players`}
              className="relative z-10 text-slate-300 underline decoration-slate-600 underline-offset-4 hover:text-slate-100"
            >
              Игроки
            </Link>

            <Link
              to={`/groups/${group.id}/members`}
              className="relative z-10 text-slate-300 underline decoration-slate-600 underline-offset-4 hover:text-slate-100"
            >
              {role === 'owner' ? 'Настройки' : 'Роли'}
            </Link>
          </div>
        )}

        {/* Код видят админы и владельцы */}
        {isAdmin && (
          <div className="flex items-center gap-2">
            <span>Код:</span>
            <code className="rounded bg-slate-950 px-2 py-1 font-mono text-slate-200">
              {group.invite_code}
            </code>
            <CopyButton text={group.invite_code} className="relative z-10" />
          </div>
        )}
      </div>
    </li>
  );
};

const GroupSkeleton = () => (
  <div className="flex flex-col gap-2 rounded-lg border border-slate-800 bg-slate-900 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
    <div className="flex items-center gap-3">
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-5 w-16 rounded-full" />
    </div>
    <div className="flex items-center gap-2">
      <Skeleton className="h-5 w-28" />
      <Skeleton className="h-6 w-20" />
    </div>
  </div>
);
