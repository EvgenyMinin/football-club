import { useEffect } from 'react';

import { matchPath, useLocation } from 'react-router-dom';

import { supabase } from 'shared/api/supabase';

import { useSession } from './providers';

const VISIT_HEARTBEAT_MS = 5 * 60 * 1000;

export function AppVisitTracker() {
  const { session } = useSession();
  const { pathname } = useLocation();
  const userId = session?.user.id;
  const groupId = matchPath('/groups/:groupId/*', pathname)?.params.groupId;
  const shouldTrack = pathname === '/groups' || pathname === '/analytics' || Boolean(groupId);

  useEffect(() => {
    if (!userId || !shouldTrack) return;

    const recordVisit = () => {
      if (document.visibilityState !== 'visible') return;
      void supabase.rpc('record_app_visit', { p_group_id: groupId });
    };

    recordVisit();
    window.addEventListener('pageshow', recordVisit);
    document.addEventListener('visibilitychange', recordVisit);
    const timer = window.setInterval(recordVisit, VISIT_HEARTBEAT_MS);

    return () => {
      window.removeEventListener('pageshow', recordVisit);
      document.removeEventListener('visibilitychange', recordVisit);
      window.clearInterval(timer);
    };
  }, [groupId, shouldTrack, userId]);

  return null;
}
