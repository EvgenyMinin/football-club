import { useSession } from 'app/providers';

import { useGroupRole } from 'entities/group';
import { useSignups, useUpdateTeam, type SignupWithProfile } from 'entities/signup';

import type { TrainingRow } from 'shared/api/database.types';
import { cn } from 'shared/lib';
import { Skeleton } from 'shared/ui';

// Компонент чипа игрока
const PlayerChip = ({
  userId,
  name,
  team,
  canManage,
  isCaptain,
  onChangeTeam,
}: {
  userId: string;
  name: string;
  team: string | null;
  canManage: boolean;
  isCaptain: boolean;
  onChangeTeam: (team: 'A' | 'B' | null) => void;
}) => {
  const { session } = useSession();
  const isMe = session?.user.id === userId;

  // Капитан не может менять команду себе
  const disabled = !canManage || (isCaptain && isMe);

  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-slate-700 bg-slate-800 p-3 text-sm">
      <span className="font-medium text-slate-200">
        {name} {isMe && <span className="text-slate-400">(Вы)</span>}
      </span>

      {canManage && !disabled && (
        <div className="mt-2 flex gap-2">
          <button
            onClick={() => onChangeTeam('A')}
            disabled={team === 'A'}
            className={cn(
              'flex-1 rounded-md bg-slate-700 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-600 disabled:opacity-50',
              team === 'A' && 'bg-green-600 hover:bg-green-600 disabled:opacity-100',
            )}
          >
            A
          </button>
          <button
            onClick={() => onChangeTeam('B')}
            disabled={team === 'B'}
            className={cn(
              'flex-1 rounded-md bg-slate-700 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-600 disabled:opacity-50',
              team === 'B' && 'bg-blue-600 hover:bg-blue-600 disabled:opacity-100',
            )}
          >
            B
          </button>
          {team && (
            <button
              onClick={() => onChangeTeam(null)}
              className="flex-1 rounded-md bg-red-900/60 py-2 text-sm font-medium text-red-200 transition-colors hover:bg-red-800"
              title="Убрать из команды"
            >
              ×
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export const TeamsBoard = ({ training }: { training: TrainingRow }) => {
  const { session } = useSession();
  const { data: signups, isLoading } = useSignups(training.id);

  const { isCaptain, canManageTeams } = useGroupRole(training.group_id, session?.user.id);
  const updateTeam = useUpdateTeam(training.id);

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const goingSignups = signups?.filter((s) => s.status === 'going') || [];

  const pool = goingSignups.filter((s) => !s.team);
  const teamA = goingSignups.filter((s) => s.team === 'A');
  const teamB = goingSignups.filter((s) => s.team === 'B');

  const handleAssign = (userId: string, team: 'A' | 'B' | null) => {
    updateTeam.mutate({ userId, team });
  };

  const renderColumn = (title: string, players: SignupWithProfile[]) => (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4">
      <h3 className="font-bold text-slate-300">
        {title} ({players.length})
      </h3>
      <div className="flex flex-col gap-2">
        {players.map((s) => (
          <PlayerChip
            key={s.user_id}
            userId={s.user_id}
            name={s.profile?.name || 'Игрок'}
            team={s.team}
            canManage={canManageTeams}
            isCaptain={isCaptain}
            onChangeTeam={(t) => handleAssign(s.user_id, t)}
          />
        ))}
        {players.length === 0 && <span className="text-sm text-slate-500 italic">Пусто</span>}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-100">Распределение по командам</h2>
      </div>

      {!canManageTeams && (
        <p className="text-sm text-slate-400">Только капитан или админ может менять составы.</p>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {renderColumn('Ожидают', pool)}
        {renderColumn('Команда A', teamA)}
        {renderColumn('Команда B', teamB)}
      </div>
    </div>
  );
};
