import { useState } from 'react';

import { Link, Navigate, useParams } from 'react-router-dom';

import { useSession } from 'app/providers';

import { DonateAnalytics } from 'widgets/donate-analytics';
import { GroupPlayers } from 'widgets/group-players';
import { MergeProfiles } from 'widgets/merge-profiles';

import { useGroupRole } from 'entities/group';

import { Skeleton, Tabs } from 'shared/ui';

export const GroupPlayersPage = () => {
  const { groupId } = useParams<{ groupId: string }>();
  const { session, loading: authLoading } = useSession();

  const { isAdmin, isOwner, isLoading: roleLoading } = useGroupRole(groupId, session?.user.id);

  // Состояние для вкладок
  const [activeTab, setActiveTab] = useState<'real' | 'virtual' | 'merge' | 'donates'>('real');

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

  // Формируем список вкладок. Вкладку "Объединение" видит только владелец
  const tabs = [
    { id: 'real', label: '👤 Реальные' },
    { id: 'virtual', label: '👻 Виртуальные' },
    ...(isOwner ? [{ id: 'merge', label: '🔄 Объединение' }] : []),
    ...(isOwner ? [{ id: 'donates', label: '💰 Донаты' }] : []),
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-8">
      <header className="flex items-center gap-4">
        <Link to="/groups" className="text-sm text-slate-400 hover:text-slate-200">
          ← Назад к группам
        </Link>
        <h1 className="text-2xl font-bold text-slate-100">Управление игроками</h1>
      </header>

      <Tabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as typeof activeTab)}
      />

      <div className="pt-2">
        {activeTab === 'real' && <GroupPlayers groupId={groupId} activeTab="real" />}
        {activeTab === 'virtual' && <GroupPlayers groupId={groupId} activeTab="virtual" />}
        {activeTab === 'merge' && isOwner && <MergeProfiles groupId={groupId} />}
        {activeTab === 'donates' && isOwner && <DonateAnalytics groupId={groupId} />}
      </div>
    </div>
  );
};
