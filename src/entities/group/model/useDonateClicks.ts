import { useQuery } from '@tanstack/react-query';

import { fetchDonateClicks } from '../api/groupApi';

export const useDonateClicks = () =>
  useQuery({
    queryKey: ['donate-clicks'],
    queryFn: fetchDonateClicks,
  });
