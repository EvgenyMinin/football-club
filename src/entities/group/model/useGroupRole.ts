import { useQuery } from '@tanstack/react-query';

import type { MemberRole } from 'shared/api/database.types';
import { qk } from 'shared/api/queryKeys';

import { fetchGroupRole } from '../api/groupApi';

export interface GroupRoleInfo {
  role: MemberRole | null;
  isLoading: boolean;
  isOwner: boolean;
  isAdmin: boolean;
  isCaptain: boolean;
  isPlayer: boolean;
  canManageTeams: boolean;
}

export const useGroupRole = (
  groupId?: string | null,
  userId?: string | null,
): GroupRoleInfo => {
  const { data: role = null, isLoading } = useQuery({
    queryKey: qk.group.role(groupId ?? '', userId ?? ''),
    queryFn: () => fetchGroupRole(groupId!, userId!),
    enabled: !!groupId && !!userId,
    staleTime: 5 * 60_000,
  });

  return {
    role,
    isLoading,
    isOwner: role === 'owner',
    isAdmin: role === 'owner' || role === 'admin',
    isCaptain: role === 'captain',
    isPlayer: role === 'player',
    canManageTeams:
      role !== null && ['owner', 'admin', 'captain'].includes(role),
  };
};
