import { useMutation, useQueryClient } from '@tanstack/react-query';

import { qk } from 'shared/api/queryKeys';

import { adminAddSignup, adminRemoveSignup } from '../api/signupApi';

export const useAdminAddSignup = (trainingId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => adminAddSignup(trainingId, userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.signup.byTraining(trainingId) });
    },
  });
};

export const useAdminRemoveSignup = (trainingId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => adminRemoveSignup(trainingId, userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.signup.byTraining(trainingId) });
    },
  });
};
