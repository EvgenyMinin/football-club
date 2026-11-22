import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { fetchMvpVotes, castMvpVote } from '../api/mvpApi';

export const useTrainingMvpVotes = (trainingId: string) =>
  useQuery({
    queryKey: ['training', trainingId, 'mvp'],
    queryFn: () => fetchMvpVotes(trainingId),
    enabled: !!trainingId,
  });

export const useCastTrainingMvpVote = (trainingId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (candidateId: string) => castMvpVote(trainingId, candidateId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['training', trainingId, 'mvp'] });
    },
  });
};
