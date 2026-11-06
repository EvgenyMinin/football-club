import { useQuery } from '@tanstack/react-query';

import { qk } from 'shared/api/queryKeys';

import { fetchTrainings } from '../api/trainingApi';

export const useTrainings = (groupId: string) =>
  useQuery({
    queryKey: qk.training.byGroup(groupId),
    queryFn: () => fetchTrainings(groupId),
    enabled: !!groupId,
  });
