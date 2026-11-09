import { useState } from 'react';

import { useSession } from 'app/providers';

import { useGroupPlayers, useGroupRole } from 'entities/group';
import {
  useAdminAddSignup,
  useAdminRemoveSignup,
  useSignups,
  useUpdateTeam,
} from 'entities/signup';

import type { TrainingRow, TeamKey } from 'shared/api/database.types';
import { cn } from 'shared/lib';
import { Input, Skeleton } from 'shared/ui';

export const TeamsBoard = ({ training }: { training: TrainingRow }) => {
  const { session } = useSession();
  const [searchQuery, setSearchQuery] = useState('');

  const { data: allPlayers, isLoading: playersLoading } = useGroupPlayers(training.group_id);
  const { data: signups, isLoading: signupsLoading } = useSignups(training.id);

  const { isAdmin, canManageTeams } = useGroupRole(training.group_id, session?.user.id);

  const { mutate: updateTeam } = useUpdateTeam(training.id);
  const { mutate: addSignup, isPending: isAdding } = useAdminAddSignup(training.id);
  const { mutate: removeSignup } = useAdminRemoveSignup(training.id);

  if (playersLoading || signupsLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-4">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const goingSignups = signups?.filter((s) => s.status === 'going') || [];

  const availablePlayers =
    allPlayers?.filter((p) => {
      const isNotAdded = !goingSignups.some((s) => s.user_id === p.id);
      const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
      return isNotAdded && matchesSearch;
    }) || [];

  const allTeams: TeamKey[] = ['A', 'B', 'C', 'D'];

  // Создаем массив команд с ключами и названиями
  const activeTeams = allTeams.slice(0, training.team_count).map((key) => {
    const nameKey = `team_${key.toLowerCase()}_name` as keyof TrainingRow;
    return {
      key,
      name: (training[nameKey] as string) || `Команда ${key}`,
    };
  });

  const pool = goingSignups.filter((s) => !s.team);

  const handleAssign = (userId: string, team: TeamKey | null) => {
    updateTeam({ userId, team });
  };

  // Теперь renderPlayerChip принимает массив команд с названиями
  const renderPlayerChip = (userId: string, name: string, team: string | null) => (
    <div
      key={userId}
      className="flex flex-col gap-1.5 rounded-lg border border-slate-700 bg-slate-800 p-2 text-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="truncate font-medium text-slate-200">{name}</span>
        {isAdmin && (
          <button
            onClick={() => removeSignup(userId)}
            className="text-slate-500 hover:text-red-400"
            title="Убрать с тренировки"
          >
            ×
          </button>
        )}
      </div>

      {canManageTeams && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {activeTeams.map((t) => (
            <button
              key={t.key}
              onClick={() => handleAssign(userId, t.key)}
              disabled={team === t.key}
              className={cn(
                // Заменили py-1 на py-2.5 и text-xs на text-sm
                'flex-1 rounded-md bg-slate-700 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-600 disabled:opacity-50',
                team === t.key && 'bg-green-600 hover:bg-green-600 disabled:opacity-100',
              )}
            >
              {t.name}
            </button>
          ))}
          {team && (
            <button
              onClick={() => handleAssign(userId, null)}
              // Сделали кнопку сброса тоже крупнее
              className="flex-1 rounded-md bg-red-900/50 py-2.5 text-sm font-medium text-red-200 transition-colors hover:bg-red-800"
            >
              Сброс
            </button>
          )}
        </div>
      )}
    </div>
  );

  const renderColumn = (title: string, players: typeof goingSignups) => (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-3">
      <h3 className="font-bold text-slate-300">
        {title} ({players.length})
      </h3>
      <div className="flex flex-col gap-2">
        {players.map((s) => renderPlayerChip(s.user_id, s.profile?.name || 'Игрок', s.team))}
        {players.length === 0 && <span className="text-sm text-slate-500 italic">Пусто</span>}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-100">Состав на тренировку</h2>
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        {/* Левая колонка: Все игроки группы */}
        {isAdmin && (
          <div className="flex flex-col gap-3 self-start rounded-xl border border-slate-800 bg-slate-900 p-4">
            <h3 className="font-bold text-slate-200">Добавить игрока</h3>

            <Input
              placeholder="Поиск по имени..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 text-sm"
            />

            <div className="flex max-h-[500px] flex-col gap-1 overflow-y-auto pr-1">
              {availablePlayers.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded border border-slate-800 p-2 text-sm"
                >
                  <span className="truncate text-slate-300">{p.name}</span>
                  <button
                    onClick={() => addSignup(p.id)}
                    disabled={isAdding}
                    className="ml-2 shrink-0 rounded bg-green-900/30 px-2 py-1 text-xs text-green-400 hover:bg-green-900/50 disabled:opacity-50"
                  >
                    + Добавить
                  </button>
                </div>
              ))}
              {availablePlayers.length === 0 && (
                <div className="py-2 text-center text-xs text-slate-500">
                  {searchQuery ? 'Никого не найдено' : 'Все игроки уже добавлены'}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Правая часть: Команды */}
        <div
          className={cn(
            'grid gap-3',
            activeTeams.length === 2 ? 'md:grid-cols-3' : 'md:grid-cols-2 xl:grid-cols-4',
          )}
        >
          {renderColumn('Ожидают', pool)}
          {activeTeams.map((t) => (
            <div key={t.key}>
              {renderColumn(
                t.name,
                goingSignups.filter((s) => s.team === t.key),
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
