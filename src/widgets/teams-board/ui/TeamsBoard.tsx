import { useSession } from 'app/providers';

import { useGroupRole } from 'entities/group';
import { useSignups, useUpdateTeam, type SignupWithProfile } from 'entities/signup';

import type { TrainingRow, TeamKey } from 'shared/api/database.types';
import { cn } from 'shared/lib';
import { Skeleton } from 'shared/ui';

type TeamInfo = { key: TeamKey; name: string };

const PlayerChip = ({
  userId,
  name,
  team,
  canManage,
  isCaptain,
  activeTeams,
  isUpdating, // <-- Новый проп
  onChangeTeam,
}: {
  userId: string;
  name: string;
  team: string | null;
  canManage: boolean;
  isCaptain: boolean;
  activeTeams: TeamInfo[];
  isUpdating: boolean;
  onChangeTeam: (team: TeamKey | null) => void;
}) => {
  const { session } = useSession();
  const isMe = session?.user.id === userId;
  const disabled = !canManage || (isCaptain && isMe);

  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-slate-700 bg-slate-800 p-3 text-sm">
      <span className="font-medium text-slate-200">
        {name} {isMe && <span className="text-slate-400">(Вы)</span>}
      </span>

      {isUpdating ? (
        // Показываем скелетон, пока летит запрос на сервер
        <Skeleton className="mt-2 h-[42px] w-full" />
      ) : canManage && !disabled ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {activeTeams.map((t) => (
            <button
              key={t.key}
              onClick={() => onChangeTeam(t.key)}
              disabled={team === t.key}
              className={cn(
                'flex-1 rounded-md bg-slate-700 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-600 disabled:opacity-50',
                team === t.key && 'bg-green-600 hover:bg-green-600 disabled:opacity-100',
              )}
            >
              {t.name}
            </button>
          ))}
          {team && (
            <button
              onClick={() => onChangeTeam(null)}
              className="flex-1 rounded-md bg-red-900/60 py-2 text-sm font-medium text-red-200 transition-colors hover:bg-red-800"
            >
              ×
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
};

export const TeamsBoard = ({ training }: { training: TrainingRow }) => {
  const { session } = useSession();
  const { data: signups, isLoading } = useSignups(training.id);

  const { isCaptain, canManageTeams } = useGroupRole(training.group_id, session?.user.id);

  // Достаем variables и isPending из мутации
  const { mutate: updateTeam, isPending, variables } = useUpdateTeam(training.id);

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const allTeams: TeamKey[] = ['A', 'B', 'C', 'D'];
  const activeTeams: TeamInfo[] = allTeams.slice(0, training.team_count).map((key) => {
    const nameKey = `team_${key.toLowerCase()}_name` as keyof TrainingRow;
    return {
      key,
      name: (training[nameKey] as string) || `Команда ${key}`,
    };
  });

  const goingSignups = signups?.filter((s) => s.status === 'going') || [];
  const pool = goingSignups.filter((s) => !s.team);

  const handleAssign = (userId: string, team: TeamKey | null) => {
    updateTeam({ userId, team });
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
            activeTeams={activeTeams}
            // Передаем true только для того игрока, чей запрос сейчас в процессе
            isUpdating={isPending && variables?.userId === s.user_id}
            onChangeTeam={(t) => handleAssign(s.user_id, t)}
          />
        ))}
        {players.length === 0 && <span className="text-sm text-slate-500 italic">Пусто</span>}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-slate-100">Распределение по командам</h2>
      {!canManageTeams && (
        <p className="text-sm text-slate-400">Только капитан или админ может менять составы.</p>
      )}

      <div
        className={cn(
          'grid gap-4',
          activeTeams.length === 2 ? 'md:grid-cols-3' : 'md:grid-cols-2 lg:grid-cols-4',
        )}
      >
        {renderColumn('Ожидают', pool)}
        {activeTeams.map((teamInfo) => (
          <div key={teamInfo.key}>
            {renderColumn(
              teamInfo.name,
              goingSignups.filter((s) => s.team === teamInfo.key),
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
