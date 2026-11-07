import { useMutation, useQueryClient } from '@tanstack/react-query';

import { qk } from 'shared/api/queryKeys';
import { supabase } from 'shared/api/supabase';

import type { CreateTrainingInput } from './schema';

export const useCreateTraining = (groupId: string) => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (values: CreateTrainingInput) => {
      const { data, error } = await supabase
        .from('trainings')
        .insert({
          group_id: groupId,
          title: values.title,
          date: values.date,
          max_players: values.max_players,
          team_count: values.team_count,
          team_a_name: values.team_a_name,
          team_b_name: values.team_b_name,
          team_c_name: values.team_c_name || 'Бордовые',
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.training.byGroup(groupId) });
    },
  });
};
