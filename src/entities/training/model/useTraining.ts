import { useQuery } from '@tanstack/react-query';

import { qk } from 'shared/api/queryKeys';

import { fetchTrainingById } from '../api/trainingApi';

export const useTraining = (id: string) =>
  useQuery({
    queryKey: qk.training.byId(id),
    queryFn: () => fetchTrainingById(id),
    enabled: !!id,
  });
