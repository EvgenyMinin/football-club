import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { fetchGroupPlayers, createPlayer } from '../api/groupApi';

export const useGroupPlayers = (groupId: string) =>
  useQuery({
    queryKey: ['group', groupId, 'players'],
    queryFn: () => fetchGroupPlayers(groupId),
    enabled: !!groupId,
  });

export const useCreatePlayer = (groupId: string) => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (name: string) => createPlayer(groupId, name),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['group', groupId, 'players'] });
    },
  });
};
