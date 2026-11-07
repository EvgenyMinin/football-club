import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { MemberRole } from 'shared/api/database.types';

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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['group', groupId, 'members'] });
    },
  });
};
