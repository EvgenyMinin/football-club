import { useMutation, useQueryClient } from '@tanstack/react-query';

import { qk } from 'shared/api/queryKeys';

import { updateTrainingTeamNames } from '../api/trainingApi';

export const useUpdateTrainingTeamNames = (trainingId: string, groupId: string) => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (names: Parameters<typeof updateTrainingTeamNames>[1]) =>
      updateTrainingTeamNames(trainingId, names),
    onSuccess: (training) => {
      qc.setQueryData(qk.training.byId(trainingId), training);
      void qc.invalidateQueries({ queryKey: qk.training.byGroup(groupId) });
    },
  });
};
