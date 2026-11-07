import { useQuery } from '@tanstack/react-query';

import { qk } from 'shared/api/queryKeys';

import { fetchMatches } from '../api/matchApi';

export const useMatches = (trainingId: string) =>
  useQuery({
    queryKey: qk.match.byTraining(trainingId),
    queryFn: () => fetchMatches(trainingId),
    enabled: !!trainingId,
  });
