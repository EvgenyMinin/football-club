import { useMutation, useQueryClient } from '@tanstack/react-query';

import { removePlayerFromGroup } from '../api/groupApi';

export const useRemovePlayer = (groupId: string) => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (userId: string) => removePlayerFromGroup(groupId, userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['group', groupId, 'players'] });
      qc.invalidateQueries({ queryKey: ['group', groupId, 'stats'] });
    },
  });
};
