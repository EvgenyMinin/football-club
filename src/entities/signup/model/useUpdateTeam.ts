import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { TeamKey } from 'shared/api/database.types';
import { qk } from 'shared/api/queryKeys';

import { updateSignupTeam } from '../api/signupApi';

export const useUpdateTeam = (trainingId: string) => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, team }: { userId: string; team: TeamKey | null }) =>
      updateSignupTeam(trainingId, userId, team),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.signup.byTraining(trainingId) });
    },
  });
};
