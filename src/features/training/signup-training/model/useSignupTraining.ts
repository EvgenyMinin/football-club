import { useMutation, useQueryClient } from '@tanstack/react-query';

import { upsertSignup } from 'entities/signup';

import type { SignupStatus } from 'shared/api/database.types';
import { qk } from 'shared/api/queryKeys';


export const useSignupTraining = (trainingId: string) => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, status }: { userId: string; status: SignupStatus }) =>
      upsertSignup(trainingId, userId, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.signup.byTraining(trainingId) });
    },
  });
};
