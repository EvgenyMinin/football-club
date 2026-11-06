import { useQuery } from '@tanstack/react-query';

import { qk } from 'shared/api/queryKeys';

import { fetchSignups } from '../api/signupApi';

export const useSignups = (trainingId: string) =>
  useQuery({
    queryKey: qk.signup.byTraining(trainingId),
    queryFn: () => fetchSignups(trainingId),
    enabled: !!trainingId,
  });
