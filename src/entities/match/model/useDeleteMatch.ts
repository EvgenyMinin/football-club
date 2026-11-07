import { useMutation, useQueryClient } from '@tanstack/react-query';

import { qk } from 'shared/api/queryKeys';

import { deleteMatch } from '../api/matchApi';

export const useDeleteMatch = (trainingId: string) => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: deleteMatch,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.match.byTraining(trainingId) });
    },
  });
};
