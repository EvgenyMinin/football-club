import { useMutation, useQueryClient } from '@tanstack/react-query';

import { updatePlayerName } from '../api/groupApi';

export const useUpdatePlayerName = (groupId: string) => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, name }: { userId: string; name: string }) =>
      updatePlayerName(userId, name),
    onSuccess: () => {
      // Обновляем список игроков и заодно инвалидируем кэш статистики (вдруг там имена)
      qc.invalidateQueries({ queryKey: ['group', groupId, 'players'] });
      qc.invalidateQueries({ queryKey: ['group', groupId, 'stats'] });
    },
  });
};
