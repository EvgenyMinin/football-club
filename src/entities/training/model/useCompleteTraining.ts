import { useMutation, useQueryClient } from '@tanstack/react-query';

import { qk } from 'shared/api/queryKeys';

import { completeTraining } from '../api/trainingApi';

export const useCompleteTraining = (trainingId: string, groupId: string) => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: () => completeTraining(trainingId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.training.byId(trainingId) });
      qc.invalidateQueries({ queryKey: qk.training.byGroup(groupId) });
      qc.invalidateQueries({ queryKey: ['group', groupId, 'stats'] });
      qc.invalidateQueries({ queryKey: ['group', groupId, 'player'] });
    },
  });
};
