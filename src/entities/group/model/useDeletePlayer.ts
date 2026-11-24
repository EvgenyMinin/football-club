import { useMutation, useQueryClient } from '@tanstack/react-query';

import { deletePlayerProfile } from '../api/groupApi';

export const useDeletePlayer = (groupId: string) => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (userId: string) => deletePlayerProfile(userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['group', groupId, 'players'] });
      qc.invalidateQueries({ queryKey: ['group', groupId, 'stats'] });
    },
  });
};
