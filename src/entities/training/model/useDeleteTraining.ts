import { useMutation, useQueryClient } from '@tanstack/react-query';

import { qk } from 'shared/api/queryKeys';

import { deleteTraining } from '../api/trainingApi';

export const useDeleteTraining = (groupId: string) => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: deleteTraining,
    onSuccess: () => {
      // Обновляем список тренировок после удаления
      qc.invalidateQueries({ queryKey: qk.training.byGroup(groupId) });
    },
  });
};
