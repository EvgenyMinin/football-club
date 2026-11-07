import { useMutation, useQueryClient } from '@tanstack/react-query';

import { createMatch } from 'entities/match';

import type { MatchTeam } from 'shared/api/database.types';
import { qk } from 'shared/api/queryKeys';

export const useAddMatch = (trainingId: string) => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ teamA, teamB }: { teamA: MatchTeam; teamB: MatchTeam }): Promise<void> =>
      createMatch(trainingId, teamA, teamB),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.match.byTraining(trainingId) });
    },
  });
};
