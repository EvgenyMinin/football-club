import { useSession } from 'app/providers';

import { useGroupMembers, useUpdateMemberRole } from 'entities/group';

import type { MemberRole } from 'shared/api/database.types';
import { Skeleton } from 'shared/ui';

const ROLES = [
  {
    value: 'owner',
    label: 'Владелец',
    description:
      'Все права админа, управление ролями админов, объединение профилей и настройка опросов в Telegram.',
  },
  {
    value: 'admin',
    label: 'Админ',
    description:
      'Все права капитана. Назначает роли игрока и капитана и управляет виртуальными игроками.',
  },
  {
    value: 'captain',
    label: 'Капитан',
    description:
      'Создаёт и завершает сборы, распределяет участников по командам, создаёт матчи, вносит и публикует статистику.',
  },
  {
    value: 'player',
    label: 'Игрок',
    description:
      'Записывается на сборы, смотрит результаты и статистику, голосует за MVP после участия в сборе.',
  },
] as const satisfies readonly { value: MemberRole; label: string; description: string }[];

export const GroupMembers = ({ groupId, isOwner }: { groupId: string; isOwner: boolean }) => {
  const { session } = useSession();
  const { data: members, isLoading, isError } = useGroupMembers(groupId);
  const updateRole = useUpdateMemberRole(groupId);

  const handleRoleChange = (userId: string, newRole: MemberRole) => {
    if (
      isOwner &&
      userId === session?.user.id &&
      newRole !== 'owner' &&
      !window.confirm('Снять с себя роль владельца? Вы потеряете права владельца группы.')
    ) {
      return;
    }
    updateRole.mutate({ userId, role: newRole });
  };

  return (
    <div className="space-y-4">
      <details className="rounded-xl border border-slate-800 bg-slate-900 p-4">
        <summary className="cursor-pointer font-semibold text-slate-100">Что могут роли</summary>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          {ROLES.map(({ value, label, description }) => (
            <div key={value}>
              <dt className="font-semibold text-slate-200">{label}</dt>
              <dd className="mt-1 text-slate-400">{description}</dd>
            </div>
          ))}
        </dl>
      </details>

      <section className="rounded-xl border border-slate-800 bg-slate-900">
        <h2 className="px-4 pt-4 font-semibold text-slate-100">Участники группы</h2>
        {isLoading && <Skeleton className="m-4 h-20" />}
        {isError && (
          <p className="p-4 text-sm text-red-400">Не удалось загрузить список участников.</p>
        )}
        <ul className="divide-y divide-slate-800/50">
          {members?.map((member) => {
            const canEdit = isOwner || member.role === 'player' || member.role === 'captain';
            const options = ROLES.filter(
              ({ value }) =>
                value === member.role || (value !== 'owner' && (isOwner || value !== 'admin')),
            );
            const name = member.profile?.name || 'Игрок';

            return (
              <li key={member.user_id} className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0 font-medium wrap-anywhere text-slate-200">
                  {name}
                  {member.user_id === session?.user.id && (
                    <span className="ml-2 text-xs text-slate-400">Это вы</span>
                  )}
                </div>

                {canEdit ? (
                  <select
                    aria-label={`Роль: ${name}`}
                    value={member.role}
                    onChange={(event) =>
                      handleRoleChange(member.user_id, event.target.value as MemberRole)
                    }
                    disabled={updateRole.isPending}
                    className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-slate-100 disabled:opacity-50"
                  >
                    {options.map(({ value, label }) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="text-sm text-slate-300">
                    {ROLES.find(({ value }) => value === member.role)?.label}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        {updateRole.isError && (
          <p role="alert" className="px-4 pb-4 text-sm text-red-400">
            {updateRole.error.message}
          </p>
        )}
      </section>
    </div>
  );
};
