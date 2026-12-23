import { useEffect, useState } from 'react';

import { useQueryClient, type QueryKey } from '@tanstack/react-query';

import type { TrainingRow } from './database.types';
import { qk } from './queryKeys';
import { supabase } from './supabase';

type GroupChange = { table: string; trainingId?: string | null; matchId?: string | null };
type Connection = 'connecting' | 'live' | 'fallback' | 'offline';

export function useGroupRealtime(groupId: string | undefined) {
  const client = useQueryClient();
  const [connection, setConnection] = useState<Connection>(
    navigator.onLine ? 'connecting' : 'offline',
  );

  useEffect(() => {
    if (!groupId) return;

    let disposed = false;
    let status: Connection = 'connecting';
    const showConnection = () => setConnection(navigator.onLine ? status : 'offline');
    let flushTimer: number | undefined;
    let fallbackTimer: number | undefined;
    const pending = new Map<string, QueryKey>();

    // A lineup change or a round of matches can produce one event per row.
    const schedule = (key: QueryKey) => {
      pending.set(JSON.stringify(key), key);
      flushTimer ??= window.setTimeout(() => {
        flushTimer = undefined;
        for (const queryKey of pending.values()) {
          void client.invalidateQueries({ queryKey });
        }
        pending.clear();
      }, 120);
    };

    const onChange = ({ table, trainingId, matchId }: GroupChange) => {
      if (disposed) return;
      if (table === 'group_members' || table === 'profiles') {
        schedule(['group', groupId]);
        schedule(qk.signup.all);
        schedule(qk.match.all);
        if (table === 'group_members') {
          schedule(qk.group.list());
          schedule(qk.training.all);
        }
        return;
      }
      if (!trainingId) return;

      switch (table) {
        case 'training_signups':
          schedule(qk.signup.byTraining(trainingId));
          break;
        case 'trainings':
          schedule(qk.training.byGroup(groupId));
          schedule(qk.training.byId(trainingId));
          break;
        case 'matches':
          schedule(qk.match.byTraining(trainingId));
          break;
        case 'player_match_stats':
          schedule(matchId ? qk.match.byMatch(trainingId, matchId) : qk.match.stats(trainingId));
          break;
        default:
          return;
      }
      // Season and player statistics only include completed sessions.
      const session = client.getQueryData<TrainingRow>(qk.training.byId(trainingId));
      if (table === 'trainings' || session?.is_completed !== false) {
        schedule(['group', groupId, 'stats']);
        schedule(['group', groupId, 'player']);
      }
    };

    const sync = () => {
      if (!disposed && !document.hidden && navigator.onLine) {
        void client.invalidateQueries({}, { cancelRefetch: false });
      }
    };

    const onNetworkChange = () => {
      showConnection();
      sync();
    };

    const channel = supabase
      .channel(`football:${groupId}`, { config: { private: true } })
      .on('broadcast', { event: 'change' }, ({ payload }) => onChange(payload))
      .subscribe((state) => {
        if (disposed) return;
        status = state === 'SUBSCRIBED' ? 'live' : 'fallback';
        showConnection();
        if (status === 'live') {
          window.clearInterval(fallbackTimer);
          fallbackTimer = undefined;
          sync();
        } else {
          fallbackTimer ??= window.setInterval(sync, 15_000);
        }
      });

    document.addEventListener('visibilitychange', sync);
    window.addEventListener('online', onNetworkChange);
    window.addEventListener('offline', onNetworkChange);
    return () => {
      disposed = true;
      window.clearTimeout(flushTimer);
      window.clearInterval(fallbackTimer);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('online', onNetworkChange);
      window.removeEventListener('offline', onNetworkChange);
      void supabase.removeChannel(channel);
    };
  }, [client, groupId]);

  return connection;
}
