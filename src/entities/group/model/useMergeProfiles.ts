import { useMutation, useQueryClient } from '@tanstack/react-query';

import { mergeProfiles } from '../api/groupApi';

export const useMergeProfiles = (groupId: string) => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ sourceId, targetId }: { sourceId: string; targetId: string }) =>
      mergeProfiles(sourceId, targetId),
    onSuccess: () => {
      // Обновляем все данные, связанные с игроками и статистикой
      qc.invalidateQueries({ queryKey: ['group', groupId, 'players'] });
      qc.invalidateQueries({ queryKey: ['group', groupId, 'stats'] });
      qc.invalidateQueries({ queryKey: ['match'] });
      qc.invalidateQueries({ queryKey: ['signup'] });
    },
  });
};
