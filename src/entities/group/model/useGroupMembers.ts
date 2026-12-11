import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { MemberRole } from 'shared/api/database.types';
import { qk } from 'shared/api/queryKeys';

import { fetchGroupMembers, updateMemberRole } from '../api/groupApi';

export const useGroupMembers = (groupId: string) =>
  useQuery({
    queryKey: ['group', groupId, 'members'],
    queryFn: () => fetchGroupMembers(groupId),
    enabled: !!groupId,
  });

export const useUpdateMemberRole = (groupId: string) => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: MemberRole }) =>
      updateMemberRole(groupId, userId, role),
    onSuccess: (_, { userId }) => {
      qc.invalidateQueries({ queryKey: ['group', groupId, 'members'] });
      qc.invalidateQueries({ queryKey: ['group', groupId, 'players'] });
      qc.invalidateQueries({ queryKey: qk.group.role(groupId, userId) });
    },
  });
};
