import { useMutation, useQueryClient } from '@tanstack/react-query';

import { qk } from 'shared/api/queryKeys';

import { adminRemoveSignup } from '../api/signupApi';

export const useAdminRemoveSignup = (trainingId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => adminRemoveSignup(trainingId, userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.signup.byTraining(trainingId) });
    },
  });
};
