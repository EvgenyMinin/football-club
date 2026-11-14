import { useEffect, useRef } from 'react';

import { useQueryClient } from '@tanstack/react-query';

import { qk } from './queryKeys';
import { supabase } from './supabase';

export const useRealtimeTraining = (trainingId: string, onUpdate?: () => void) => {
  const qc = useQueryClient();
  const onUpdateRef = useRef(onUpdate);

  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  useEffect(() => {
    if (!trainingId) return;

    const channel = supabase
      .channel(`realtime-training-${trainingId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'matches', filter: `training_id=eq.${trainingId}` },
        () => {
          qc.invalidateQueries({ queryKey: ['match'] });
          qc.invalidateQueries({ queryKey: qk.training.all }); // <-- Обновляем данные тренировки
          if (onUpdateRef.current) onUpdateRef.current();
        },
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'player_match_stats' }, () => {
        qc.invalidateQueries({ queryKey: ['match'] });
        qc.invalidateQueries({ queryKey: qk.signup.all });
        if (onUpdateRef.current) onUpdateRef.current();
      })
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'training_signups',
          filter: `training_id=eq.${trainingId}`,
        },
        () => {
          qc.invalidateQueries({ queryKey: qk.signup.all });
          qc.invalidateQueries({ queryKey: ['match'] });
          if (onUpdateRef.current) onUpdateRef.current();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [trainingId, qc]);
};
