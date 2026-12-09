import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { fetchMvpVotes, castMvpVote } from '../api/mvpApi';

export const useTrainingMvpVotes = (
  trainingId: string,
  userId: string | undefined,
  isClosed: boolean,
) =>
  useQuery({
    queryKey: ['training', trainingId, 'mvp', userId, isClosed],
    queryFn: () => fetchMvpVotes(trainingId, isClosed ? undefined : userId),
    enabled: Boolean(trainingId && userId),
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
