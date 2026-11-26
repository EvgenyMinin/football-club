import { useQuery } from '@tanstack/react-query';

import { fetchDonateClicks } from '../api/groupApi';

export const useDonateClicks = (groupId: string, enabled: boolean) =>
  useQuery({
    queryKey: ['group', groupId, 'donate-clicks'],
    queryFn: () => fetchDonateClicks(groupId),
    enabled,
  });
