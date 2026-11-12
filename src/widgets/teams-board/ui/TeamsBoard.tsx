import { useState } from 'react';

import { useSession } from 'app/providers';

import { useGroupPlayers, useGroupRole } from 'entities/group';
import {
  useAdminAddSignupsBulk,
  useAdminRemoveSignup,
  useSignups,
  useUpdateTeam,
} from 'entities/signup';

import type { TrainingRow, TeamKey } from 'shared/api/database.types';
import { cn, isPastDate } from 'shared/lib';
import { Button, Input, Skeleton } from 'shared/ui';

export const TeamsBoard = ({ training }: { training: TrainingRow }) => {
  const { session } = useSession();

  const [searchQuery, setSearchQuery] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [selectedPlayers, setSelectedPlayers] = useState<string[]>([]);

  const { data: allPlayers, isLoading: playersLoading } = useGroupPlayers(training.group_id);
  const { data: signups, isLoading: signupsLoading } = useSignups(training.id);

  const { isAdmin, canManageTeams } = useGroupRole(training.group_id, session?.user.id);

  const { mutate: updateTeam } = useUpdateTeam(training.id);
  const { mutate: addSignupsBulk, isPending: isAdding } = useAdminAddSignupsBulk(training.id);
  const { mutate: removeSignup } = useAdminRemoveSignup(training.id);

  const isPast = isPastDate(training.date) || training.is_completed;
  const canEdit = isAdmin && !isPast;
  const canDistribute = canManageTeams && !isPast;

  if (playersLoading || signupsLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-3">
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

  const handleAddSelected = () => {
    if (selectedPlayers.length === 0) return;
    addSignupsBulk(selectedPlayers, {
      onSuccess: () => {
        setSelectedPlayers([]);
        setIsEditing(false);
      },
    });
  };

  const togglePlayerSelection = (userId: string) => {
    setSelectedPlayers((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId],
    );
  };

  const renderPlayerChip = (userId: string, name: string, team: string | null) => (
    <div
      key={userId}
      className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-800 p-2.5 text-sm shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="truncate font-semibold text-slate-200" title={name}>
          {name}
        </span>
        {canEdit && (
          <button
            onClick={() => removeSignup(userId)}
            className="shrink-0 text-slate-500 hover:text-red-400"
            title="Убрать с тренировки"
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {canDistribute && (
        <div className="mt-1 grid grid-cols-2 gap-1.5">
          {activeTeams.map((t) => (
            <button
              key={t.key}
              onClick={() => handleAssign(userId, t.key)}
              disabled={team === t.key}
              className={cn(
                // Добавили truncate и whitespace-nowrap, чтобы текст не ломал кнопку
                'truncate rounded bg-slate-700 px-1.5 py-2 text-[12px] font-medium whitespace-nowrap text-white transition-colors hover:bg-slate-600 disabled:opacity-50',
                team === t.key && 'bg-green-600 hover:bg-green-600 disabled:opacity-100',
              )}
            >
              {t.name}
            </button>
          ))}
          {team && (
            <button
              onClick={() => handleAssign(userId, null)}
              className={cn(
                'truncate rounded bg-red-900/40 px-1.5 py-2 text-[12px] font-medium whitespace-nowrap text-red-300 transition-colors hover:bg-red-800 hover:text-white',
                activeTeams.length % 2 !== 0 ? 'col-span-2' : 'col-span-1',
              )}
            >
              Сброс
            </button>
          )}
        </div>
      )}
    </div>
  );

  const renderColumn = (title: string, players: typeof goingSignups, isPool = false) => (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-xl border p-3',
        isPool ? 'border-slate-700 bg-slate-800/30' : 'border-slate-800 bg-slate-900/80',
      )}
    >
      <h3 className="flex items-center justify-between text-sm font-bold tracking-wider text-slate-400 uppercase">
        <span className="truncate pr-2">{title}</span>
        <span className="shrink-0 rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
          {players.length}
        </span>
      </h3>
      <div className="flex flex-col gap-2">
        {players.map((s) => renderPlayerChip(s.user_id, s.profile?.name || 'Игрок', s.team))}
        {players.length === 0 && (
          <div className="flex h-20 items-center justify-center rounded-lg border border-dashed border-slate-800 text-xs text-slate-500 italic">
            Пусто
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-100">Состав на тренировку</h2>

        {canEdit && !isEditing && (
          <Button variant="secondary" onClick={() => setIsEditing(true)}>
            ✏️ Редактировать
          </Button>
        )}
      </div>

      {/* 
        ГЛАВНЫЙ ФИКС: сетка [300px_1fr] применяется ТОЛЬКО если isEditing === true. 
        Если панель закрыта, контейнер остается обычным блоком на всю ширину.
      */}
      <div
        className={cn(
          'grid items-start gap-6',
          canEdit && isEditing ? 'lg:grid-cols-[300px_1fr]' : 'grid-cols-1',
        )}
      >
        {canEdit && isEditing && (
          <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4 shadow-xl lg:sticky lg:top-24">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-200">Добавить игроков</h3>
              <button
                onClick={() => setIsEditing(false)}
                className="text-xs text-slate-400 hover:text-slate-200"
              >
                Закрыть
              </button>
            </div>

            <Input
              placeholder="Поиск..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 text-sm"
            />

            <div className="flex max-h-[400px] flex-col gap-1 overflow-y-auto pr-1">
              {availablePlayers.map((p) => (
                <label
                  key={p.id}
                  className="flex cursor-pointer items-center gap-3 rounded border border-transparent p-2 text-sm transition-colors hover:bg-slate-800"
                >
                  <input
                    type="checkbox"
                    checked={selectedPlayers.includes(p.id)}
                    onChange={() => togglePlayerSelection(p.id)}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-700 text-green-600 focus:ring-green-500 focus:ring-offset-slate-900"
                  />
                  <span className="truncate text-slate-300">{p.name}</span>
                </label>
              ))}
              {availablePlayers.length === 0 && (
                <div className="py-2 text-center text-xs text-slate-500">
                  {searchQuery ? 'Не найдено' : 'Все добавлены'}
                </div>
              )}
            </div>

            <Button
              onClick={handleAddSelected}
              disabled={selectedPlayers.length === 0 || isAdding}
              isLoading={isAdding}
              className="mt-2 w-full"
            >
              Добавить ({selectedPlayers.length})
            </Button>
          </div>
        )}

        {/* Сама сетка команд */}
        <div
          className={cn(
            'grid w-full gap-4',
            'grid-cols-1 md:grid-cols-2',
            // Если открыта панель редактирования, не даем колонкам сильно сжаться
            canEdit && isEditing
              ? 'xl:grid-cols-3'
              : activeTeams.length === 2
                ? 'lg:grid-cols-3'
                : activeTeams.length === 3
                  ? 'lg:grid-cols-4'
                  : 'lg:grid-cols-5',
          )}
        >
          {renderColumn('Ожидают', pool, true)}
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
