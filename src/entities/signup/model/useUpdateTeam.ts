import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { TeamKey } from 'shared/api/database.types';
import { qk } from 'shared/api/queryKeys';

import { resetAllTeams, updateSignupTeam, updateSignupTeamsBulk } from '../api/signupApi';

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

export const useUpdateTeamsBulk = (trainingId: string) => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (assignments: { userId: string; team: TeamKey | null }[]) =>
      updateSignupTeamsBulk(trainingId, assignments),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.signup.byTraining(trainingId) });
    },
  });
};

export const useResetAllTeams = (trainingId: string) => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: () => resetAllTeams(trainingId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.signup.byTraining(trainingId) });
    },
  });
};
