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
import { cn, isPastDate } from 'shared/lib'; // <-- Добавили isPastDate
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

  // Проверяем, прошла ли тренировка
  const isPast = isPastDate(training.date);

  // Если тренировка в прошлом, мы запрещаем редактирование (даже для админа)
  const canEdit = isAdmin && !isPast;
  const canDistribute = canManageTeams && !isPast;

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
      className="flex flex-col gap-1.5 rounded-lg border border-slate-700 bg-slate-800 p-2 text-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="truncate font-medium text-slate-200">{name}</span>
        {/* Кнопка удаления только если можно редактировать */}
        {canEdit && (
          <button
            onClick={() => removeSignup(userId)}
            className="text-slate-500 hover:text-red-400"
            title="Убрать с тренировки"
          >
            ×
          </button>
        )}
      </div>

      {/* Кнопки распределения только если можно редактировать */}
      {canDistribute && (
        <div className="mt-1 flex flex-wrap gap-1.5">
          {activeTeams.map((t) => (
            <button
              key={t.key}
              onClick={() => handleAssign(userId, t.key)}
              disabled={team === t.key}
              className={cn(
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

        {/* Показываем кнопку только если тренировка не прошла */}
        {canEdit && !isEditing && (
          <Button variant="secondary" onClick={() => setIsEditing(true)}>
            ✏️ Редактировать состав
          </Button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        {canEdit && isEditing && (
          <div className="flex flex-col gap-3 self-start rounded-xl border border-slate-800 bg-slate-900 p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-200">Выберите игроков</h3>
              <button
                onClick={() => setIsEditing(false)}
                className="text-xs text-slate-400 hover:text-slate-200"
              >
                Отмена
              </button>
            </div>

            <Input
              placeholder="Поиск по имени..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 text-sm"
            />

            <div className="flex max-h-[400px] flex-col gap-1 overflow-y-auto pr-1">
              {availablePlayers.map((p) => (
                <label
                  key={p.id}
                  className="flex cursor-pointer items-center gap-3 rounded border border-transparent p-2 text-sm transition-colors hover:bg-slate-800/50"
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
                  {searchQuery ? 'Никого не найдено' : 'Все игроки уже добавлены'}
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

        <div
          className={cn(
            'grid gap-3',
            canEdit && isEditing
              ? 'md:grid-cols-2 xl:grid-cols-3'
              : 'md:grid-cols-2 xl:grid-cols-4',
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
