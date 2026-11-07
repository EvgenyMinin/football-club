import { useQuery } from '@tanstack/react-query';

import { fetchTrainingStats } from '../api/statsApi';

export const useTrainingStats = (trainingId: string) =>
  useQuery({
    queryKey: ['training', trainingId, 'all-stats'],
    queryFn: () => fetchTrainingStats(trainingId),
    enabled: !!trainingId,
  });
