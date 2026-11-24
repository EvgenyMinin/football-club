import { useState } from 'react';

import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { useSession } from 'app/providers';

import { AvatarUploader } from 'features/profile/upload-avatar';

import {
  useGroupPlayers,
  useCreatePlayer,
  useUpdatePlayerName,
  useGroupRole,
  useDeletePlayer,
} from 'entities/group';

import type { MemberRole } from 'shared/api/database.types';
import { convertRole } from 'shared/lib';
import { Button, ConfirmModal, Input, Skeleton } from 'shared/ui';

const playerSchema = z.object({
  name: z.string().min(2, 'Минимум 2 символа'),
});
type PlayerInput = z.infer<typeof playerSchema>;

const PlayerRow = ({
  player,
  groupId,
  isAdmin,
  isOwner,
}: {
  player: {
    id: string;
    name: string;
    role: MemberRole;
    is_virtual: boolean;
    avatar_url?: string | null;
  };
  groupId: string;
  isAdmin: boolean;
  isOwner: boolean;
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const updateName = useUpdatePlayerName(groupId);
  const deletePlayer = useDeletePlayer(groupId);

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

  const canEditThisPlayer = isOwner || (isAdmin && player.is_virtual);
  const canDeleteThisPlayer = canEditThisPlayer;

  if (isEditing) {
    return (
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex flex-col gap-4 border-b border-slate-800/50 p-4 last:border-0"
      >
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-800 text-sm font-bold text-slate-400">
            {player.avatar_url ? (
              <img
                src={player.avatar_url}
                alt={player.name}
                className="h-full w-full object-cover"
              />
            ) : (
              player.name.slice(0, 2).toUpperCase()
            )}
          </div>

          <div className="flex-1">
            <Input placeholder="Имя игрока" {...register('name')} />
            {errors.name && <div className="mt-1 text-xs text-red-400">{errors.name.message}</div>}
          </div>
        </div>

        <AvatarUploader userId={player.id} />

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
    <>
      <div className="flex items-center justify-between border-b border-slate-800/50 p-4 last:border-0">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-800 text-xs font-bold text-slate-400">
            {player.avatar_url ? (
              <img
                src={player.avatar_url}
                alt={player.name}
                className="h-full w-full object-cover"
              />
            ) : player.is_virtual ? (
              <span className="text-blue-300">{player.name.slice(0, 2).toUpperCase()}</span>
            ) : (
              player.name.slice(0, 2).toUpperCase()
            )}
          </div>

          <span className="font-medium text-slate-200">{player.name}</span>

          {player.is_virtual && (
            <span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] text-slate-400">
              👻 {convertRole(player.role)}
            </span>
          )}

          {!player.is_virtual && (
            <span className="text-xs text-slate-500">{convertRole(player.role)}</span>
          )}
        </div>

        <div className="flex items-center gap-3">
          {canEditThisPlayer && (
            <button
              onClick={() => setIsEditing(true)}
              className="text-slate-500 transition-colors hover:text-slate-200"
              title="Редактировать"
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
          )}
          {canDeleteThisPlayer && (
            <button
              onClick={() => setIsDeleteModalOpen(true)}
              className="text-slate-500 transition-colors hover:text-red-400"
              title="Удалить игрока"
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
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
            </button>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={() => {
          deletePlayer.mutate(player.id, {
            onSuccess: () => setIsDeleteModalOpen(false),
          });
        }}
        isLoading={deletePlayer.isPending}
        title="Удалить игрока?"
        message={`Вы уверены, что хотите удалить профиль «${player.name}»? Вся его статистика (голы, передачи) будет безвозвратно стерта.`}
        confirmText="Удалить"
        variant="danger"
        error={deletePlayer.error?.message}
      />
    </>
  );
};

export const GroupPlayers = ({
  groupId,
  activeTab,
}: {
  groupId: string;
  activeTab: 'real' | 'virtual';
}) => {
  const { session } = useSession();
  const { data: players, isLoading } = useGroupPlayers(groupId);
  const createPlayer = useCreatePlayer(groupId);
  const [isAdding, setIsAdding] = useState(false);

  const { isAdmin, isOwner } = useGroupRole(groupId, session?.user.id);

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

  // Фильтруем игроков по вкладке
  const filteredPlayers =
    players?.filter((p) => (activeTab === 'real' ? !p.is_virtual : p.is_virtual)) || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-100">
          {activeTab === 'real' ? 'Реальные игроки' : 'Вирт. игроки'} ({filteredPlayers.length})
        </h2>

        {/* Добавлять виртуальных игроков можно на любой вкладке, если ты админ */}
        {isAdmin && activeTab === 'virtual' && (
          <Button variant="secondary" onClick={() => setIsAdding(!isAdding)}>
            {isAdding ? 'Отмена' : '+ Добавить'}
          </Button>
        )}
      </div>

      {isAdding && isAdmin && activeTab === 'virtual' && (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:flex-row sm:items-start"
        >
          <div className="flex-1">
            <Input placeholder="Имя и Фамилия" {...register('name')} />
            {errors.name && <div className="mt-1 text-xs text-red-400">{errors.name.message}</div>}
          </div>
          <Button type="submit" isLoading={createPlayer.isPending} className="w-full sm:w-auto">
            Сохранить
          </Button>
        </form>
      )}

      <div className="divide-y divide-slate-800/50 rounded-xl border border-slate-800 bg-slate-900">
        {filteredPlayers.map((p) => (
          <PlayerRow key={p.id} player={p} groupId={groupId} isAdmin={isAdmin} isOwner={isOwner} />
        ))}
        {filteredPlayers.length === 0 && (
          <div className="p-6 text-center text-slate-400">
            {activeTab === 'real' ? 'Нет реальных игроков.' : 'Нет виртуальных игроков.'}
          </div>
        )}
      </div>
    </div>
  );
};
