import { useSession } from 'app/providers';

import { useGroupMembers, useUpdateMemberRole } from 'entities/group';

import type { MemberRole } from 'shared/api/database.types';
import { Skeleton } from 'shared/ui';

const ROLES: { value: MemberRole; label: string }[] = [
  { value: 'player', label: '⚽ Игрок' },
  { value: 'captain', label: '🎽 Капитан' },
  { value: 'admin', label: '🛡 Админ' },
  { value: 'owner', label: '👑 Владелец' },
];

export const GroupMembers = ({ groupId }: { groupId: string }) => {
  const { session } = useSession();
  const { data: members, isLoading } = useGroupMembers(groupId);
  const updateRole = useUpdateMemberRole(groupId);

  if (isLoading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }

  const handleRoleChange = (userId: string, newRole: MemberRole) => {
    if (userId === session?.user.id && newRole !== 'owner') {
      if (
        !window.confirm(
          'Вы уверены, что хотите снять с себя роль владельца? Вы потеряете доступ к управлению группой.',
        )
      ) {
        return;
      }
    }
    updateRole.mutate({ userId, role: newRole });
  };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-slate-100">Участники группы</h2>
      <div className="divide-y divide-slate-800/50 rounded-xl border border-slate-800 bg-slate-900">
        {members?.map((member) => (
          <div key={member.user_id} className="flex items-center justify-between p-4">
            <div className="font-medium text-slate-200">
              {member.profile?.name || 'Игрок'}
              {member.user_id === session?.user.id && (
                <span className="ml-2 rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-400">
                  Это вы
                </span>
              )}
            </div>

            <select
              value={member.role}
              onChange={(e) => handleRoleChange(member.user_id, e.target.value as MemberRole)}
              disabled={updateRole.isPending && updateRole.variables?.userId === member.user_id}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-slate-100 focus:border-green-500 focus:outline-none disabled:opacity-50"
            >
              {ROLES.map((r) => (
                <option
                  key={r.value}
                  value={r.value}
                  disabled={r.value === 'owner' && member.role !== 'owner'}
                >
                  {r.label}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </div>
  );
};
