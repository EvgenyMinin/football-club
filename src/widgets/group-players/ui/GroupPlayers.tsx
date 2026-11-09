import { useState } from 'react';

import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { useGroupPlayers, useCreatePlayer, useUpdatePlayerName } from 'entities/group';

import { Button, Input, Skeleton } from 'shared/ui';

const playerSchema = z.object({
  name: z.string().min(2, 'Минимум 2 символа'),
});
type PlayerInput = z.infer<typeof playerSchema>;

// Компонент строки игрока с возможностью редактирования
const PlayerRow = ({
  player,
  groupId,
}: {
  player: { id: string; name: string };
  groupId: string;
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const updateName = useUpdatePlayerName(groupId);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PlayerInput>({
    resolver: zodResolver(playerSchema),
    defaultValues: { name: player.name },
  });

  const onSubmit = (values: PlayerInput) => {
    updateName.mutate(
      { userId: player.id, name: values.name },
      { onSuccess: () => setIsEditing(false) },
    );
  };

  const handleCancel = () => {
    reset({ name: player.name });
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex flex-col gap-2 border-b border-slate-800/50 p-4 last:border-0"
      >
        <div className="flex items-start gap-2">
          <div className="flex-1">
            <Input placeholder="Имя игрока" {...register('name')} />
            {errors.name && <div className="mt-1 text-xs text-red-400">{errors.name.message}</div>}
          </div>
        </div>
        <div className="flex gap-2">
          <Button type="submit" isLoading={updateName.isPending} className="flex-1">
            Сохранить
          </Button>
          <Button type="button" variant="secondary" onClick={handleCancel} className="flex-1">
            Отмена
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex items-center justify-between border-b border-slate-800/50 p-4 last:border-0">
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-800 text-xs font-bold text-slate-400">
          {player.name.slice(0, 2).toUpperCase()}
        </div>
        <span className="font-medium text-slate-200">{player.name}</span>
      </div>

      <button
        onClick={() => setIsEditing(true)}
        className="text-slate-500 transition-colors hover:text-slate-200"
        title="Редактировать имя"
      >
        <svg
          className="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
          />
        </svg>
      </button>
    </div>
  );
};

export const GroupPlayers = ({ groupId }: { groupId: string }) => {
  const { data: players, isLoading } = useGroupPlayers(groupId);
  const createPlayer = useCreatePlayer(groupId);
  const [isAdding, setIsAdding] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PlayerInput>({
    resolver: zodResolver(playerSchema),
    defaultValues: { name: '' },
  });

  const onSubmit = (values: PlayerInput) => {
    createPlayer.mutate(values.name, {
      onSuccess: () => reset(),
    });
  };

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-100">Игроки ({players?.length || 0})</h2>
        <Button variant="secondary" onClick={() => setIsAdding(!isAdding)}>
          {isAdding ? 'Отмена' : '+ Добавить игрока'}
        </Button>
      </div>

      {isAdding && (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex items-start gap-2 rounded-xl border border-slate-800 bg-slate-900 p-4"
        >
          <div className="flex-1">
            <Input placeholder="Имя игрока" {...register('name')} />
            {errors.name && <div className="mt-1 text-xs text-red-400">{errors.name.message}</div>}
          </div>
          <Button type="submit" isLoading={createPlayer.isPending}>
            Сохранить
          </Button>
        </form>
      )}

      <div className="divide-y divide-slate-800/50 rounded-xl border border-slate-800 bg-slate-900">
        {players?.map((p) => (
          <PlayerRow key={p.id} player={p} groupId={groupId} />
        ))}
        {players?.length === 0 && (
          <div className="p-6 text-center text-slate-400">
            Список пуст. Добавьте первого игрока.
          </div>
        )}
      </div>
    </div>
  );
};
