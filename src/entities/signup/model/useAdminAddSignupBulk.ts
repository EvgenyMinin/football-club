import { useMutation, useQueryClient } from '@tanstack/react-query';

import { qk } from 'shared/api/queryKeys';

import { adminAddSignupsBulk } from '../api/signupApi';

export const useAdminAddSignupsBulk = (trainingId: string) => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (userIds: string[]) => adminAddSignupsBulk(trainingId, userIds),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.signup.byTraining(trainingId) });
    },
  });
};
